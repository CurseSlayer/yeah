// A person: 15 rigid bodies held together by joints and held up by "muscles" that chase IK poses.
// Nothing here is a canned animation. Lose balance, blood or a leg and the pose falls apart by itself.
import * as THREE from 'three';
import { RAPIER, V, Q, grp, STATIC, PROP, HULL, SMALL, charBit, clamp, lerp, smooth, rand, angDiff, ik2 } from './physics.js';
import { buildSegments, buildFingers, bodyMat, outfit, stump } from './charmesh.js';
import { Item, GUNS } from './items.js';
import { puppetStep } from './puppet.js';

const X = V(1, 0, 0), Y = V(0, 1, 0), Zc = V(0, 0, 1);
// name, parent, rest centre, shape, mass, joint position, joint type, limit
const DEF = [
  ['pelvis', null, [0, .98, 0], ['box', .14, .1, .09], 13],
  ['chest', 'pelvis', [0, 1.28, 0], ['box', .16, .2, .1], 24, [0, 1.07, 0], 'ball', .65],
  ['head', 'chest', [0, 1.665, 0], ['cap', .035, .095], 5, [0, 1.52, .01], 'ball', .75],
];
for (const [s, k] of [['R', 1], ['L', -1]]) DEF.push(
  ['uarm' + s, 'chest', [.215 * k, 1.295, 0], ['cap', .1, .048], 2.6, [.215 * k, 1.44, 0], 'ball', 2.7],
  ['farm' + s, 'uarm' + s, [.215 * k, 1.02, 0], ['cap', .09, .038], 1.9, [.215 * k, 1.15, 0], 'hinge', [-.05, 2.5]],
  ['hand' + s, 'farm' + s, [.215 * k, .835, 0], ['box', .018, .06, .04], 1, [.215 * k, .89, 0], 'ball', 1.1],
  ['thigh' + s, 'pelvis', [.1 * k, .71, 0], ['cap', .14, .07], 8, [.1 * k, .92, 0], 'ball', 1.9],
  ['shin' + s, 'thigh' + s, [.1 * k, .295, 0], ['cap', .14, .05], 4, [.1 * k, .5, 0], 'hinge', [-2.4, .05]],
  ['foot' + s, 'shin' + s, [.1 * k, .045, -.03], ['box', .042, .04, .115], 1.3, [.1 * k, .09, 0], 'ball', .7],
);
const THIGH = .42, SHIN = .41, UARM = .29, FARM = .26;
export const ZONE = p => p === 'head' ? 'head' : p === 'chest' ? 'chest' : p === 'pelvis' ? 'gut' : (/arm|hand/.test(p) ? 'arm' : 'leg') + p.slice(-1);
export const ZONE_HP = { head: 35, chest: 100, gut: 80, armR: 45, armL: 45, legR: 62, legL: 62 };
export const ZONE_NAME = { head: 'head', chest: 'chest', gut: 'abdomen', armR: 'right arm', armL: 'left arm', legR: 'right leg', legL: 'left leg' };
const LEGPART = /shin|foot|thigh/;
// Tempo of the whole game. Bodies are loaded with kit, so nothing happens in a hurry.
export const PACE = { walk: 2.05, run: 4.4, creep: 1.05, accel: 5.8, grip: 12.5, aim: 6.2, reload: 1.28, rise: 1.5 };

const qx = a => new THREE.Quaternion().setFromAxisAngle(X, a);
const qBasis = (x, y) => new THREE.Quaternion().setFromRotationMatrix(new THREE.Matrix4().makeBasis(x, y, V().crossVectors(x, y)));
// Hand orientations in the held item's frame
const GRIP_Q = qx(1.3);
const SUPPORT_Q = { L: qBasis(V(0, 1, 0), V(-.5, 0, .866)), R: qBasis(V(0, -1, 0), V(.5, 0, .866)) };
const PALMUP_Q = { R: qBasis(V(0, -1, 0), V(0, 0, 1)), L: qBasis(V(0, 1, 0), V(0, 0, 1)) };

const _q = Q(), _q2 = Q(), _q3 = Q(), _v = V(), _v2 = V(), _v3 = V(), _ax = V(), _e = new THREE.Euler(0, 0, 0, 'YXZ');
const euler = (out, x, y, z) => out.setFromEuler(_e.set(x, y, z));
const side = h => (h === 'R' ? 1 : -1);
const other = h => (h === 'R' ? 'L' : 'R');

export class Character {
  constructor(game, { idx, team, pos, yaw = 0, name = 'someone', remote = false }) {
    Object.assign(this, { game, idx, team, name, yaw, remote, pitch: 0, bodyYaw: yaw, alive: true, state: 'up', rise: 1, balance: 1, ko: 0, stagger: 0, blood: 100, wounds: [], severed: new Set() });
    this.hp = { ...ZONE_HP };
    this.look = outfit(team);
    this.vest = this.look.armor; this.helmet = this.look.helmet ? 1 : 0;
    this.ctl = { mx: 0, mz: 0, sprint: false, crouch: false, lean: 0, ads: false };
    this.hands = { R: this.mkHand(), L: this.mkHand() };
    this.slots = {}; this.spare = {}; this.loose = {}; this.acts = []; this.auto = false;
    this.leanV = 0; this.crouchV = 0; this.bend = 0; this.adsV = 0; this.sprintV = 0; this.kickT = 0; this.air = 0; this.grounded = true; this.groundY = pos.y;
    this.noise = rand(100); this.t = 0; this.drip = 0; this.beat = 0; this.pain = 0; this.dmgBy = null; this.accum = {};
    this.surrender = false; this.cuffed = false; this.bandaging = 0; this.climb = 0; this.bloodySoles = 0;
    this.vel = V(); this.eye = V(); this.aimQ = Q(); this.fwd = V(0, 0, -1); this.flat = V(0, 0, -1);
    this.build(pos, yaw);
  }
  mkHand() { return { item: null, down: false, downT: 0, edge: false, reaching: false, grab: null, act: null, goal: null, wind: 0, tgt: V(), tgtQ: Q(), curl: .3, ext: .62, noGrab: 0, jab: 0 }; }

  build(pos, yaw) {
    const { phys, scene } = this.game, geos = buildSegments(this.look), yq = Q().setFromAxisAngle(Y, yaw);
    this.parts = {}; this.list = []; this.root = new THREE.Group(); scene.add(this.root);
    for (const [name, parent, c, sh, mass, jp, jt, lim] of DEF) {
      const wp = V(...c).applyQuaternion(yq).add(pos);
      const body = phys.world.createRigidBody((this.remote ? RAPIER.RigidBodyDesc.kinematicPositionBased() : RAPIER.RigidBodyDesc.dynamic()).setTranslation(wp.x, wp.y, wp.z).setRotation(yq).setAngularDamping(.6).setLinearDamping(.02).setCanSleep(true).setCcdEnabled(name === 'pelvis' || name === 'head'));
      const cd = sh[0] === 'box' ? RAPIER.ColliderDesc.cuboid(sh[1], sh[2], sh[3]) : RAPIER.ColliderDesc.capsule(sh[1], sh[2]);
      const p = { name, body, mass, zone: ZONE(name), p: V(), q: Q(), v: V(), w: V(), vs: V(), weak: 0, attached: true, rest: V(...c), kids: [], lim, jt, maxDw: mass < 3 ? 9 : 6 };
      p.col = phys.tag(phys.world.createCollider(cd.setMass(mass).setFriction(.7).setRestitution(.05), body), { kind: 'limb', surf: 'flesh', char: this, part: name, body });
      if (parent) {
        const pp = this.parts[parent]; p.parent = pp; pp.kids.push(p);
        const j = V(...jp); p.a1 = j.clone().sub(pp.rest); p.a2 = j.clone().sub(p.rest);
        if (!this.remote) { const jd = jt === 'ball' ? RAPIER.JointData.spherical(p.a1, p.a2) : RAPIER.JointData.revolute(p.a1, p.a2, { x: 1, y: 0, z: 0 });
        p.joint = phys.world.createImpulseJoint(jd, pp.body, body, true);
        if (jt === 'hinge') p.joint.setLimits(lim[0], lim[1]);
        p.joint.setContactsEnabled(false); }
      }
      const m = p.mesh = new THREE.Mesh(geos[name], bodyMat()); m.castShadow = m.receiveShadow = true;
      this.root.add(m); phys.sync(body, m);
      this.parts[name] = p; this.list.push(p);
    }
    for (const s of ['R', 'L']) { this.hands[s].fingers = buildFingers(this.look, s); this.parts['hand' + s].mesh.add(this.hands[s].fingers); }
    // The hull stops the standing body at walls. It switches off as soon as the person goes down.
    this.hull = phys.world.createCollider(RAPIER.ColliderDesc.capsule(.27, .22).setTranslation(0, -.02, 0).setDensity(0).setFriction(0).setRestitution(0).setFrictionCombineRule(RAPIER.CoefficientCombineRule.Min), this.parts.pelvis.body);
    phys.tag(this.hull, { kind: 'hull', char: this }); this.hullH = .27;
    const r = V(1, 0, 0).applyQuaternion(yq);
    this.feet = {};
    for (const s of ['R', 'L']) { const p = V(pos.x, pos.y + .045, pos.z).addScaledVector(r, side(s) * .11); this.feet[s] = { pos: p, prev: p.clone(), from: p.clone(), to: p.clone(), t: 1, dur: .3, yaw, lift: 0, pitch: 0 }; }
    this.setGroups(); this.read();
  }

  setGroups() {
    const up = this.state === 'up' && this.rise > .35, bit = charBit(this.idx), base = 0xffff & ~bit & ~HULL;
    for (const p of this.list) {
      if (!p.attached) continue;
      const f = up && LEGPART.test(p.name) && !this.crawling ? base & ~STATIC : base;
      p.col.setCollisionGroups(grp(bit, f)); p.col.setFriction(up ? .25 : .85);
    }
    this.hull.setCollisionGroups(up ? grp(HULL, STATIC | PROP | HULL) : 0);
    this.groupsUp = up;
  }

  get crawling() { return this.alive && this.legsOut === 2; }
  get legsOut() { return (this.hp.legR <= 0 ? 1 : 0) + (this.hp.legL <= 0 ? 1 : 0); }
  get active() { return this.alive && this.ko <= 0 && !this.cuffed; }
  get conscious() { return this.alive && this.blood > 40; }
  get gun() { return this.hands.R.item?.kind === 'gun' ? this.hands.R.item : this.hands.L.item?.kind === 'gun' ? this.hands.L.item : null; }
  handOk(h) { return this.alive && this.hp['arm' + h] > 0 && this.parts['hand' + h].attached; }
  pos() { return this.parts.pelvis.p; }

  read() {
    for (const p of this.list) { p.p.copy(p.body.translation()); p.q.copy(p.body.rotation()); p.v.copy(p.body.linvel()); p.w.copy(p.body.angvel()); }
    this.updateEye();
  }
  updateEye() {
    const h = this.parts.head;
    this.eye.set(0, .008, -.075).applyQuaternion(h.q).add(h.p);
    euler(this.aimQ, this.pitch, this.yaw, 0);
    this.fwd.set(0, 0, -1).applyQuaternion(this.aimQ); this.flat.set(-Math.sin(this.yaw), 0, -Math.cos(this.yaw));
  }
  at(part, x, y, z, out = V()) { const p = this.parts[part]; return out.set(x, y, z).applyQuaternion(p.q).add(p.p); }

  // Turn a limb toward a world orientation, limited by strength.
  drive(p, qT, kp, a) {
    if (!p.attached) return;
    a *= 1 - p.weak;
    if (a <= .002) return;
    _q.copy(p.q).invert().premultiply(qT);
    if (_q.w < 0) _q.set(-_q.x, -_q.y, -_q.z, -_q.w);
    const s = Math.sqrt(Math.max(0, 1 - _q.w * _q.w)), ang = 2 * Math.acos(Math.min(1, _q.w));
    if (s > 1e-4) _ax.set(_q.x, _q.y, _q.z).multiplyScalar(ang * kp / s); else _ax.set(0, 0, 0);
    _ax.sub(p.w).multiplyScalar(a);
    const l = _ax.length(); if (l > p.maxDw) _ax.multiplyScalar(p.maxDw / l);
    p.w.add(_ax);
  }
  pull(p, target, vRef, kp, a, max) {
    if (!p.attached) return;
    a *= 1 - p.weak;
    _v.subVectors(target, p.p).multiplyScalar(kp);
    const l0 = _v.length(); if (l0 > 14) _v.multiplyScalar(14 / l0);
    if (vRef) _v.add(vRef);
    _v.sub(p.v).multiplyScalar(a);
    const l = _v.length(); if (l > max) _v.multiplyScalar(max / l);
    p.v.add(_v);
  }

  // ---- per physics step ----
  step(dt) {
    if (this.remote) return puppetStep(this, dt);
    const c = this.ctl, P = this.parts, pel = P.pelvis;
    this.t += dt; this.read();
    this.vitals(dt);

    // A hard knock shows up as a velocity the pose did not ask for.
    if (this.state === 'up' && this.t > .5 && this.rise >= 1) for (const n of ['head', 'chest', 'pelvis']) {
      const d = _v.subVectors(P[n].v, P[n].vs).length();
      if (d > 2.6) { this.stagger = Math.min(1, this.stagger + d * .07); this.balance -= (d - 2.6) * (n === 'head' ? .07 : .05); if (d > 5.5) { this.hurt(P[n].zone, (d - 5) * 4, null); this.game.audio.at('thud', P[n].p, .5); } }
    }
    this.stagger = Math.max(0, this.stagger - dt * 1.3);
    this.balance = Math.min(1, this.balance + dt * .55);
    for (const p of this.list) p.weak = Math.max(0, p.weak - dt * 1.7);
    this.climb = Math.max(0, this.climb - dt * 6);

    if (this.state === 'up' && (this.balance < .2 || !this.alive)) this.fall();
    if (this.state === 'down') {
      this.ko = Math.max(0, this.ko - dt);
      if (this.conscious && this.ko <= 0) { this.state = 'up'; this.rise = 0; this.balance = .75; for (const s of ['R', 'L']) { const f = this.feet[s]; f.pos.copy(P['foot' + s].p); f.prev.copy(f.pos); f.t = 1; } this.bodyYaw = this.yaw; }
    }
    if (this.state === 'up') {
      if (!this.conscious) this.fall();
      this.rise = Math.min(1, this.rise + dt / PACE.rise);
    }
    const up = this.state === 'up' && this.rise > .35;
    if (up !== this.groupsUp || this.crawling !== this.wasCrawl) { this.wasCrawl = this.crawling; this.setGroups(); }

    if (this.state === 'up') this.stand(dt, c); else this.limp(dt);
    this.useHands(dt);

    for (const p of this.list) if (this.state === 'up' || p.dirty || this.t < 1) { const wake = this.state === "up"; p.body.setLinvel(p.v, wake); p.body.setAngvel(p.w, wake); p.dirty = false; p.vs.copy(p.v); }
  }

  stand(dt, c) {
    const P = this.parts, pel = P.pelvis, chest = P.chest, R = smooth(this.rise), m = R * (1 - this.stagger * .75), crawl = this.crawling;
    const act = this.ko <= 0 && !this.cuffed && !this.surrender;
    const k = 1 - Math.exp(-dt * 9);
    this.crouchV = lerp(this.crouchV, (act ? c.crouch : (this.surrender || this.cuffed) && !this.follow) ? 1 : 0, k * .8);
    this.leanV = lerp(this.leanV, act ? c.lean : 0, k);
    this.adsV = lerp(this.adsV, act && c.ads && this.gun ? 1 : 0, 1 - Math.exp(-dt * PACE.aim / Math.sqrt((this.gun?.def.weight || 3) / 3)));
    let mx = act ? c.mx : 0, mz = act ? c.mz : 0; const ml = Math.hypot(mx, mz); if (ml > 1) { mx /= ml; mz /= ml; }
    const lame = this.legsOut, sprint = act && c.sprint && mz > .3 && !lame && this.crouchV < .4 && !c.ads;
    this.sprintV = lerp(this.sprintV, sprint ? 1 : 0, k * .55);
    if (this.cuffed || this.follow) { mx = c.mx; mz = c.mz; }

    // Bend down when a hand wants something low
    let bend = 0;
    for (const s of ['R', 'L']) { const h = this.hands[s]; if (h.goal && h.reaching) bend = Math.max(bend, clamp((this.groundY + 1.0 - h.goal.y) / .72, 0, 1)); }
    this.bend = lerp(this.bend, bend, k * .7);

    // Ground probe
    const g = this.game.phys.cast(pel.p, { x: 0, y: -1, z: 0 }, 1.6, STATIC | PROP);
    this.air = Math.max(0, this.air - dt);
    let hT = .95 - .36 * this.crouchV - .43 * this.bend * (1 - this.crouchV * .6) - .02 * this.sprintV - this.stagger * .12;
    if (lame === 1) hT -= .06 + .05 * Math.max(0, Math.sin(this.t * 7)) * Math.min(1, ml);
    if (crawl) hT = .26;
    if (this.surrender || this.cuffed) hT = Math.min(hT, this.follow ? .9 : .56);
    hT = lerp(Math.min(hT, .32), hT, R);
    const dist = g ? g.t : 9;
    const was = this.grounded; this.grounded = dist < hT + .22 && this.air <= 0;
    if (this.grounded) this.groundY = pel.p.y - dist;
    if (this.grounded && !was && this.t > .4) { const vy = -pel.v.y; if (vy > 6.5) { this.hurt('legR', (vy - 6) * 14); this.hurt('legL', (vy - 6) * 14); this.balance -= .9; } else if (vy > 3) { this.stagger = Math.min(1, this.stagger + vy * .06); this.game.audio.at('step', pel.p, .7); } }

    // Horizontal drive. Bodies are heavy, so starting and stopping takes a moment.
    let speed = lerp(lerp(PACE.walk, PACE.run, this.sprintV), PACE.creep, Math.max(this.crouchV, this.adsV * .8)) * (this.gun?.def.slow || (this.gun?.def.weight > 3 ? .95 : 1));
    if (mz < 0) speed *= .75; if (lame) speed = crawl ? .55 : 1.15; if (this.blood < 60) speed *= .75;
    if (this.bandaging > 0) speed *= .4;
    const sy = Math.sin(this.yaw), cy = Math.cos(this.yaw);
    let vx = (mx * cy - mz * sy) * speed, vz = (-mx * sy - mz * cy) * speed;
    if (ml < .1) for (const s of ['R', 'L']) { const h = this.hands[s]; if (!h.reaching || !h.goal) continue; const dx = h.goal.x - pel.p.x, dz = h.goal.z - pel.p.z, d = Math.hypot(dx, dz); if (d > .55) { vx = dx / d * 1.5; vz = dz / d * 1.5; } } // step in to reach
    const lim = this.grounded ? PACE.grip * m : 2; let ax = (vx - pel.v.x) * PACE.accel, az = (vz - pel.v.z) * PACE.accel; const al = Math.hypot(ax, az); if (al > lim) { ax *= lim / al; az *= lim / al; }
    let ay = 0;
    if (this.grounded) { const e = hT - dist; ay = clamp(9.81 + e * 130 * lerp(.35, 1, R) - pel.v.y * 20, 0, 42); }
    for (const p of this.list) if (p.attached) { p.v.x += ax * dt; p.v.z += az * dt; p.v.y += ay * dt; }
    this.vel.copy(pel.v);
    const spd = Math.hypot(pel.v.x, pel.v.z);

    // Hips lag behind the shoulders, which lag behind the eyes
    const moving = ml > .1, dy = angDiff(this.yaw, this.bodyYaw);
    const want = moving || Math.abs(dy) > .75 ? (Math.abs(dy) > .75 && !moving ? dy - Math.sign(dy) * .5 : dy) : 0;
    this.bodyYaw += want * (1 - Math.exp(-dt * (moving ? 9 : 7)));
    const n = this.noise + this.t, wob = (.012 + this.stagger * .22 + (this.blood < 70 ? .04 : 0) + (1 - R) * .1);
    const tz = clamp(-(ax * cy - az * sy) * .011, -.2, .2), tx = clamp((ax * sy + az * cy) * .013, -.22, .22);
    const wx = (Math.sin(n * 2.1) + Math.sin(n * 3.7)) * wob, wz = (Math.sin(n * 1.7 + 2) + Math.sin(n * 4.3)) * wob;
    const breath = Math.sin(n * (1.8 + this.sprintV * 3)) * .012;
    const limpRoll = lame === 1 ? (this.hp.legR <= 0 ? -.1 : .1) : 0;
    euler(_q3, tx - .06 - this.bend * .5 - this.crouchV * .12 + wx * .6 - (crawl ? 1.25 : 0), this.bodyYaw, tz + wz * .6 + limpRoll);
    const T = this.T ||= { pelvis: Q(), chest: Q(), head: Q() };
    T.pelvis.copy(_q3);
    const gun = this.gun, blade = gun && gun.def.two && this.freeSupport(gun) ? .52 * side(gun.hand) * (1 - this.sprintV * .6) : 0;
    const swing = Math.sin(this.phase || 0) * .1 * Math.min(1, spd / 3);
    euler(T.chest, clamp(this.pitch, -.9, .7) * .42 - .05 - this.sprintV * .3 - this.bend * 1.2 + wx + breath + tx + this.climb * .05 - (crawl ? .9 : 0), this.yaw - blade + swing * (gun ? .3 : 1), -this.leanV * .42 + wz + tz);
    euler(T.head, clamp(this.pitch * .85, -1.1, 1.1), this.yaw, -this.leanV * .2 + wz * .5);
    if (!act && (this.surrender || this.cuffed)) euler(T.head, -.45, this.yaw, 0);
    this.drive(pel, T.pelvis, 14, .4 * m); this.drive(chest, T.chest, 15, .4 * m); this.drive(P.head, T.head, 18, .5 * m);
    // Leaning also shifts the ribs sideways
    if (Math.abs(this.leanV) > .02) { const l = this.leanV * 5 * dt; chest.v.x += cy * l; chest.v.z -= sy * l; }

    if (!crawl) this.legs(dt, m, spd, hT); else { P.pelvis.dirty = true; this.softLimits(['thighR', 'thighL', 'footR', 'footL']); }
    this.hullFit(dist);
  }

  hullFit(h) {
    const top = this.crouchV > .5 ? .3 : .42, bot = -(clamp(h, .45, 1) - .36), hh = Math.max(.02, (top - bot) / 2 - .22);
    if (Math.abs(hh - this.hullH) > .025) { this.hullH = hh; this.hull.setHalfHeight(hh); this.hull.setTranslationWrtParent({ x: 0, y: (top + bot) / 2, z: 0 }); }
  }

  legs(dt, m, spd, hT) {
    const P = this.parts, pel = P.pelvis, by = this.bodyYaw, rx = Math.cos(by), rz = -Math.sin(by);
    const dur = lerp(.36, .2, clamp(spd / 5, 0, 1));
    this.kickT = Math.max(0, this.kickT - dt);
    for (const s of ['R', 'L']) {
      const f = this.feet[s], o = this.feet[other(s)], sg = side(s), dead = this.hp['leg' + s] <= 0;
      const wide = .115 + this.crouchV * .05 + this.stagger * .08;
      const hx = pel.p.x + rx * sg * wide - this.leanV * rx * .06, hz = pel.p.z + rz * sg * wide - this.leanV * rz * .06;
      const stagger = this.crouchV * .16 * -sg;
      const lead = (f.t < 1 ? 1 - f.t : 1) * dur + Math.min(.13, .36 / (spd + .1));
      const tx = hx + pel.v.x * lead - Math.sin(by) * stagger, tz = hz + pel.v.z * lead - Math.cos(by) * stagger;
      if (f.t >= 1) {
        const off = Math.hypot(f.pos.x - hx + Math.sin(by) * stagger, f.pos.z - hz + Math.cos(by) * stagger), tw = Math.abs(angDiff(f.yaw, by));
        const thr = .11 + clamp(spd * .055, 0, .24), free = o.t >= (spd > 3 ? .72 : 1);
        if (this.grounded && ((off > thr && free && off >= Math.hypot(o.pos.x - hx, o.pos.z - hz) * .2) || (tw > .6 && free) || off > .75)) {
          f.t = 0; f.dur = dur * rand(.9, 1.12); f.from.copy(f.pos); f.fromYaw = f.yaw; f.lift = .055 + spd * .034;
          const hit = this.game.phys.cast({ x: tx, y: pel.p.y, z: tz }, { x: 0, y: -1, z: 0 }, 1.6, STATIC);
          f.gy = hit && Math.abs(pel.p.y - hit.t - this.groundY) < .5 ? pel.p.y - hit.t : this.groundY;
        }
      }
      f.prev.copy(f.pos);
      if (f.t < 1) {
        f.t = Math.min(1, f.t + dt / f.dur);
        const e = smooth(f.t);
        f.to.set(tx, f.gy + .045, tz); f.pos.lerpVectors(f.from, f.to, e); f.pos.y += Math.sin(f.t * Math.PI) * f.lift;
        f.yaw = f.fromYaw + angDiff(by, f.fromYaw) * e; f.pitch = lerp(-.55, .3, f.t) * Math.min(1, spd / 2) * Math.sin(f.t * Math.PI);
        if (s === 'R') this.phase = f.t * Math.PI; else this.phase = Math.PI + f.t * Math.PI;
        if (f.t >= 1) { this.game.stepSound(this, f.pos, spd); if (dead) this.stagger = Math.min(1, this.stagger + .12); }
      } else if (!this.grounded) { f.pos.set(hx + pel.v.x * .05, pel.p.y - .78, hz + pel.v.z * .05); f.pitch = -.5; }
      let kick = 0;
      if (s === 'R' && this.kickT > 0) {
        const kt = 1 - this.kickT / .5; kick = Math.sin(clamp(kt * 1.15, 0, 1) * Math.PI);
        _v3.copy(pel.p).addScaledVector(this.flat, .15 + .72 * kick); _v3.y += -.55 + .5 * kick + clamp(this.pitch, -.7, .4) * .5 * kick;
        f.pos.lerpVectors(f.pos, _v3, Math.min(1, kick * 2)); f.pitch = .9 * kick; f.t = 1; f.yaw = this.yaw;
        if (kt > .38 && !this.kicked) { this.kicked = true; this.landKick(); }
      }
      // Ankle target from the foot target, then thigh and shin by IK
      const foot = P['foot' + s], thigh = P['thigh' + s], shin = P['shin' + s];
      if (!thigh.attached) continue;
      const str = m * (dead ? .35 : 1);
      euler(_q2, f.pitch, f.yaw, 0);
      const ankle = _v2.set(0, .045, .03).applyQuaternion(_q2).add(f.pos);
      const hip = V().copy(thigh.a1).applyQuaternion(pel.q).add(pel.p);
      const pole = V(-Math.sin(f.yaw) + rx * sg * .12, .15, -Math.cos(f.yaw) + rz * sg * .12);
      const qa = this.qa ||= Q(), qb = this.qb ||= Q();
      ik2(hip, ankle, THIGH, SHIN, pole, -1, qa, qb);
      this.drive(thigh, qa, 26, .55 * str); this.drive(shin, qb, 26, .55 * str); this.drive(foot, _q2, 22, .5 * str);
      const vr = V().subVectors(f.pos, f.prev).divideScalar(dt); if (vr.length() > 16) vr.setLength(16);
      if (hip.distanceTo(ankle) < THIGH + SHIN + .1) this.pull(foot, f.pos, vr, 28, .55 * str, 3);
    }
  }

  // Unpowered body: only joint limits, a little residual tension, and dying twitches.
  limp() {
    for (const p of this.list) if (!p.body.isSleeping()) { this.softLimit(p); p.dirty = true; }
    if (this.alive && this.conscious) for (const s of ['R', 'L']) { // cradle the head and curl up a bit
      this.drive(this.parts['thigh' + s], _q2.copy(this.parts.pelvis.q).multiply(qx(.7)), 6, .03); this.drive(this.parts['uarm' + s], _q2.copy(this.parts.chest.q).multiply(qx(.9)), 6, .04);
    } else if (this.deadT !== undefined && this.t - this.deadT < 2.2 && Math.random() < .03) {
      const p = this.list[(Math.random() * this.list.length) | 0]; p.w.x += rand(-4, 4); p.w.z += rand(-4, 4);
    }
  }
  softLimits(names) { for (const n of names) this.softLimit(this.parts[n]); }
  softLimit(p) {
    if (p.jt !== 'ball' || !p.attached || !p.parent) return;
    _q.copy(p.q).multiply(_q2.copy(p.parent.q).invert()); // world-space rotation from parent to child
    if (_q.w < 0) _q.set(-_q.x, -_q.y, -_q.z, -_q.w);
    const a = 2 * Math.acos(Math.min(1, _q.w)); if (a <= p.lim) return;
    const s = Math.sqrt(1 - _q.w * _q.w) || 1, k = Math.min(3, (a - p.lim) * 14);
    _ax.set(_q.x / s, _q.y / s, _q.z / s);
    const rel = _v3.subVectors(p.w, p.parent.w).dot(_ax), d = -(rel + k) * .3; if (d > 0) return;
    p.w.addScaledVector(_ax, d); p.parent.w.addScaledVector(_ax, -d * Math.min(.5, p.mass / p.parent.mass)); p.dirty = p.parent.dirty = true;
  }

  // ---- hands ----
  freeSupport(gun) { const o = other(gun.hand), h = this.hands[o]; return !h.item && !h.grab && !h.reaching && this.handOk(o); }

  useHands(dt) {
    const up = this.state === 'up', m = up ? smooth(this.rise) * (1 - this.stagger * .5) : 0;
    this.updateEye();
    for (const s of ['R', 'L']) {
      const h = this.hands[s]; h.noGrab = Math.max(0, h.noGrab - dt);
      if (h.item && (!this.handOk(s) || !this.alive || !this.conscious)) this.drop(s);
      if (h.grab && (!h.reaching || !up || !this.handOk(s) || h.grab.gone)) this.letGo(s);
      if (h.item) this.holdItem(s, h, dt, m);
    }
    this.runActs(dt, up);
    for (const s of ['R', 'L']) this.arm(s, this.hands[s], dt, m);
  }

  // The item chases its pose and the hand chases the item, so a gun that hits a doorframe takes the arms with it.
  holdItem(s, h, dt, m) {
    const it = h.item, b = it.body, sg = side(s), tq = h.tgtQ, tp = h.tgt, P = this.parts;
    it.v.copy(b.linvel()); it.w.copy(b.angvel());
    let kp = 20, kq = 17, a = .42, ox, oy, oz, rx = 0, ry = 0, rz = 0;
    const n = this.t + this.noise;
    if (it.kind === 'gun') {
      const d = it.def, two = this.freeSupport(it), A = two || !d.two ? this.adsV : 0, sp = this.sprintV, both = this.hands.R.item?.kind === 'gun' && this.hands.L.item?.kind === 'gun';
      it.two = two;
      if (d.two) { ox = lerp(.12, 0, A); oy = lerp(-.235, -d.sight, A); oz = lerp(-.235, -.275, A); } else { ox = lerp(.1, 0, A); oy = lerp(-.17, -d.sight, A); oz = lerp(-.4, -.45, A); }
      if (both) ox = .2;
      ox += sp * .02; oy -= sp * .1; oz += sp * .05; rx = -sp * .55; ry = sp * (d.two ? .95 : .2);
      const busy = this.acts.length ? 1 : 0; this.busyV = lerp(this.busyV || 0, busy, dt * 8);
      rx += this.busyV * .28; rz = this.busyV * .35; oy += this.busyV * .05; oz += this.busyV * .02;
      const sw = (.0045 + (two ? 0 : d.two ? .02 : .006) + (this.hp['arm' + s] < 25 ? .03 : 0) + (this.blood < 70 ? .012 : 0)) * (1 - A * .45) * (this.crouchV > .5 ? .7 : 1);
      rx += (Math.sin(n * 1.3) + Math.sin(n * 2.9) * .5) * sw; ry += (Math.cos(n * 1.1) + Math.sin(n * 2.3) * .5) * sw;
      const grip = two ? 1 : d.two ? .42 : .75; kq = (d.weight > 3 ? 15 : d.weight > 2 ? 17 : 21) * lerp(.7, 1, grip); a = .3 * grip + .08;
      rz -= this.leanV * .3;
    } else if (it.kind === 'ball') { ox = .17; oy = -.26 + it.def.r; oz = -.42; } else { ox = .17; oy = -.2; oz = -.38; }
    if (h.wind > 0 && it.kind !== 'gun') { const w = h.wind; ox = lerp(ox, .26, w); oy = lerp(oy, .06, w); oz = lerp(oz, .1, w); }
    tp.set(ox * sg, oy, oz).applyQuaternion(this.aimQ).add(this.eye);
    tq.copy(this.aimQ).multiply(euler(_q2, rx, ry * sg, rz * sg));
    if (it.kind === 'shell') tq.multiply(qx(0));
    if (h.act) { h.act.target(_v2); tp.copy(_v2).sub(_v3.copy(it.palm).applyQuaternion(tq)); }
    // Keep the grip within reach of the shoulder
    const sh = this.at('chest', .215 * sg, .16, 0, _v2); _v3.subVectors(tp, sh); const L = _v3.length(); if (L > .5) tp.copy(sh).addScaledVector(_v3, .5 / L);

    a *= Math.max(m, .05) * (1 - P['farm' + s].weak * .8);
    const q = _q3.copy(b.rotation()), bp = V().copy(b.translation());
    if (bp.distanceTo(sh) > 1.15) { if (it.kind === 'gun' && it.stuck > .5) { this.drop(s); return; } it.stuck = (it.stuck || 0) + dt; } else it.stuck = 0;
    _v.subVectors(tp, bp).multiplyScalar(kp); const vl = _v.length(); if (vl > 9) _v.multiplyScalar(9 / vl);
    _v.add(P.chest.v).sub(it.v).multiplyScalar(a); const dl = _v.length(); if (dl > 1.4) _v.multiplyScalar(1.4 / dl);
    it.v.add(_v); it.v.y += 9.81 * dt * Math.min(1, m * 1.2);
    _q.copy(q).invert().premultiply(tq); if (_q.w < 0) _q.set(-_q.x, -_q.y, -_q.z, -_q.w);
    const sn = Math.sqrt(Math.max(0, 1 - _q.w * _q.w)), an = 2 * Math.acos(Math.min(1, _q.w));
    if (sn > 1e-4) _ax.set(_q.x, _q.y, _q.z).multiplyScalar(an * kq / sn); else _ax.set(0, 0, 0);
    _ax.sub(it.w).multiplyScalar(a); const wl = _ax.length(); if (wl > 5) _ax.multiplyScalar(5 / wl); it.w.add(_ax);
    b.setLinvel(it.v, true); b.setAngvel(it.w, true);
    if (it.kind === 'gun') this.gunStep(it, h, dt);
  }

  arm(s, h, dt, m) {
    const P = this.parts, ua = P['uarm' + s], fa = P['farm' + s], hd = P['hand' + s], sg = side(s);
    if (!hd.attached && !fa.attached) return;
    const broken = this.hp['arm' + s] <= 0;
    let str = m * (broken ? .06 : 1), vRef = this.vel, curl = .3, fast = .5;
    const T = _v3.set(0, 0, 0).clone(), TQ = this.hq ||= Q();
    const gun = this.gun;
    if (h.item) {
      const it = h.item, iq = _q3.copy(it.body.rotation()); vRef = it.v; fast = .8;
      if (it.kind === 'gun') { it.world(_v.set(.032 * sg, -.04, .035), T); TQ.copy(iq).multiply(GRIP_Q); curl = .95; }
      else if (it.kind === 'ball') { const up = _v.set(0, -1, 0).applyQuaternion(this.aimQ); T.copy(it.body.translation()).addScaledVector(up, it.def.r + .012); T.addScaledVector(this.fwd, .02); TQ.copy(this.aimQ).multiply(PALMUP_Q[s]); curl = .22; }
      else { it.world(_v.set(it.palm.x + .03 * sg, it.palm.y, it.palm.z + .03), T); TQ.copy(iq).multiply(GRIP_Q); curl = .75; }
    } else if (h.act) {
      h.act.target(T); TQ.copy(this.aimQ).multiply(GRIP_Q); curl = .6; fast = .55;
    } else if (this.surrender || this.cuffed) {
      if (this.cuffed) { this.at('pelvis', .045 * sg, .12, this.team === 2 ? -.24 : .2, T); euler(TQ, this.team === 2 ? .7 : 0, this.bodyYaw, .5 * -sg); }
      else { this.at('chest', .24 * sg, .42, -.06, T); euler(TQ, Math.PI, this.yaw, 0); curl = .05; }
    } else if (h.jab > 0) {
      T.set(.02 * sg, -.08, -.8).applyQuaternion(this.aimQ).add(this.eye); TQ.copy(this.aimQ).multiply(euler(_q2, 1.45, 0, 0)); curl = 1; fast = .8; this.jab(s, h, dt);
    } else if (h.reaching) {
      if (h.goal && !h.grab) T.copy(h.goal); else T.set(.1 * sg, -.06, -h.ext).applyQuaternion(this.aimQ).add(this.eye);
      TQ.copy(this.aimQ).multiply(euler(_q2, 1.35, 0, 0)); curl = h.grab ? .7 : .08; fast = .6;
      if (h.grab) this.haul(s, h, T, dt); else this.tryGrab(s, h);
    } else if (this.bandaging > 0) { this.bandageSpot(T); T.x += Math.sin(this.t * 14 + sg) * .05; T.y += Math.cos(this.t * 14 + sg) * .05; TQ.copy(this.aimQ).multiply(GRIP_Q); curl = .6; }
    else if (gun && gun.hand !== s && this.freeSupport(gun) && this.sprintV < .9 && (gun.def.two || this.adsV > .25)) {
      const d = gun.def, iq = _q3.copy(gun.body.rotation()); vRef = gun.v; fast = .75;
      if (d.two) { _v.copy(d.support); if (d.slide) _v.z += gun.boltT * d.boltTravel; _v.y -= .04; gun.world(_v, T); TQ.copy(iq).multiply(SUPPORT_Q[s]); curl = .5; }
      else { gun.world(_v.set(.036 * sg, -.05, .01), T); TQ.copy(iq).multiply(qx(1.05)); curl = .8; }
    } else { // hanging, swinging opposite the legs
      const spd = Math.min(1, Math.hypot(this.vel.x, this.vel.z) / 4), sw = Math.sin((this.phase || 0)) * sg * -.3 * spd, run = this.sprintV;
      if (this.crawling) { const r = Math.sin(this.t * 4 + sg) * .5 + .5; T.set(.2 * sg, -.3 + r * .1, -.25 - r * .3).applyQuaternion(euler(_q2, 0, this.yaw, 0)).add(this.eye); T.y = Math.max(T.y, this.groundY + .06); }
      else this.at('chest', (.235 + run * .02) * sg, -.36 + run * .3 + Math.abs(sw) * .1, -.06 - sw - run * .16, T);
      euler(TQ, run * 1.3 + .1, this.yaw - .2 * sg, .1 * sg); curl = .35 + run * .35; str *= .6;
    }
    h.curl = lerp(h.curl, curl, Math.min(1, dt * 14));
    // IK from the real shoulder to the wrist
    const root = this.at('chest', .215 * sg, .16, 0, V());
    const wrist = _v.set(0, .055, 0).applyQuaternion(TQ).add(T).clone();
    const pole = _v.set(.42 * sg, -.75, .55).applyQuaternion(P.chest.q).clone();
    ik2(root, wrist, UARM, FARM, pole, 1, _q2, _q3); const qf = this.qf ||= Q(); qf.copy(_q3);
    this.drive(ua, _q2.clone(), 26, .5 * str); this.drive(fa, qf, 28, .5 * str); this.drive(hd, TQ, 26, .55 * str);
    if (str > .02 && root.distanceTo(wrist) < .72) this.pull(hd, T, vRef, 26, fast * str, 3);
    else if (str > .02) { _v2.subVectors(T, root).setLength(.56).add(root); this.pull(hd, _v2.clone(), vRef, 20, .5 * str, 2); }
  }

  press(s, down) {
    const h = this.hands[s]; if (h.down === down) return; h.down = down; h.downT = this.t;
    if (this.surrender || this.cuffed) return;
    if (down) {
      h.edge = true;
      if (h.item) return;
      const goal = this.lookItem();
      const g = this.gun;
      if (g && g.hand !== s && this.freeSupport(g) && !goal) { this.ctl.ads = true; h.ads = true; return; }
      h.reaching = true; h.goal = null; h.goalItem = goal; h.ext = .62; h.hitDone = false;
    } else {
      if (h.ads) { this.ctl.ads = false; h.ads = false; }
      if (h.reaching && !h.item && !h.grab && this.t - h.downT < .24 && this.state === 'up') { h.jab = .26; h.hitDone = false; this.parts.chest.w.y += side(s) * 3; this.game.audio.at('whoosh', this.eye, .3); }
      h.reaching = false; h.goal = null; h.goalItem = null;
      if (h.item && h.item.kind !== 'gun' && h.wind > 0 && !h.act) this.throwItem(s);
      h.wind = 0;
    }
  }
  lookItem(max = 2.3) {
    let best = null, bs = .955;
    for (const it of this.game.items) {
      if (it.holder || it.stowed) continue;
      const p = _v.copy(it.body.translation()), d = p.distanceTo(this.eye); if (d > max) continue;
      const c = p.sub(this.eye).normalize().dot(this.fwd) + (it.kind === 'gun' ? .006 : 0); if (c > bs) { bs = c; best = it; }
    }
    return best;
  }
  tryGrab(s, h) {
    const net = this.game.net;
    const hd = this.parts['hand' + s], palm = _v2.set(-.03 * side(s), -.04, 0).applyQuaternion(hd.q).add(hd.p).clone();
    if (h.goalItem) { if (h.goalItem.holder || h.goalItem.dead) h.goalItem = h.goal = null; else { h.goal = h.goal || V(); h.goalItem.kind === 'gun' ? h.goalItem.world(_v.set(0, -.03, .02), h.goal) : h.goal.copy(h.goalItem.body.translation()); } }
    const age = this.t - h.downT;
    if (h.noGrab > 0 || age < .05) return;
    if (h.goalItem) { const r = h.goalItem.kind === 'ball' ? h.goalItem.def.r : 0; if (palm.distanceTo(h.goal) < .2 + r) this.take(h.goalItem, s); return; }
    let item = null, big = null;
    this.game.phys.overlap(palm, .1, 0xffff & ~charBit(this.idx) & ~HULL & ~STATIC, m => { if (m.item && !m.item.holder && !m.item.stowed) item = m.item; else if (m.body && !m.item) big = m; });
    if (item) { this.take(item, s); return; }
    if (!big) return;
    if (age < .24) return; // a quick tap is a jab, a hold is a grab
    net?.claimBody(big.body);
    const w = this.game.phys.world, tb = big.body, la = _v.copy(palm).sub(tb.translation()).applyQuaternion(_q.copy(tb.rotation()).invert()).clone();
    const ha = _v2.copy(palm).sub(hd.p).applyQuaternion(_q.copy(hd.q).invert()).clone();
    const joint = w.createImpulseJoint(RAPIER.JointData.spherical(ha, la), hd.body, tb, true); joint.setContactsEnabled(false);
    h.grab = { joint, body: tb, meta: big, la, dist: palm.distanceTo(this.eye) }; h.ext = clamp(h.grab.dist, .35, .7); this.game.audio.at('cloth', palm, .5);
    (this.game.grabs ||= new Set()).add(h.grab);
  }
  jab(s, h, dt) {
    h.jab -= dt; if (h.hitDone) return; const hd = this.parts['hand' + s], at = _v2.copy(hd.p).clone(); let m = null;
    this.game.phys.overlap(at, .13, 0xffff & ~charBit(this.idx) & ~HULL & ~STATIC, x => { if (x.body && (!m || x.kind === 'limb')) m = x; }); if (!m) return;
    h.hitDone = true; this.game.audio.at('punch', at, .8); if (m.kind === 'limb') m.char.blunt(m.part, at, this.fwd, m.part === 'head' ? 13 : 9, this); else if (this.game.net?.claimBody(m.body) !== false) m.body.applyImpulseAtPoint(V().copy(this.fwd).multiplyScalar(Math.min(30, m.body.mass() * 5)), at, true);
  }
  haul(s, h, T, dt) {
    const g = h.grab; if (!g.body.isValid()) { h.grab = null; return; }
    const at = _v.copy(g.la).applyQuaternion(_q.copy(g.body.rotation())).add(g.body.translation()).clone();
    if (at.distanceTo(this.eye) > 1.7) { this.letGo(s); h.reaching = false; return; }
    const mass = Math.min(45, g.body.mass() * (g.meta.char ? 5 : 1) + 2), vel = _v2.copy(g.body.linvel());
    const J = _v3.subVectors(T, at).multiplyScalar(9).add(this.vel).sub(vel).multiplyScalar(mass * .16); J.y += 9.81 * dt * Math.min(mass, 26);
    const lim = 620 * dt, l = J.length(); if (l > lim) J.multiplyScalar(lim / l);
    if (g.meta.char?.remote) this.game.net?.pull(g.meta.char, g.meta.part, J, dt); else g.body.applyImpulseAtPoint(J, at, true);
    for (const n of ['pelvis', 'chest']) this.parts[n].v.addScaledVector(J, -.35 / 75);
    if (g.meta.char && g.meta.char.state === 'up' && g.meta.char !== this) g.meta.char.balance -= dt * .35;
  }
  letGo(s) { const g = this.hands[s].grab; if (!g) return; this.hands[s].grab = null; this.game.grabs?.delete(g); if (!g.gone && g.joint.isValid()) this.game.phys.world.removeImpulseJoint(g.joint, true); }

  take(item, s, instant) {
    const h = this.hands[s]; if (h.item) return;
    if (item.holder) return;
    this.game.net?.claim(item);
    if (item.kind === 'gun' && instant) { item.body.setTranslation(this.at('hand' + s, 0, 0, 0), true); item.body.setRotation(this.aimQ, true); this.game.phys.snap(item.body); }
    h.item = item; item.hold(this, s); h.reaching = false; h.goal = null; h.goalItem = null; h.wind = 0; h.edge = false; h.downT = this.t; h.blockUntilUp = h.down;
    if (item.kind === 'nade') item.fuseHand = null;
    if (!instant) this.game.audio.at('pickup', item.body.translation(), .5);
  }
  drop(s, vel) {
    const h = this.hands[s], it = h.item; if (!it) return; h.item = null; h.wind = 0; h.blockUntilUp = false;
    if (h.act) this.cancelActs();
    it.release(vel || V().copy(it.body.linvel()).addScaledVector(this.flat, .6), null);
    if (it.kind === 'nade' && it.primed) it.fuse = it.fuse ?? 3.2;
    if (it.kind === 'gun') it.boltHeld = 0;
    this.ctl.ads = false;
  }
  throwItem(s) {
    const h = this.hands[s], it = h.item, pw = h.wind, heavy = it.def?.mass || .4;
    const v = V().copy(this.fwd).multiplyScalar(lerp(3.2, 16, pw) / (1 + heavy * .16)); v.y += lerp(1, 2.4, pw); v.add(this.vel);
    h.item = null; it.release(v, V(rand(-9, 9), rand(-4, 4), rand(-9, 9)));
    if (it.kind === 'nade') { it.fuse = 3.2; it.owner = this; this.game.audio.at('pin', this.eye, .8); }
    this.parts['hand' + s].v.addScaledVector(this.fwd, 5); this.parts.chest.w.y += side(s) * 2.5; h.noGrab = .4;
    this.game.audio.at('whoosh', this.eye, .4); this.lastThrow = it;
  }
  swap() {
    const { R, L } = this.hands; if (this.acts.length) return;
    [R.item, L.item] = [L.item, R.item];
    for (const s of ['R', 'L']) { const h = this.hands[s]; if (h.item) h.item.hand = s; h.wind = 0; }
    this.game.audio.at('cloth', this.eye, .5);
  }
  stow(slot) {
    const h = this.hands.R.item?.kind === 'gun' ? 'R' : 'L', it = this.hands[h].item; if (!it || it.kind !== 'gun' || it.def.slot !== slot || this.slots[slot]) return false;
    this.cancelActs(); this.hands[h].item = null; it.holder = null; this.mount(it); return true;
  }
  mount(it) { // a gun slung on the back or holstered on the thigh
    const slot = it.def.slot; it.stowed = true; it.wearer = this; it.boltHeld = 0; it.body.setEnabled(false); this.game.phys.synced.delete(it.body.syncEntry);
    const on = slot === 1 ? this.parts.chest.mesh : this.parts.thighR.mesh; on.add(it.group);
    if (slot === 1) { it.group.position.set(-.05, .02, .2); it.group.rotation.set(-1.05, Math.PI / 2, 0, 'YXZ'); } else { it.group.position.set(.105, .1, 0); it.group.rotation.set(-1.45, 0, 0); }
    this.slots[slot] = it;
  }
  unstow(it) {
    it.stowed = false; it.wearer = null; this.game.scene.add(it.group); it.body.setEnabled(true); const p = this.at('hand' + (this.handOk('R') ? 'R' : 'L'), 0, 0, 0);
    it.body.setTranslation(p, true); it.body.setRotation(this.aimQ, true); it.body.setLinvel(this.vel, true); it.body.setAngvel({ x: 0, y: 0, z: 0 }, true); this.game.phys.synced.add(it.body.syncEntry); this.game.phys.snap(it.body);
  }
  draw(slot) {
    const cur = this.gun; if (cur) { if (!this.stow(cur.def.slot)) this.drop(cur.hand); if (cur.def.slot === slot) { this.game.audio.at('cloth', this.eye, .6); return; } }
    const it = this.slots[slot]; if (!it) return; const s = this.handOk('R') && !this.hands.R.item ? 'R' : this.handOk('L') && !this.hands.L.item ? 'L' : null; if (!s) return;
    this.slots[slot] = null; this.unstow(it); this.take(it, s, false);
  }
  give(type, slotOnly) {
    const it = new Item(this.game, 'gun', type, this.at('chest', 0, 0, -.3)); const d = GUNS[type];
    if (d.mag) (this.spare[type] ||= []).push(...Array(d.mags).fill(d.cap)); else this.loose[type] = (this.loose[type] || 0) + d.loose;
    this.hands.R.item = it; it.hold(this, 'R');
    if (slotOnly) this.stow(d.slot); else { this.hands.R.item = null; it.holder = null; this.take(it, 'R', true); }
    return it;
  }

  // ---- reloading, one hand movement at a time ----
  queue(dur, target, done) { this.acts.push({ t: 0, dur: dur * PACE.reload * (this.handOk(this.offHand()) ? 1 : 2.4), target, done }); }
  offHand() { const g = this.gun; return g ? other(g.hand) : 'L'; }
  cancelActs() { this.acts.length = 0; this.auto = false; for (const s of ['R', 'L']) this.hands[s].act = null; const g = this.gun; if (g) g.boltHeld = 0; }
  runActs(dt, up) {
    if (!up && this.acts.length) { this.cancelActs(); return; }
    const o = this.offHand(), h = this.hands[o]; this.hands[other(o)].act = null;
    if (!this.gun && this.acts.length) { this.cancelActs(); return; }
    if (!this.acts.length && this.auto && this.gun) this.nextReload();
    const a = this.acts[0]; h.act = a && this.handOk(o) ? a : null;
    if (!a) return;
    a.t += dt;
    if (a.t >= a.dur) { this.acts.shift(); h.act = null; a.done?.(); }
  }
  pouch() { return o => this.at('pelvis', .16 * side(this.offHand()), .1, -.13, o); }
  well(g, back = 0) { return o => g.world(_v.copy(g.def.magAt).add({ x: 0, y: -.09 - back, z: 0 }), o); }
  clearOff() { const o = this.offHand(), it = this.hands[o].item; if (it && !(it.kind === 'mag' && it.type === this.gun.type) && it.kind !== 'shell') this.drop(o); this.hands[o].reaching = false; if (this.hands[o].grab) this.letGo(o); }
  takeMag() {
    const g = this.gun; if (!g || this.acts.length) return; if (g.def.brk && !g.open) return this.rack(); const list = this.spare[g.type], o = this.offHand();
    if (!g.def.mag) return this.loadMag();
    if (this.hands[o].item?.kind === 'mag') return;
    if (!list?.length) { this.say('No magazines left on your vest'); this.auto = false; return; }
    this.clearOff();
    this.queue(.34, this.pouch(), () => { const n = list.pop(), it = new Item(this.game, 'mag', g.type, this.at('hand' + o, 0, 0, 0), this.aimQ); it.rounds = n; if (this.handOk(o)) this.take(it, o, true); else { this.insert(g, it); } this.game.audio.at('cloth', this.eye, .5); });
  }
  insert(g, it) { g.mag = it.rounds; g.hasMag = true; it.dispose(); this.game.audio.at('magin', g.body.translation(), .8); g.body.applyImpulse({ x: 0, y: g.def.weight * .25, z: 0 }, true); }
  loadMag() { // R: magazine out if there is one, in if the hand holds one, or thumb in a shell
    const g = this.gun; if (!g || this.acts.length) return; const o = this.offHand(), it = this.hands[o].item;
    if (g.def.pump || g.def.brk) {
      if (g.def.brk && !g.open) return this.rack();
      if (g.mag >= g.def.cap) { this.auto = false; return; } if (!this.loose[g.type]) { this.say(g.def.round === 'shell' ? 'Out of shells' : 'Out of cartridges'); this.auto = false; return; }
      this.clearOff();
      this.queue(.24, this.pouch(), () => { this.loose[g.type]--; if (this.handOk(o)) this.take(new Item(this.game, 'shell', g.type, this.at('hand' + o, 0, 0, 0), g.body.rotation()), o, true); });
      this.queue(.26, x => g.world(g.def.slide ? _v.set(0, -.02, -.08) : _v.copy(g.def.magAt).add({ x: g.def.brk === 'side' ? -.05 : 0, y: .05, z: .03 }), x), () => { const s = this.hands[o].item; if (s?.kind === 'shell') s.dispose(); g.mag++; this.game.audio.at('shellin', g.body.translation(), .7); });
      return;
    }
    if (g.hasMag) {
      this.clearOff();
      this.queue(.24, this.well(g), () => {
        const m = new Item(this.game, 'mag', g.type, g.world(g.def.magAt), g.body.rotation()); m.rounds = g.mag; g.mag = 0; g.hasMag = false;
        m.lastHolder = this; m.body.setLinvel(V().copy(g.v).add({ x: rand(-.4, .4), y: -1.2, z: rand(-.4, .4) }), true); m.body.setAngvel({ x: rand(-6, 6), y: rand(-3, 3), z: rand(-6, 6) }, true); this.game.audio.at('magout', g.body.translation(), .8);
      });
    } else if (it?.kind === 'mag' && it.type === g.type) this.queue(.3, this.well(g, -.01), () => { const x = this.hands[o].item; if (x?.kind === 'mag') this.insert(g, x); });
    else if (it?.kind === 'mag') this.say('Wrong magazine'); else this.takeMag();
  }
  rack() {
    const g = this.gun; if (!g || this.acts.length) return;
    const held = this.hands[this.offHand()].item; if (held) this.drop(this.offHand());
    const at = () => g.body.translation(), RT = g.def.rackT || [.16, .13];
    if (g.def.brk) { // open it and shake out the empties, or close it up
      if (g.open) this.queue(.2, x => g.world(_v.copy(g.def.bolt).add({ x: 0, y: -.02, z: -.06 }), x), () => { g.open = false; g.chambered = g.mag > 0; this.game.audio.at('boltfwd', at(), .9); });
      else this.queue(.26, x => g.world(_v.copy(g.def.bolt).add({ x: 0, y: .03, z: .02 }), x), () => { g.open = true; g.chambered = false; for (; g.spentN > 0; g.spentN--) this.game.fx.casing(g); this.game.audio.at('boltback', at(), .9); });
      return;
    }
    this.queue(RT[0], x => g.world(_v.copy(g.def.bolt), x), () => { this.game.audio.at('boltback', g.body.translation(), .8); g.boltHeld = 1; g.boltT = 1; if (g.chambered && !g.spent) this.game.fx.casing(g, true); if (g.spent) this.game.fx.casing(g); g.spent = false; g.chambered = false; });
    this.queue(RT[1], x => g.world(_v.copy(g.def.bolt).add({ x: 0, y: 0, z: g.def.boltTravel * g.boltT }), x), () => { g.boltHeld = 0; if (g.mag > 0) { g.mag--; g.chambered = true; } this.game.audio.at('boltfwd', g.body.translation(), .8); });
  }
  autoReload() { const g = this.gun; if (!g || this.auto || this.acts.length) return; this.auto = true; this.autoFresh = false; }
  nextReload() {
    const g = this.gun, o = this.hands[this.offHand()].item;
    if (g.def.brk) { const more = g.mag < g.def.cap && this.loose[g.type] > 0; if (g.open !== more) return this.rack(); if (more) return this.loadMag(); this.auto = false; return; }
    if (g.def.pump) { if (!g.chambered && g.mag > 0) return this.rack(); if (g.mag < g.def.cap && this.loose[g.type] > 0) return this.loadMag(); this.auto = false; return; }
    if (o?.kind === 'mag' && o.type === g.type && !g.hasMag) { this.autoFresh = true; return this.loadMag(); }
    if (g.hasMag && !this.autoFresh && this.spare[g.type]?.length) return this.loadMag();
    if (!g.hasMag) return this.takeMag();
    if (!g.chambered && g.mag > 0) return this.rack();
    this.auto = false;
  }
  hint() { // what the hands should do next
    const g = this.gun; if (!g) return null; const o = this.hands[this.offHand()].item;
    const rounds = g.def.round === 'shell' ? 'shells' : 'cartridges';
    if (g.def.brk) return g.open ? g.mag < g.def.cap && this.loose[g.type] > 0 ? ['R', `load ${rounds}`] : ['F', 'close it'] : g.mag ? null : ['R', 'open it'];
    if (g.def.pump) { if (!g.chambered && g.mag > 0) return ['F', g.def.slide ? 'pump' : 'work the bolt']; if (!g.chambered) return ['R', `load ${rounds}`]; return null; }
    if (!g.hasMag) return o?.kind === 'mag' ? ['R', 'insert magazine'] : ['Z', 'take a magazine'];
    if (!g.chambered) return g.mag > 0 ? ['F', 'rack the action'] : ['R', 'magazine out'];
    return null;
  }
  say(t) { if (this.isPlayer) this.game.hud.toast(t); }

  gunStep(g, h, dt) {
    const d = g.def; g.cool = Math.max(0, g.cool - dt);
    if (h.blockUntilUp) { if (!h.down) h.blockUntilUp = false; h.edge = false; return; }
    const trig = h.down && (g.fireAuto || h.edge);
    if (!trig || this.ko > 0 || this.surrender) { h.edge = false; return; }
    if (g.cool > 0) return;
    h.edge = false;
    if (this.acts.length) { if (this.auto && g.chambered) this.cancelActs(); else return; }
    if (this.sprintV > .6) return;
    if (!g.chambered) { if (!g.dry) { this.game.audio.at('dry', g.body.translation(), .6); g.dry = true; } g.cool = .25; return; }
    g.dry = false; this.fire(g);
  }
  fire(g) {
    const d = g.def, q = Q().copy(g.body.rotation()), dir = V(0, 0, -1).applyQuaternion(q), mz = g.world(d.muzzle), game = this.game;
    // Do not let the barrel shoot through a wall it is poking into
    const inside = V().copy(g.body.translation()); const hit = game.phys.cast(inside, V().subVectors(mz, inside).normalize(), inside.distanceTo(mz), STATIC, null); const from = hit ? inside : mz;
    const seed = (Math.random() * 65535) | 0; spray(game, from, dir, d, this, seed); game.net?.shot(this, g, from, dir, seed);
    g.cool = 60 / d.rpm; g.heat = Math.min(1, g.heat + .12);
    const loose = g.two ? 1 : d.two ? 2.3 : this.adsV > .5 ? .8 : 1.25;
    const back = V().copy(dir).multiplyScalar(-d.recoil * loose), right = V(1, 0, 0).applyQuaternion(q);
    g.v.add(back); g.w.addScaledVector(right, d.climb * loose * rand(.8, 1.15) * .62).addScaledVector(Y, rand(-1, 1) * d.climb * .22 * loose);
    g.body.setLinvel(g.v, true); g.body.setAngvel(g.w, true);
    this.parts.chest.v.addScaledVector(back, .22); this.parts.chest.w.addScaledVector(right, d.recoil * .5); this.climb = Math.min(2, this.climb + d.recoil * .5);
    if (this.isPlayer) { this.pitch += d.climb * .0011 * loose; this.yaw += rand(-1, 1) * d.climb * .0005 * loose; }
    g.boltT = d.pump || d.brk ? 0 : 1; g.chambered = false;
    if (d.brk) { g.mag--; g.spentN++; g.chambered = g.mag > 0; } else if (d.pump) g.spent = true; else { game.fx.casing(g); if (g.hasMag && g.mag > 0) { g.mag--; g.chambered = true; } else g.boltT = 1; }
    game.fx.muzzle(from, dir, d); game.audio.at(d.sound, mz, 1); game.noise(this, mz, 38 * (d.quiet || 1)); this.lastShot = game.time; this.shots = (this.shots || 0) + 1;
  }

  tickHands(dt) { // winding up a throw
    for (const s of ['R', 'L']) { const h = this.hands[s]; if (h.blockUntilUp && !h.down) { h.blockUntilUp = false; h.edge = false; h.wind = 0; } if (h.item && h.item.kind !== 'gun' && h.down && !h.blockUntilUp && !h.act) h.wind = Math.min(1, Math.max(.05, h.wind + dt * 1.35)); }
  }
  jump() { if (this.grounded && this.state === 'up' && this.rise >= 1 && !this.legsOut && this.active && this.crouchV < .5) { for (const p of this.list) if (p.attached) { p.body.setLinvel(V().copy(p.body.linvel()).add({ x: 0, y: 3.7, z: 0 }), true); } this.air = .25; this.grounded = false; } }
  dive() { if (this.state !== 'up' || !this.active) return; const f = V().copy(this.flat).multiplyScalar(2.6); f.y = 1.6; for (const p of this.list) p.body.setLinvel(V().copy(p.body.linvel()).add(f), true); this.fall(.9, true); }
  kick() { if (this.kickT > 0 || this.state !== 'up' || !this.active || this.legsOut) return; this.kickT = .5; this.kicked = false; this.game.audio.at('whoosh', this.pos(), .4); }
  landKick() {
    const o = V(), dir = V(); const seen = new Set();
    for (const [h, sp] of [[.05, 0], [-.35, 0], [-.7, 0], [-.84, 0], [-.35, .3], [-.35, -.3], [-.7, .3], [-.7, -.3], [-.84, .22], [-.84, -.22], [-.84, .55], [-.84, -.55]]) {
      o.copy(this.pos()); o.y += h; dir.copy(this.flat).applyAxisAngle(Y, sp); if (h < -.5) dir.y = .02;
      const r = this.game.phys.cast(o, dir, 1.25, 0xffff & ~HULL & ~charBit(this.idx)); if (!r) continue; const m = r.meta; o.addScaledVector(dir, r.t);
      if (m.char) { if (!seen.has(m.char)) { seen.add(m.char); m.char.blunt(m.part, o, dir, 14, this, true); this.game.audio.at('punch', o, 1); } }
      else if (m.kind === 'glass') m.break(o, dir);
      else if (m.body && !seen.has(m.body)) { seen.add(m.body); this.game.net?.claimBody(m.body); const ms = m.body.mass(), J = m.kind === 'door' ? 60 : Math.min(95, ms * (m.item ? 13 : 7)); const d = V().copy(this.fwd).setY(Math.max(.12, this.fwd.y * .6 + .25)).normalize(); m.body.applyImpulseAtPoint(V().copy(m.kind === 'door' ? this.flat : d).multiplyScalar(J), o, true); if (m.item) m.item.lastThrow = this; this.game.audio.at(m.kind === 'door' ? 'doorkick' : m.surf === 'rubber' ? 'ball' : 'thud', o, 1); }
      else if (m.kind === 'static' && !seen.size) { seen.add(m); this.game.audio.at('thud', o, .5); this.stagger = Math.min(1, this.stagger + .1); }
    }
  }

  // ---- injuries ----
  fall(t, voluntary) {
    if (this.remote) return;
    if (this.state !== 'down') { this.state = 'down'; this.setGroups(); this.cancelActs(); for (const s of ['R', 'L']) { if (this.hands[s].grab) this.letGo(s); if (!voluntary && this.hands[s].item && Math.random() < .45) this.drop(s); } if (!voluntary) this.game.audio.at('fall', this.pos(), .6); }
    this.ko = Math.max(this.ko, t ?? rand(1.4, 2.6)); this.balance = 0; this.rise = 0; this.kickT = 0;
  }
  hurt(zone, dmg, by) {
    if (!this.alive || this.immortal || this.remote) return; const was = this.hp[zone]; this.hp[zone] = Math.max(-60, was - dmg);
    if (by) { this.dmgBy = by; this.dmgAt = this.game.time; }
    this.pain = Math.min(1, this.pain + dmg * .014);
    if (this.isPlayer) this.game.hud.hurt(dmg);
    if (was > 0 && this.hp[zone] <= 0) {
      if (zone === 'head' || zone === 'chest' || zone === 'gut') return this.die(zone);
      this.game.audio.at('bone', this.pos(), .9); this.say(`Your ${ZONE_NAME[zone]} is broken`);
      if (zone[0] === 'l') { this.balance -= .85; } else { const s = zone.slice(-1); this.drop(s); }
    }
    if (Math.random() < dmg * .03) this.game.voice(this, 'pain');
  }
  blunt(part, at, dir, dmg, by, kick) {
    this.game.net?.blunt(this, part, at, dir, dmg, by, kick);
    if (this.remote) { if (part === 'head' && dmg > 8) this.game.fx.blood(at, dir, 5, 2); this.game.onHit?.(this, by); return; }
    if (kick) { this.balance -= .55; for (const p of this.list) if (p.attached) p.body.setLinvel(V().copy(p.body.linvel()).add({ x: dir.x * 2.2, y: 0, z: dir.z * 2.2 }), true); }
    const p = this.parts[part]; p.body.applyImpulseAtPoint(V().copy(dir).multiplyScalar(Math.min(p.mass, 14) * 3.2), at, true); p.weak = Math.max(p.weak, .8);
    this.stagger = Math.min(1, this.stagger + dmg * .035); this.balance -= dmg * (part === 'head' ? .045 : .016); this.hurt(p.zone, dmg * (part === 'head' ? .7 : .8), by); this.game.onHit?.(this, by);
    if (part === 'head' && dmg > 8) this.game.fx.blood(at, dir, 5, 2);
  }
  hit(part, at, dir, dmg, info) {
    if (!info.quiet) this.game.net?.hit(this, part, at, dir, dmg, info.owner);
    if (this.remote) return this.hitLook(part, at, dir, dmg, info.owner);
    const p = this.parts[part], z = p.zone, fx = this.game.fx, wasUp = this.state === 'up';
    let d = dmg, armored = false;
    if (part === 'chest' && this.vest > 0) { d *= 1 - .68 * this.vest; armored = true; this.vest = Math.max(0, this.vest - dmg * .0032); }
    if (part === 'head' && this.helmet > 0 && dmg < 40) { d *= .3; armored = true; this.helmet = 0; this.game.audio.at('ping', at, .9); }
    // Momentum, exaggerated a little so hits read
    p.body.applyImpulseAtPoint(V().copy(dir).multiplyScalar(Math.min(p.mass * 3.2, dmg * .22 + 2)), at, true);
    p.weak = 1; if (p.parent) p.parent.weak = Math.max(p.parent.weak, .6); for (const k of p.kids) k.weak = Math.max(k.weak, .7);
    this.stagger = Math.min(1, this.stagger + dmg * .011); this.balance -= dmg * (z[0] === 'l' ? .012 : z === 'head' ? .02 : .0055) * (wasUp ? 1 : 0);
    if (armored && d < dmg * .5) { fx.puff(at, dir, 4, '#9a968a'); if (d < 7) { this.hurt(z, d, info.owner); this.game.onHit?.(this, info.owner); return; } }
    fx.blood(at, V().copy(dir).negate(), 5 + d * .12, 2.2);
    this.stain(p, at, .055 + d * .0009);
    if (p.attached) {
      const local = V().copy(at).sub(p.body.translation()).applyQuaternion(Q().copy(p.body.rotation()).invert());
      const near = this.wounds.find(w => w.part === part && w.p.distanceTo(local) < .12);
      if (near) near.rate += d * .014; else this.wounds.push({ part, p: local, rate: d * .032, n: V().copy(dir).negate().applyQuaternion(Q().copy(p.body.rotation()).invert()) });
      this.hurt(z, z === 'gut' ? d * .9 : d, info.owner); this.game.onHit?.(this, info.owner, z);
      const a = this.accum[part] ||= { t: 0, d: 0 }; if (this.game.time - a.t > .12) a.d = 0; a.t = this.game.time; a.d += dmg;
      if (a.d > 105 && part !== 'chest' && part !== 'pelvis') this.sever(part, dir, info.owner);
    }
  }
  // The visible half of a hit, for a body somebody else is running
  hitLook(part, at, dir, dmg, by) {
    const p = this.parts[part], fx = this.game.fx; if (part === 'chest' && this.vest > .3) { fx.puff(at, dir, 4, '#9a968a'); dmg *= .4; }
    fx.blood(at, V().copy(dir).negate(), 5 + dmg * .12, 2.2); this.stain(p, at, .055 + dmg * .0009); this.game.onHit?.(this, by);
    if (!p.attached) return; const inv = Q().copy(p.body.rotation()).invert(), local = V().copy(at).sub(p.body.translation()).applyQuaternion(inv);
    if (!this.wounds.some(w => w.part === part && w.p.distanceTo(local) < .12)) this.wounds.push({ part, p: local, rate: dmg * .032, n: V().copy(dir).negate().applyQuaternion(inv) });
  }
  exitWound(part, at, dir) { this.game.fx.spray(V().copy(at).addScaledVector(dir, .12), dir, 9); }
  // Blood soaks into the vertex colours around a point
  stain(p, at, r) {
    if (this.game.gore === 0) return;
    const l = V().copy(at).sub(p.body.translation()).applyQuaternion(Q().copy(p.body.rotation()).invert()), g = p.mesh.geometry, pos = g.attributes.position, col = g.attributes.color; let ch = false;
    for (let i = 0; i < pos.count; i++) { const dx = pos.getX(i) - l.x, dy = pos.getY(i) - l.y, dz = pos.getZ(i) - l.z, k = 1 - Math.sqrt(dx * dx + (dy < 0 ? dy * dy * .45 : dy * dy * 1.4) + dz * dz) / r; if (k > 0) { const a = Math.min(.92, k * 1.6); col.setXYZ(i, lerp(col.getX(i), .07, a), lerp(col.getY(i), .003, a), lerp(col.getZ(i), .003, a)); ch = true; } }
    if (ch) col.needsUpdate = true;
  }
  sever(part, dir, by) {
    const p = this.parts[part]; if (!p.attached || !p.joint || this.game.gore < 2) return false;
    this.game.phys.world.removeImpulseJoint(p.joint, true); p.joint = null; this.severLook(p, dir);
    this.game.audio.at('gore', p.p, 1); p.body.applyImpulse(V().copy(dir).multiplyScalar(p.mass * 3).add({ x: 0, y: p.mass * 1.6, z: 0 }), true);
    this.hp[p.zone] = Math.min(this.hp[p.zone], -20);
    if (part === 'head') this.die('head'); else if (p.zone[0] === 'l') this.balance = 0;
    this.say(`You lost your ${ZONE_NAME[p.zone]}`); return true;
  }
  severLook(p, dir) {
    const part = p.name;
    const off = q => { q.attached = false; q.col.setCollisionGroups(grp(SMALL, 0xffff & ~HULL)); q.col.setFriction(.9); q.kids.forEach(k => k.attached && off(k)); }; off(p);
    for (const s of ['R', 'L']) if (!this.parts['hand' + s].attached) this.drop(s);
    const at = this.at(p.parent.name, p.a1.x, p.a1.y, p.a1.z);
    this.wounds.push({ part: p.parent.name, p: p.a1.clone(), rate: 5.5, n: V().copy(p.a1).normalize(), jet: true }); this.wounds = this.wounds.filter(w => this.parts[w.part].attached);
    this.game.fx.blood(at, V().copy(dir), 26, 4); this.game.fx.gibs(at, dir, 5); this.stain(p.parent, at, .16); this.stain(p, at, .14);
    const rad = { thigh: .078, shin: .056, foot: .04, uarm: .06, farm: .044, hand: .03, head: .056 }[part.replace(/[RL]$/, '')]; for (const [q, l, u] of [[p, p.a2, true], [p.parent, p.a1, false]]) { const m = stump(rad, u !== (part === 'head')); m.position.copy(l); q.mesh.add(m); }
    this.severed.add(part);
  }
  die(cause) {
    if (!this.alive || this.immortal || this.remote) return; this.alive = false; this.cause = cause; this.deadT = this.t; this.bandaging = 0;
    this.fall(1e9); for (const s of ['R', 'L']) this.drop(s); if (cause !== 'head') this.game.voice(this, 'death'); this.game.onDeath(this, this.dmgBy);
  }
  vitals(dt) {
    let rate = 0; this.pain = Math.max(0, this.pain - dt * .12);
    for (const w of this.wounds) { if (w.done) continue; rate += w.rate; }
    this.bleeding = rate;
    if (this.alive && !this.immortal) {
      this.blood = clamp(this.blood - rate * dt * (this.state === 'down' ? .7 : 1), 0, 100);
      if (rate < .1) this.blood = Math.min(100, this.blood + dt * .8);
      if (this.blood < 40 && this.state === 'up') this.say('You pass out from blood loss');
      if (this.blood <= 18) this.die('blood');
    }
    this.leak(dt, rate);
    if (this.bandaging > 0) {
      const w = this.worst(); if (!w || this.state !== 'up' || !this.active) this.bandaging = 0;
      else { this.bandaging += dt; if (this.bandaging > 2.2 + Math.min(1.6, w.rate * .5)) { w.done = true; this.bandaging = this.worst() ? .001 : 0; this.game.audio.at('tape', this.pos(), .7); this.wrap(w); if (!this.bandaging) this.say('Bleeding stopped'); } }
    }
  }
  leak(dt, rate) {
    if (rate > .15 && this.game.gore > 0 && this.blood > 6) {
      if (!this.alive && !this.remote) { this.blood = Math.max(5, this.blood - rate * dt); }
      this.beat += dt * (this.alive ? 1.7 : .7); const pulse = this.beat > 1; if (pulse) this.beat = 0;
      this.drip -= dt * Math.min(9, 1.2 + rate * 1.6);
      if (this.drip <= 0) {
        this.drip = rand(.7, 1.2); const live = this.wounds.filter(w => !w.done), w = live[(Math.random() * live.length) | 0]; if (!w) return; const at = this.at(w.part, w.p.x, w.p.y, w.p.z);
        this.game.fx.drop(at, V(rand(-.3, .3), 0, rand(-.3, .3)).add(this.vel), w.rate);
        const p = this.parts[w.part]; this.stain(p, at, Math.min(.2, .05 + (w.soak = (w.soak || 0) + .006)));
        if (this.state === 'down' && this.vel2() < .6) this.game.fx.pool(at, Math.min(.85, .16 + (w.pool = (w.pool || 0) + .035 * Math.min(2, w.rate))), w);
      }
      if (pulse && this.alive) for (const w of this.wounds) if (!w.done && (w.jet || w.rate > 2.2)) { const at = this.at(w.part, w.p.x, w.p.y, w.p.z); this.game.fx.blood(at, V().copy(w.n).applyQuaternion(this.parts[w.part].q), w.jet ? 7 : 3, w.jet ? 2.6 : 1.5); }
    }
  }
  vel2() { return this.parts.chest.v.length(); }
  worst() { let b = null; for (const w of this.wounds) if (!w.done && (!b || w.rate > b.rate)) b = w; return b; }
  bandageSpot(out) { const w = this.worst(); return w ? this.at(w.part, w.p.x, w.p.y, w.p.z, out) : this.at('chest', 0, 0, -.2, out); }
  wrap(w) {
    const p = this.parts[w.part], round = /arm|thigh|shin/.test(w.part);
    const m = new THREE.Mesh(round ? new THREE.CylinderGeometry(.066, .062, .08, 12, 1, true) : new THREE.CircleGeometry(.055, 10), bandMat());
    if (round) { m.position.y = clamp(w.p.y, -.12, .12); const r = p.name.startsWith('thigh') ? 1.4 : p.name.startsWith('farm') ? .82 : 1.06; m.scale.set(r, 1, r); } else { m.position.copy(w.p).multiplyScalar(1.08); m.lookAt(V().copy(w.p).multiplyScalar(3)); }
    p.mesh.add(m);
  }

  frame(dt) { for (const s of ['R', 'L']) { const h = this.hands[s]; h.fingers.curl(h.curl); } }
  hideHead(on) { this.parts.head.mesh.traverse(o => o.layers.set(on ? 1 : 0)); }

  dispose() {
    for (const s of ['R', 'L']) { if (this.hands[s].grab) this.letGo(s); this.drop(s); }
    for (const it of [...this.game.items]) if (it.wearer === this) { it.group.removeFromParent(); it.dispose(); }
    for (const g of this.game.grabs || []) if (g.meta.char === this) { g.gone = true; this.game.grabs.delete(g); }
    for (const p of this.list) { this.game.phys.removeBody(p.body); p.mesh.geometry.dispose(); }
    this.game.scene.remove(this.root);
  }
}
// One trigger pull. The scatter comes from a seed, so every player's screen shows the same pattern.
export function spray(game, from, dir, d, owner, seed, ghost) {
  const rnd = () => { seed = (seed * 1664525 + 1013904223) >>> 0; return seed / 2147483648 - 1; };
  for (let i = 0; i < (d.pellets || 1); i++) game.shots.spawn(from, V().copy(dir).add({ x: rnd() * d.spread, y: rnd() * d.spread, z: rnd() * d.spread }).normalize(), d, owner, ghost);
}
let _bandm; const bandMat = () => (_bandm ||= new THREE.MeshStandardMaterial({ color: '#d9d3c4', roughness: 1, side: THREE.DoubleSide }));
