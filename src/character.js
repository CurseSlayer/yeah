// A person: 15 rigid bodies held together by joints and held up by "muscles" that chase IK poses.
// Nothing here is a canned animation. Lose balance, blood or a leg and the pose falls apart by itself.
import * as THREE from 'three';
import { mark, spatter as fleck, linen } from './soak.js';
import { FLARE } from './tools.js';
import { RAPIER, V, Q, grp, STATIC, PROP, HULL, SMALL, freeBit, clamp, lerp, smooth, rand, angDiff, ik2 } from './physics.js';
import { camoTag, dice, buildSegments, buildFingers, bodyMat, outfit, stump, strap, trim, pressHair, unjoin } from './charmesh.js';
import { hatKit } from './uniforms.js';
import { Item, GUNS } from './items.js';
import { SLOTS, options } from './attach.js';
import { farStep, farHold, farArm, farLoad, farFrame, wake } from './distant.js';
import { puppetStep } from './puppet.js';
import { Health, MED, MED_KEYS, limbOf, pierced } from './health.js';
import { ROUNDS, joules, flesh, harm, layers, cavity, holeIn, holeOut, spatter, skull, OFF, THICK, PIECE, stoppage } from './ballistics.js';
import { VESTS, HELMS, vestKit, helmKit, visor } from './armor.js';
import { Face } from './face.js';
import { plan, clip, opening, shards, beyond, heart } from './breach.js';
import { skin, dent, bruise, scorch, tear, squash, blow, crush } from './wounds.js';

const X = V(1, 0, 0), Y = V(0, 1, 0), Zc = V(0, 0, 1);
// name, parent, rest centre, shape, mass, joint position, joint type, limit
// Measurements below are for a person 1.8 m tall and 84 kg at 1.94 m. Everybody has their own height (k) and build (fat, -.5 to 1).
export const SC = 1.08;
const DEF = [
  ['pelvis', null, [0, .98, 0], ['box', .14, .1, .09], 14],
  ['chest', 'pelvis', [0, 1.28, 0], ['box', .16, .2, .1], 27, [0, 1.07, 0], 'ball', .65],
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
export const REST = DEF.map(d => [d[0], d[2]]); // for the menu pictures
export const girth = (n, fat) => (n === 'head' ? 1 + fat * .05 : n === 'pelvis' ? 1 + fat * .17 : n === 'chest' ? 1 + fat * .15 : /hand|foot/.test(n) ? 1 + fat * .07 : 1 + fat * .19);
export const shape = (cm, build) => { const k = cm / 180, fat = clamp((build - 40) / 60, -.5, 1); return { k, fat, kg: Math.round(84 * (k / SC) ** 2 * (1 + fat * .38)) }; };
// Weight sits on the belly, then the hips and the chest
export function fatten(geo, name, fat) {
  if (name !== 'chest' && name !== 'pelvis') return geo; const p = geo.attributes.position, up = name === 'chest'; for (let i = 0; i < p.count; i++) { const y = p.getY(i), b = up ? Math.exp(-(((y + .17) / .14) ** 2)) : Math.exp(-(((y - .1) / .13) ** 2)), z = p.getZ(i), f = fat > 0 ? fat : fat * .35; p.setX(i, p.getX(i) * (1 + f * .16 * b)); p.setZ(i, z * (1 + f * (z < 0 ? .62 : .12) * b)); } return geo;
}
// How far each ball joint really turns, in radians: bend forward/back (x), sideways (z, positive is outward), twist.
// The last number is how much flesh and tendon drag on it.
const LIMIT = { chest: [-.95, .4, -.45, .45, .5, 2.2], head: [-.75, .7, -.6, .6, 1.15, 2], uarm: [-.8, 2.7, -.45, 2.3, 1.2, 1], hand: [-1, 1, -.35, .35, .3, 1], thigh: [-.35, 2, -.4, .8, .55, 1.3], foot: [-.8, .35, -.3, .3, .25, 1.2] };
export const ZONE = p => p === 'head' ? 'head' : p === 'chest' ? 'chest' : p === 'pelvis' ? 'gut' : (/arm|hand/.test(p) ? 'arm' : 'leg') + p.slice(-1);
export const ZONE_HP = { head: 35, chest: 100, gut: 80, armR: 45, armL: 45, legR: 62, legL: 62 };
export const ZONE_NAME = { head: 'head', chest: 'chest', gut: 'abdomen', armR: 'right arm', armL: 'left arm', legR: 'right leg', legL: 'left leg' };
const LEGPART = /shin|foot|thigh/, LEGS = ['thighR', 'thighL', 'shinR', 'shinL', 'footR', 'footL'], FLIP = new THREE.Quaternion(0, 1, 0, 0); // half a turn: mirrors sideways angles for the left
// Tempo of the whole game. Bodies are loaded with kit, so nothing happens in a hurry.
export const PACE = { walk: 2.05, run: 4.4, creep: 1.05, accel: 5.8, grip: 12.5, aim: 6.2, reload: 1.28, rise: 1.5 };

const qx = a => new THREE.Quaternion().setFromAxisAngle(X, a);
const qBasis = (x, y) => new THREE.Quaternion().setFromRotationMatrix(new THREE.Matrix4().makeBasis(x, y, V().crossVectors(x, y)));
// Hand orientations in the held item's frame
const GRIP_Q = qx(1.3);
const SUPPORT_Q = { L: qBasis(V(0, 1, 0), V(-.5, 0, .866)), R: qBasis(V(0, -1, 0), V(.5, 0, .866)) };
const PALMUP_Q = { R: qBasis(V(0, -1, 0), V(0, 0, 1)), L: qBasis(V(0, 1, 0), V(0, 0, 1)) };

const RAD = { thigh: .078, shin: .056, foot: .04, uarm: .06, farm: .044, hand: .03, head: .056 }; // how thick each is where it comes off
const _r = { origin: { x: 0, y: 0, z: 0 }, dir: { x: 0, y: 0, z: 1 } }, _q = Q(), _q2 = Q(), _q3 = Q(), _v = V(), _v2 = V(), _v3 = V(), _ax = V(), _e = new THREE.Euler(0, 0, 0, 'YXZ');
const euler = (out, x, y, z) => out.setFromEuler(_e.set(x, y, z));
const side = h => (h === 'R' ? 1 : -1);
const other = h => (h === 'R' ? 'L' : 'R');

const fx1 = (c, T) => c.game.fx.drop(c.at(T.part, T.p.x, T.p.y, T.p.z), V(), 1);
const notLimp = c => c.state === 'up' || !c.limpOn;

export const rounds = d => (d.rocket ? 'rockets' : d.nade === 'flare' ? 'flares' : d.taser ? 'dart cartridges' : d.launch ? 'grenades' : d.round === 'shell' ? 'shells' : 'cartridges');
// How the gun is held while a hand works on it: right, up, back, then muzzle up, turned in, rolled over
const REST0 = [0, 0, 0, 0, 0, 0], POSE = { mag: [-.02, .065, .03, .36, .1, -.42], seat: [-.03, .09, .035, .46, .08, -.3], lid: [-.035, .07, .02, -.1, .12, -.34], rackR: [-.03, .06, .02, .12, .2, .42], rackL: [-.02, .05, .02, .14, -.06, -.36], slide: [-.05, .07, .05, .16, .3, .2], pump: [-.02, .035, .01, .08, .05, -.08], port: [-.03, .1, .03, .3, .12, -.72], top: [-.05, .05, .02, -.02, .12, .2], open: [-.03, .06, .03, -.3, .1, -.12], shut: [-.02, .05, .03, .12, .06, 0] };
const PALM = V(0, -.09, 0), PALM2 = V(0, -.1, .02), DOWN = V(0, -1, 0), _w1 = V();
export class Character {
  constructor(game, { idx, team, pos, yaw = 0, name = 'someone', remote = false, seed, cm, build, vest, helm, uni = 0, job = '' }) {
    Object.assign(this, { game, idx, team, name, yaw, remote, pitch: 0, bodyYaw: yaw, alive: true, state: 'up', rise: 1, balance: 1, ko: 0, stagger: 0, wounds: [], severed: new Set(), tone: 0, fade: .4, limpOn: false, downT: 0, aid: null });
    this.bit = freeBit(game.chars, this); this.body = new Health(this); this.med = Object.fromEntries(MED_KEYS.map(k => [k, MED[k].n]));
    this.hp = { ...ZONE_HP };
    const L = this.look = outfit(team, seed, game.war, uni, job); this.uni = uni; this.job = job; if (cm) L.cm = cm; if (build !== undefined) L.build = build; Object.assign(this, shape(L.cm, L.build)); this.bulk = clamp(this.kg / 84, .6, 1.7); this.len = this.k / SC;
    this.thighL = .42 * this.k; this.shinL = .41 * this.k; this.uarmL = .29 * this.k; this.farmL = .26 * this.k;
    const wearing = (list, lv) => ({ lv, hp: list[lv].hits }); this.vest = wearing(VESTS, vest ?? L.vest); this.helm = wearing(HELMS, helm ?? L.helm); this.gear = {}; this.fearOf = 0; this.supp = 0; this.jolt = 0; this.joltS = 1; this.hunch = 0; this.steady = 0; this.wind = 1;
    this.ctl = { mx: 0, mz: 0, sprint: false, crouch: false, lean: 0, ads: false };
    this.hands = { R: this.mkHand(), L: this.mkHand() };
    this.slots = {}; this.spare = {}; this.loose = {}; this.acts = []; this.auto = false;
    this.leanV = 0; this.crouchV = 0; this.bend = 0; this.adsV = 0; this.sprintV = 0; this.kickT = 0; this.air = 0; this.grounded = true; this.groundY = pos.y;
    this.noise = rand(100); this.t = 0; this.drip = 0; this.beat = 0; this.dmgBy = null; this.accum = {};
    this.surrender = false; this.cuffed = false; this.climb = 0; this.bloodySoles = 0;
    this.vel = V(); this.eye = V(); this.aimQ = Q(); this.fwd = V(0, 0, -1); this.flat = V(0, 0, -1);
    this.build(pos, yaw);
  }
  mkHand() { return { item: null, down: false, downT: 0, edge: false, reaching: false, grab: null, act: null, goal: null, wind: 0, tgt: V(), tgtQ: Q(), curl: .3, ext: .62, noGrab: 0, jab: 0 }; }

  build(pos, yaw) {
    const { phys, scene } = this.game, geos = buildSegments(this.look), yq = Q().setFromAxisAngle(Y, yaw);
    this.parts = {}; this.list = []; this.root = new THREE.Group(); scene.add(this.root);
    const K = this.k, wide = 1 + this.fat * .06;
    for (let [name, parent, c, sh, mass, jp, jt, lim] of DEF) {
      const g = girth(name, this.fat), at = v => [v[0] * K * wide, v[1] * K, v[2] * K]; mass *= this.len ** 2 * (/head|hand|foot/.test(name) ? 1 : 1 + this.fat * .44);
      c = at(c); jp = jp && at(jp); const wp = V(...c).applyQuaternion(yq).add(pos);
      sh = sh[0] === 'box' ? ['box', sh[1] * K * g, sh[2] * K, sh[3] * K * g] : ['cap', sh[1] * K, sh[2] * K * g]; const body = phys.world.createRigidBody((this.remote ? RAPIER.RigidBodyDesc.kinematicPositionBased() : RAPIER.RigidBodyDesc.dynamic()).setTranslation(wp.x, wp.y, wp.z).setRotation(yq).setAngularDamping(.6).setLinearDamping(.02).setCanSleep(true).setCcdEnabled(name === 'pelvis' || name === 'head'));
      const cd = sh[0] === 'box' ? RAPIER.ColliderDesc.cuboid(sh[1], sh[2], sh[3]) : RAPIER.ColliderDesc.capsule(sh[1], sh[2]);
      const p = { name, body, mass, zone: ZONE(name), p: V(), q: Q(), v: V(), w: V(), vs: V(), weak: 0, attached: true, rest: V(...c), kids: [], lim, jt, maxDw: mass < 3 ? 9 : 6, hold: Q(), I: mass * (sh[0] === 'box' ? (sh[2] ** 2 + Math.max(sh[1], sh[3]) ** 2) / 3 : (sh[1] + sh[2]) ** 2 / 3) };
      if (jt === 'ball') p.range = LIMIT[name.replace(/[RL]$/, '')];
      p.col = phys.tag(phys.world.createCollider(cd.setMass(mass).setFriction(.7).setRestitution(.05), body), { kind: 'limb', surf: 'flesh', char: this, part: name, body });
      // Between the jaw and the collar there is a neck. Nothing bumps into it, but a round finds it
      if (name === 'head') p.neck = phys.tag(phys.world.createCollider(RAPIER.ColliderDesc.capsule(.022 * K, .05 * K).setTranslation(0, -.15 * K, .012 * K).setDensity(0).setSensor(true).setActiveCollisionTypes(0), body), phys.meta.get(p.col.handle));
      if (parent) {
        const pp = this.parts[parent]; p.parent = pp; pp.kids.push(p);
        const j = V(...jp); p.a1 = j.clone().sub(pp.rest); p.a2 = j.clone().sub(p.rest);
        if (!this.remote) { const jd = jt === 'ball' ? RAPIER.JointData.spherical(p.a1, p.a2) : RAPIER.JointData.revolute(p.a1, p.a2, { x: 1, y: 0, z: 0 });
        p.joint = phys.world.createImpulseJoint(jd, pp.body, body, true);
        if (jt === 'hinge') p.joint.setLimits(lim[0], lim[1]);
        p.joint.setContactsEnabled(false); }
      }
      p.sc = V(K * 1.05 * g, K, K * 1.05 * g); fatten(geos[name], name, this.fat).scale(p.sc.x, p.sc.y, p.sc.z); geos[name].wet = new Uint8Array(geos[name].attributes.position.count); const m = p.mesh = new THREE.SkinnedMesh(geos[name], bodyMat()); m.castShadow = m.receiveShadow = true; m.boundingSphere = new THREE.Sphere(V(), /head|hand|foot/.test(name) ? .3 : .42);
      this.root.add(m); phys.sync(body, m);
      this.parts[name] = p; this.list.push(p);
    }
    { const sk = this.skeleton = new THREE.Skeleton(this.list.map(p => p.mesh), this.list.map(p => new THREE.Matrix4().makeTranslation(-p.rest.x, -p.rest.y, -p.rest.z))); for (const p of this.list) p.mesh.bind(sk, new THREE.Matrix4().makeTranslation(p.rest.x, p.rest.y, p.rest.z)); }
    for (const s of ['R', 'L']) { this.hands[s].fingers = buildFingers(this.look, s); this.hands[s].fingers.scale.setScalar(K); this.parts['hand' + s].mesh.add(this.hands[s].fingers); }
    const head = this.parts.head; if (!this.look.hood) { this.face = new Face(this.look); this.face.mesh.scale.copy(head.sc); head.mesh.add(this.face.mesh); }
    this.bare = head.mesh.geometry.bare;
    this.dress('vest'); this.dress('helm');
    // The hull stops the standing body at walls. It switches off as soon as the person goes down.
    this.hull = phys.world.createCollider(RAPIER.ColliderDesc.capsule(.28, .23 + Math.max(0, this.fat) * .04).setTranslation(0, -.02, 0).setDensity(0).setFriction(0).setRestitution(0).setFrictionCombineRule(RAPIER.CoefficientCombineRule.Min), this.parts.pelvis.body);
    phys.tag(this.hull, { kind: 'hull', char: this }); this.hullH = .28;
    const r = V(1, 0, 0).applyQuaternion(yq);
    this.feet = {};
    for (const s of ['R', 'L']) { const p = V(pos.x, pos.y + .045 * K, pos.z).addScaledVector(r, side(s) * .12); this.feet[s] = { pos: p, prev: p.clone(), from: p.clone(), to: p.clone(), t: 1, dur: .3, yaw, lift: 0, pitch: 0 }; }
    this.setGroups(); this.read();
  }

  setGroups() {
    const up = this.state === 'up' && this.rise > .35, bit = this.bit, base = 0xffff & ~bit & ~HULL;
    for (const p of this.list) {
      if (!p.attached) continue;
      const f = up && LEGPART.test(p.name) && !this.crawling ? base & ~STATIC : this.selfHit ? base | bit : base; // once down, arms and legs rest on the body instead of sinking through it
      p.col.setCollisionGroups(grp(bit, f)); p.neck?.setCollisionGroups(grp(bit, f)); p.col.setFriction(up ? .25 : .85);
    }
    this.hull.setCollisionGroups(up ? grp(HULL, STATIC | PROP | HULL) : 0);
    this.groupsUp = up;
    // On the ground the physics engine itself holds neck, back, hips and ankles inside human range. Standing, the muscles do that.
    if (!this.remote) for (const p of this.list) if (p.joint && p.range && !p.hang && !/arm|hand/.test(p.name)) {
      const R = p.range, m = p.name.endsWith('L') ? -1 : 1, z = m > 0 ? [R[2], R[3]] : [-R[3], -R[2]], w = up ? 3.1 : .08, j = p.joint;
      [[3, R[0], R[1]], [4, -R[4], R[4]], [5, ...z]].forEach(([ax, a, b]) => j.rawSet.jointSetLimits(j.handle, ax, up ? -w : a - w, up ? w : b + w));
    }
  }

  get crawling() { return this.alive && this.legsOut === 2; }
  get blood() { return this.body.blood; } set blood(v) { this.body.blood = v; }
  get pain() { return this.body.felt; }
  get bandaging() { return this.aid ? this.aid.t : 0; }
  get legsOut() { return this.body.para ? 2 : (this.hp.legR <= 0 ? 1 : 0) + (this.hp.legL <= 0 ? 1 : 0); }
  get active() { return this.alive && this.ko <= 0 && !this.cuffed; }
  get conscious() { return this.alive && this.body.awake; }
  // Lying down, but with arms that still do as they are told
  get armsLive() { return this.state === 'down' && this.conscious && this.ko <= 0 && this.body.para < 2 && !this.cuffed; }
  get gun() { return this.hands.R.item?.kind === 'gun' ? this.hands.R.item : this.hands.L.item?.kind === 'gun' ? this.hands.L.item : null; }
  handOk(h) { const p = this.parts['hand' + h]; return this.alive && this.hp['arm' + h] > 0 && p.attached && !p.limp; }
  pos() { return this.parts.pelvis.p; }
  // What the kit weighs, and what that and the body do to speed
  get burden() { return VESTS[this.vest.lv].kg + HELMS[this.helm.lv].kg; }
  // Everything being carried, in kilos: clothes and boots, armour, guns, and cartridges by the weight of their bullets
  get load() {
    if (this.game.time < (this.loadT || 0)) return this.loadV; this.loadT = this.game.time + .6; let k = 3.4 + (this.sogged || 0) * 3.2 + this.burden; for (const i of [this.hands.R.item, this.hands.L.item, ...Object.values(this.slots || {})]) k += i?.def?.weight || 0; const each = t => ((ROUNDS[GUNS[t]?.load]?.g || 30) * (GUNS[t]?.pellets || 1) * 1.9 + 3) / 1000;
    for (const t in this.spare) for (const n of this.spare[t] || []) k += n * each(t) + .12; for (const t in this.loose) k += (this.loose[t] || 0) * each(t); return (this.loadV = k);
  }
  get pace() { return (.8 + .2 * this.len) * (1 - Math.max(0, this.fat) * .13) * clamp(1.03 - .52 * this.load / this.kg, .6, 1); }
  get nimble() { return 1 - Math.max(0, this.fat) * .22 - this.burden * .012; }

  // ---- armour ----
  dress(slot) {
    const old = this.gear[slot]; if (old) { old.removeFromParent(); old.geometry.dispose(); this.gear[slot] = null; } const lv = this[slot].lv; if (slot === 'helm') pressHair(this.parts.head.mesh.geometry, lv > 0, this.k); if (slot === 'helm') this.hat(!lv && !!this.look.hat); if (!lv || this.look.hood && slot === 'helm') return;
    const p = this.parts[slot === 'vest' ? 'chest' : 'head'], g = (slot === 'vest' ? vestKit : helmKit)(this.look, lv).geo(); if (slot === 'vest') fatten(g, 'chest', this.fat); g.scale(p.sc.x, p.sc.y, p.sc.z); camoTag(g, slot === 'helm' ? this.look.camo === 1 ? 0 : this.look.camo : 0, this.look.pot || '#4c4f3a');
    const m = this.gear[slot] = new THREE.Mesh(g, bodyMat()); m.castShadow = m.receiveShadow = true; if (slot === 'helm' && HELMS[lv].face) { const v = visor(); v.scale.copy(p.sc); m.add(v); } p.mesh.add(m); if (slot === 'helm' && this.headOff) this.hideHead(true);
  }
  hat(on) { // caps, berets and hoods, for heads without a helmet
    const p = this.parts.head, old = this.gear.hat; if (old) { old.removeFromParent(); old.geometry.dispose(); this.gear.hat = null; } if (!on) return; this.look.rnd = dice(this.look.seed + 5); const g = hatKit(this.look).geo(); g.scale(p.sc.x, p.sc.y, p.sc.z); camoTag(g, this.look.camo, this.look.top); const m = this.gear.hat = new THREE.Mesh(g, bodyMat()); m.castShadow = m.receiveShadow = true; pressHair(p.mesh.geometry, true, this.k); p.mesh.add(m); if (this.headOff) this.hideHead(true);
  }
  wear(type, hp) { // put it on, and drop whatever was there before
    const slot = type[0] === 'v' ? 'vest' : 'helm', was = this[slot]; if (was.lv) this.shed(slot); this[slot] = { lv: +type[4], hp }; this.dress(slot); this.game.audio.at('cloth', this.eye, .8); this.say(`${(slot === 'vest' ? VESTS : HELMS)[this[slot].lv].name}: ${this.hitsLeft(slot)}`);
  }
  shed(slot, vel) { const w = this[slot], p = this.parts[slot === 'vest' ? 'chest' : 'head'], it = new Item(this.game, 'armor', slot + w.lv, slot === 'vest' ? this.at('pelvis', 0, 0, -.45) : this.at('head', 0, .06, 0), p.q, this.look); it.hp = w.hp; it.lastHolder = this; it.shy = this.game.time + 1; it.release(vel || V().copy(this.vel), V(rand(-7, 7), rand(-7, 7), rand(-7, 7))); this[slot] = { lv: 0, hp: 0 }; this.dress(slot); it.marks = w.marks; }
  hitsLeft(slot) { const n = Math.ceil(this[slot].hp); return n ? `${n} more ${n > 1 ? 'hits' : 'hit'}` : 'used up'; }
  // Is there armour where this struck, and does it hold? Plates only cover the front and back; helmets leave the face open
  guard(part, l, ld, R, v, pen, spend) {
    const p = this.parts[part], x = l.x / p.sc.x, y = l.y / p.sc.y, z = l.z / p.sc.z, slot = part === 'head' ? 'helm' : 'vest', w = this[slot], a = (slot === 'vest' ? VESTS : HELMS)[w.lv]; if (!a.cls || w.hp <= 0) return null;
    let cls = a.cls, side = false, glass = false; if (part === 'pelvis') { if (!a.full || y < -.06) return null; } else if (part === 'chest') { side = a.plate && (Math.abs(x) > .125 || y < -.17); if (side && !a.full) cls = 1.2; } else if (part === 'head') { if (!(y > .03 || z > .01 && y > -.045)) { if (!(a.face && z < 0 && y > -.09)) return null; glass = true; } } else return null;
    // Square on or at a slant, how worn it is, and whether a round has already cracked it just here
    const n = _v.set(x, part === 'head' ? y : 0, z); if (part !== 'head') { if (side) n.set(Math.sign(x), 0, 0); else n.set(x * 1.6, 0, Math.sign(z) * .3); } const cos = clamp(Math.abs(n.normalize().dot(ld)), .2, 1), worn = w.hp / a.hits; let here = 1; for (const m of w.marks || []) here *= 1 - .24 * Math.exp(-(((m[0] - x) ** 2 + (m[1] - y) ** 2 + (m[2] - z) ** 2) / .0022));
    const mm = glass ? 2.4 : !a.mm ? 0 : part === 'pelvis' ? 6 : side ? a.full ? 9 : 0 : a.mm, L = []; if (mm) L.push({ mm: mm * here * (.75 + .25 * worn) }); if (a.cloth && !glass) L.push({ cloth: a.cloth * (side && !a.full ? .75 : 1) * (.7 + .3 * worn) * (.5 + .5 * here) });
    const g = R ? layers(R, v, L, cos) : { stop: pen < cls, v: 0, spent: 60, need: 0 }; Object.assign(g, { slot, a, cls, side, glass, mm, x, y, z, deg: Math.round(Math.acos(cos) * 57.3), v0: v });
    if (spend) w.hp = Math.max(0, w.hp - (R ? clamp(g.spent / a.bar * (side && !a.full ? .35 : 1), .1, 1.6) + (g.stop ? 0 : .25) : g.stop ? .3 : .7)); return g;
  }

  read() {
    for (const p of this.list) { p.p.copy(p.body.translation()); p.q.copy(p.body.rotation()); p.v.copy(p.body.linvel()); p.w.copy(p.body.angvel()); }
    this.updateEye();
  }
  updateEye() {
    const h = this.parts.head;
    this.eye.set(0, .008 * this.k, -.075 * this.k).applyQuaternion(h.q).add(h.p);
    euler(this.aimQ, this.pitch, this.yaw, 0);
    this.fwd.set(0, 0, -1).applyQuaternion(this.aimQ); this.flat.set(-Math.sin(this.yaw), 0, -Math.cos(this.yaw));
  }
  pt(part, x, y, z, out) { return this.at(part, x * this.k, y * this.k, z * this.k, out); }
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

  // Everybody handled, hit or thrown about has to be a real body first
  real() { if (this.far) { wake(this); this.vmax = undefined; } this.nearT = this.game.time + 2.5; }

  // ---- per physics step ----
  step(dt) {
    if (this.remote) return puppetStep(this, dt); if (this.far) return farStep(this, dt); if (this.ride) return this.game.motor.sit(this, dt);
    const c = this.ctl, P = this.parts, pel = P.pelvis;
    this.t += dt; this.read(); this.reflexes(dt);
    this.vitals(dt); this.nature(dt);

    // A hard knock shows up as a velocity the pose did not ask for.
    if (this.state === 'up' && this.t > .5 && this.rise >= 1) for (const n of ['head', 'chest', 'pelvis']) {
      const d = _v.subVectors(P[n].v, P[n].vs).length();
      if (d > 2.6) { this.stagger = Math.min(1, this.stagger + d * .07); this.balance -= (d - 2.6) * (n === 'head' ? .07 : .05) / this.bulk; if (d > 5.5) { this.hurt(P[n].zone, (d - 5) * 4, null); this.game.audio.at('thud', P[n].p, .5); } }
    }
    this.stagger = Math.max(0, this.stagger - dt * 1.3);
    this.balance = Math.min(1, this.balance + dt * .55);
    for (const p of this.list) p.weak = p.limp ? 1 : Math.max(0, p.weak - dt * 1.7);
    this.climb = Math.max(0, this.climb - dt * 6);

    if (this.state === 'up' && (this.balance < .2 || !this.alive)) this.fall();
    if (this.state === 'down') {
      this.ko = Math.max(0, this.ko - dt); this.downT += dt; this.vel.copy(pel.v); const self = this.downT > .3; if (self !== this.selfHit) { this.selfHit = self; this.setGroups(); }
      if (this.conscious && this.ko <= 0 && !this.limpOn && this.body.para < 2) { this.state = 'up'; this.selfHit = false; this.rise = 0; this.balance = .75; for (const s of 'RL') if (this.hands[s].grab) this.letGo(s); for (const s of ['R', 'L']) { const f = this.feet[s]; f.pos.copy(P['foot' + s].p); f.prev.copy(f.pos); f.t = 1; } this.bodyYaw = this.yaw; }
    }
    if (this.state === 'up') {
      if (!this.conscious) { this.fade = 1.1; this.fall(0); }
      this.rise = Math.min(1, this.rise + dt / PACE.rise);
    }
    const up = this.state === 'up' && this.rise > .35;
    if (up !== this.groupsUp || this.crawling !== this.wasCrawl) { this.wasCrawl = this.crawling; this.setGroups(); }

    if (this.state === 'up') { this.stand(dt, c); this.vmax = undefined; } else { this.settle(dt); this.limp(dt); }
    this.useHands(dt);

    for (const p of this.list) if (this.state === 'up' || p.dirty || this.t < 1) { const wake = this.state === 'up' || this.limpOn && this.conscious; p.body.setLinvel(p.v, wake); p.body.setAngvel(p.w, wake); p.dirty = false; p.vs.copy(p.v); }
  }

  stand(dt, c) {
    const P = this.parts, pel = P.pelvis, chest = P.chest, R = smooth(this.rise), m = R * (1 - this.stagger * .75), crawl = this.crawling;
    const act = this.ko <= 0 && !this.cuffed && !this.surrender;
    const k = 1 - Math.exp(-dt * 9);
    this.crouchV = lerp(this.crouchV, (act ? c.crouch : (this.surrender || this.cuffed) && !this.follow) ? 1 : 0, k * .8);
    this.leanV = lerp(this.leanV, act ? c.lean : 0, k);
    if (this.swim && this.gun && this.gun.def.slot && !this.slots[this.gun.def.slot]) { this.stow(this.gun.def.slot); this.say('Too deep to hold a gun'); }
    this.adsV = lerp(this.adsV, act && c.ads && this.gun ? 1 : 0, 1 - Math.exp(-dt * PACE.aim * (this.gun?.def.aim || 1) / Math.sqrt((this.gun?.def.weight || 3) / 3)));
    let mx = act ? c.mx : 0, mz = act ? c.mz : 0; const ml = Math.hypot(mx, mz); if (ml > 1) { mx /= ml; mz /= ml; }
    const lame = this.legsOut, sprint = act && c.sprint && mz > .3 && !lame && this.crouchV < .4 && !c.ads;
    this.sprintV = lerp(this.sprintV, sprint ? 1 : 0, k * .55);
    if (this.cuffed || this.follow) { mx = c.mx; mz = c.mz; }

    // Bend down when a hand wants something low
    let bend = 0;
    for (const s of ['R', 'L']) { const h = this.hands[s]; if (h.goal && h.reaching) bend = Math.max(bend, clamp((this.groundY + 1.06 - h.goal.y) / .78, 0, 1)); }
    this.bend = lerp(this.bend, bend, k * .7);

    // Ground probe
    const g = this.game.phys.cast(pel.p, { x: 0, y: -1, z: 0 }, 1.6, STATIC | PROP);
    this.air = Math.max(0, this.air - dt);
    const hT = this.hipHeight(ml, lame, crawl, R);
    let dist = g ? g.t : 9; const top = this.game.map.surface?.(pel.p.x, pel.p.z) ?? -99; this.swim = false; if (top > -99) { const f = top - 1.3 * this.k; if (pel.p.y - f < dist && pel.p.y < top + 1) { dist = pel.p.y - f; this.swim = true; } }
    const was = this.grounded; this.grounded = dist < hT + .24 && this.air <= 0;
    if (this.grounded) this.groundY = pel.p.y - dist;
    if (this.grounded && !was && this.t > .4) { const vy = -pel.v.y; /* legs can swallow so many joules, bones and spine get the rest */ const E = .5 * (this.kg + this.load) * vy * vy, bear = 1750 * this.bulk; if (E > bear) { const d = (E - bear) / 46 / this.bulk; this.hurt('legR', d * rand(.8, 1.2)); this.hurt('legL', d * rand(.8, 1.2)); this.balance -= .9; if (vy > 11) { this.body.thump(E / 45, rand(-1, 1)); this.body.inner += (vy - 10) * .22; if (Math.random() < (vy - 10) * .09) this.body.cord(1); } } else if (vy > 3) { this.stagger = Math.min(1, this.stagger + vy * .06); this.game.audio.at('step', pel.p, .7); } }

    // Horizontal drive. Bodies are heavy, so starting and stopping takes a moment.
    const speed = this.topSpeed(mz, lame, crawl);
    const sy = Math.sin(this.yaw), cy = Math.cos(this.yaw);
    let vx = (mx * cy - mz * sy) * speed, vz = (-mx * sy - mz * cy) * speed;
    if (ml < .1) for (const s of ['R', 'L']) { const h = this.hands[s]; if (!h.reaching || !h.goal) continue; const dx = h.goal.x - pel.p.x, dz = h.goal.z - pel.p.z, d = Math.hypot(dx, dz); if (d > .55) { vx = dx / d * 1.5; vz = dz / d * 1.5; } } // step in to reach
    const lim = this.grounded ? PACE.grip * m * this.nimble : 2; let ax = (vx - pel.v.x) * PACE.accel, az = (vz - pel.v.z) * PACE.accel; const al = Math.hypot(ax, az); if (al > lim) { ax *= lim / al; az *= lim / al; }
    let ay = 0;
    if (this.grounded) { const e = hT - dist; ay = clamp(9.81 + e * 130 * lerp(.35, 1, R) - pel.v.y * 20, 0, 42); }
    for (const p of this.list) if (p.attached && !p.limp) { p.v.x += ax * dt; p.v.z += az * dt; p.v.y += ay * dt; }
    this.vel.copy(pel.v);
    const spd = Math.hypot(pel.v.x, pel.v.z);

    // Hips lag behind the shoulders, which lag behind the eyes
    const moving = ml > .1, dy = angDiff(this.yaw, this.bodyYaw);
    const want = moving || Math.abs(dy) > .75 ? (Math.abs(dy) > .75 && !moving ? dy - Math.sign(dy) * .5 : dy) : 0;
    this.bodyYaw += want * (1 - Math.exp(-dt * (moving ? 9 : 7)));
    const tz = clamp(-(ax * cy - az * sy) * .011, -.2, .2), tx = clamp((ax * sy + az * cy) * .013, -.22, .22);
    const T = this.posture(spd, tx, tz, R, crawl, lame, act);
    this.drive(pel, T.pelvis, 14, .4 * m); this.drive(chest, T.chest, 15, .4 * m); this.drive(P.head, T.head, 18, .5 * m);
    // Leaning also shifts the ribs sideways
    if (Math.abs(this.leanV) > .02) { const l = this.leanV * 5 * dt; chest.v.x += cy * l; chest.v.z -= sy * l; }

    if (!crawl) this.legs(dt, m, spd, hT); else { P.pelvis.dirty = true; for (const n of LEGS) { this.flesh(P[n]); P[n].dirty = true; } }
    this.hullFit(dist);
  }

  // How high the hips are carried
  hipHeight(ml, lame, crawl, R) {
    let hT = .95 - .36 * this.crouchV - .43 * this.bend * (1 - this.crouchV * .6) - .02 * this.sprintV - this.stagger * .12;
    if (lame === 1) hT -= .06 + .05 * Math.max(0, Math.sin(this.t * 7)) * Math.min(1, ml);
    if (crawl) hT = .26;
    if (this.surrender || this.cuffed) hT = Math.min(hT, this.follow ? .9 : .56);
    if (lame !== 1 && (this.body.splint.legR || this.body.splint.legL) && ml > .1) hT -= .03 + .03 * Math.max(0, Math.sin(this.t * 7));
    hT -= .13 * this.jolt * (1 - this.crouchV * .6) + this.hunch * (this.brace?.low ? .2 : .07) + Math.min(.05, this.supp * .04); return lerp(Math.min(hT, .32), hT, R) * this.k;
  }
  topSpeed(mz, lame, crawl) {
    let speed = lerp(lerp(PACE.walk, PACE.run, this.sprintV), PACE.creep, Math.max(this.crouchV, this.adsV * .8)) * (this.gun?.def.slow || (this.gun?.def.weight > 3 ? .95 : 1));
    if (mz < 0) speed *= .75; if (lame) speed = crawl ? .55 : 1.15; speed *= (1 - this.hunch * .35) * (1 - this.jolt * .3) * this.pace * clamp(this.body.consc * 1.5, .45, 1) * (this.body.splint.legR || this.body.splint.legL ? .7 : 1) * (1 - Math.min(.3, this.pain * .3));
    if (this.sprintV > .1) speed *= lerp(1, .66 + .34 * clamp((this.puff ?? 1) * 4, 0, 1), this.sprintV); if (this.bandaging > 0) speed *= .4; this.wet = Math.max(0, this.game.map.deep?.(this.parts.pelvis.p.x, this.groundY, this.parts.pelvis.p.z) || 0); if (this.wet > .1) speed *= 1 - Math.min(.62, this.wet * .7);
    return speed;
  }
  // Which way hips, chest and head ought to face just now
  posture(spd, tx, tz, R, crawl, lame, act) {
    const n = this.noise + this.t, wob = (.012 + this.stagger * .22 + (1 - this.body.consc) * .1 + (1 - R) * .1);
    const wx = (Math.sin(n * 2.1) + Math.sin(n * 3.7)) * wob, wz = (Math.sin(n * 1.7 + 2) + Math.sin(n * 4.3)) * wob;
    const breath = Math.sin(n * (1.8 + this.sprintV * 3 + (100 - Math.min(100, this.body.o2)) * .04)) * (.012 + Math.min(.02, this.pain * .015) + (1 - (this.puff ?? 1)) * .024);
    const limpRoll = lame === 1 ? (this.hp.legR <= 0 ? -.1 : .1) : 0;
    euler(_q3, tx - .06 - this.bend * .5 - this.crouchV * .12 + wx * .6 - (crawl ? 1.25 : 0), this.bodyYaw, tz + wz * .6 + limpRoll);
    const T = this.T ||= { pelvis: Q(), chest: Q(), head: Q() };
    T.pelvis.copy(_q3);
    const gun = this.gun, blade = gun && gun.def.two && this.freeSupport(gun) ? .52 * side(gun.hand) * (1 - this.sprintV * .6) : 0;
    const swing = Math.sin(this.phase || 0) * .1 * Math.min(1, spd / 3);
    euler(T.chest, clamp(this.pitch, -.9, .7) * .42 - .05 - this.sprintV * .3 - this.bend * 1.2 + wx + breath + tx + this.climb * .05 - (crawl ? .9 : 0), this.yaw - blade + swing * (gun ? .3 : 1), -this.leanV * .42 + wz + tz);
    euler(T.head, clamp(this.pitch * .85, -1.1, 1.1), this.yaw, -this.leanV * .2 + wz * .5);
    // A round goes past or lands: shoulders up, chin down, away from it. A wound folds the body around itself
    if (this.jolt > .01 || this.hunch > .01) { const j = this.jolt, u = this.hunch, B = this.brace, sd = B?.side || 0, gut = B && !B.low ? 1 : .6; T.chest.multiply(euler(_q2, -.34 * j - .3 * u * gut, this.joltS * .3 * j, this.joltS * .2 * j - sd * .16 * u)); T.head.multiply(euler(_q2, -.42 * j - .22 * u, this.joltS * .45 * j, 0)); T.pelvis.multiply(euler(_q2, -.1 * j - .16 * u * gut, 0, -sd * .06 * u)); }
    if (!act && (this.surrender || this.cuffed)) euler(T.head, -.45, this.yaw, 0);
    return T;
  }

  hullFit(h) {
    const top = (this.crouchV > .5 ? .32 : .45) * this.len, bot = -(clamp(h, .44, 1.14) - .38), hh = Math.max(.02, (top - bot) / 2 - .23);
    if (Math.abs(hh - this.hullH) > .025) { this.hullH = hh; this.hull.setHalfHeight(hh); this.hull.setTranslationWrtParent({ x: 0, y: (top + bot) / 2, z: 0 }); }
  }

  legs(dt, m, spd, hT) {
    const P = this.parts, pel = P.pelvis, by = this.bodyYaw, rx = Math.cos(by), rz = -Math.sin(by);
    const dur = lerp(.36, .2, clamp(spd / 5, 0, 1));
    this.kickT = Math.max(0, this.kickT - dt);
    for (const s of ['R', 'L']) {
      const f = this.feet[s], o = this.feet[other(s)], sg = side(s), dead = this.hp['leg' + s] <= 0;
      const wide = .124 + this.crouchV * .05 + this.stagger * .08;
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
        f.to.set(tx, f.gy + .045 * this.k, tz); f.pos.lerpVectors(f.from, f.to, e); f.pos.y += Math.sin(f.t * Math.PI) * f.lift;
        f.yaw = f.fromYaw + angDiff(by, f.fromYaw) * e; f.pitch = lerp(-.55, .3, f.t) * Math.min(1, spd / 2) * Math.sin(f.t * Math.PI);
        if (s === 'R') this.phase = f.t * Math.PI; else this.phase = Math.PI + f.t * Math.PI;
        if (f.t >= 1) { this.game.stepSound(this, f.pos, spd); if (dead) this.stagger = Math.min(1, this.stagger + .12); }
      } else if (!this.grounded) { f.pos.set(hx + pel.v.x * .05, pel.p.y - .78 * this.k, hz + pel.v.z * .05); f.pitch = -.5; }
      let kick = 0;
      if (s === 'R' && this.kickT > 0) {
        const kt = 1 - this.kickT / .5; kick = Math.sin(clamp(kt * 1.15, 0, 1) * Math.PI);
        _v3.copy(pel.p).addScaledVector(this.flat, .15 + .78 * kick); _v3.y += -.58 + .5 * kick + clamp(this.pitch, -.7, .4) * .5 * kick;
        f.pos.lerpVectors(f.pos, _v3, Math.min(1, kick * 2)); f.pitch = .9 * kick; f.t = 1; f.yaw = this.yaw;
        if (kt > .38 && !this.kicked) { this.kicked = true; this.landKick(); }
      }
      // Ankle target from the foot target, then thigh and shin by IK
      const foot = P['foot' + s], thigh = P['thigh' + s], shin = P['shin' + s];
      if (!thigh.attached) continue;
      const str = m * (dead ? .35 : 1);
      euler(_q2, f.pitch, f.yaw, 0);
      const ankle = _v2.set(0, .045 * this.k, .03 * this.k).applyQuaternion(_q2).add(f.pos);
      const hip = V().copy(thigh.a1).applyQuaternion(pel.q).add(pel.p);
      const pole = V(-Math.sin(f.yaw) + rx * sg * .12, .15, -Math.cos(f.yaw) + rz * sg * .12);
      const qa = this.qa ||= Q(), qb = this.qb ||= Q();
      ik2(hip, ankle, this.thighL, this.shinL, pole, -1, qa, qb);
      this.drive(thigh, qa, 26, .55 * str); this.drive(shin, qb, 26, .55 * str); this.drive(foot, _q2, 22, .5 * str);
      const vr = V().subVectors(f.pos, f.prev).divideScalar(dt); if (vr.length() > 16) vr.setLength(16);
      if (hip.distanceTo(ankle) < this.thighL + this.shinL + .1) this.pull(foot, f.pos, vr, 28, .55 * str, 3);
    }
  }

  // Nobody is holding this body up. Joints turn only as far as real ones, tendons drag on them, and muscles let go over a moment, so people fold instead of dropping like a cut string.
  limp(dt) {
    const P = this.parts, awake = this.conscious, busy = this.limpOn && awake, top = this.game.map.surface?.(P.pelvis.p.x, P.pelvis.p.z) ?? -99; if (top > -99) { // afloat, and heavy going
      if (P.pelvis.v.y < -2 && P.pelvis.p.y < top + .2 && P.pelvis.p.y > top - .3 && this.game.time > (this.dunkT || 0)) { this.dunkT = this.game.time + 1; this.game.audio.at('splash', P.pelvis.p, 1.2); this.game.fx.splash(V(P.pelvis.p.x, top, P.pelvis.p.z), 2.4); } for (const p of this.list) { const d = top - p.p.y; if (d <= -.05) continue; const e = Math.exp(-dt * 2.2), s = clamp(d * 5 + .25, 0, 1); p.v.multiplyScalar(e); p.w.multiplyScalar(e); p.v.y += (p.name === 'chest' ? 12.4 : p.name === 'head' ? 10.6 : 9.6) * s * dt; p.dirty = true; } if (this.alive && !awake && P.head.p.y < top - .12) { this.body.o2 = Math.max(0, this.body.o2 - dt * 5); if (this.body.o2 < 40) this.body.why ||= 'water'; } }
    this.tone = Math.max(0, this.tone - dt / this.fade);
    for (const p of this.list) if (busy || !p.body.isSleeping()) {
      p.dirty = true; if (!p.parent || !p.attached) continue;
      if (this.tone > .01) this.drive(p, _q2.copy(p.parent.q).multiply(p.hold), 11, .2 * this.tone * this.tone);
      this.flesh(p, awake ? 1.7 : 1);
    }
    if (this.stiff > 0) { const k = Math.min(1, this.stiff); for (const s of 'RL') if (this.handOk(s)) { this.drive(P['uarm' + s], _q2.copy(P.chest.q).multiply(qx(1.25 + side(s) * .2)), 9, .16 * k); this.drive(P['farm' + s], _q2.copy(P.chest.q).multiply(qx(s === 'R' ? 1.5 : 2.3)), 9, .14 * k); } }
    if (!awake) { if (this.deadT !== undefined && this.t - this.deadT < 3.5 && Math.random() < .012) { const p = P[LEGS[(Math.random() * 6) | 0]]; p.w.x += rand(-2, 2); } return; } // a leg may still jerk
    const g = this.game.phys.cast(P.chest.p, { x: 0, y: -1, z: 0 }, 1.8, STATIC | PROP), h = g ? g.t : 2;
    if (!this.limpOn && P.chest.v.y < -1.2 && h > .4) { // throw the arms out to meet the ground
      const d = _v2.copy(P.chest.v).normalize(); d.y -= .5; d.normalize(); const q = _q3.setFromUnitVectors(_v3.set(0, -1, 0), d).clone();
      for (const s of 'RL') if (this.handOk(s) && !this.hands[s].item) { this.drive(P['uarm' + s], q, 12, .14); this.drive(P['farm' + s], q, 12, .1); }
    } else if (!this.limpOn && this.ko > .3) for (const s of 'RL') { this.drive(P['thigh' + s], _q2.copy(P.pelvis.q).multiply(qx(.9)), 6, .03); if (!this.hands[s].item) this.drive(P['uarm' + s], _q2.copy(P.chest.q).multiply(qx(1.2)), 6, .04); } // winded: curl up
    if (!busy) return;
    this.drive(P.head, _q2.copy(P.chest.q).slerp(this.aimQ, .55), 9, .16); // look where the eyes want to go
    const c = this.ctl, ml = Math.hypot(c.mx, c.mz); if (ml > .1 && h < .6 && !this.legsOut) { // wriggle along the ground
      const sy = Math.sin(this.yaw), cy = Math.cos(this.yaw), dx = (c.mx * cy - c.mz * sy) / ml, dz = (-c.mx * sy - c.mz * cy) / ml, k = .7 + .3 * Math.sin(this.t * 6), v = P.chest.v.x * dx + P.chest.v.z * dz;
      if (v < .85) for (const n of ['chest', 'pelvis', 'thighR', 'thighL']) { P[n].v.x += dx * 19 * k * dt; P[n].v.z += dz * 19 * k * dt; }
      for (const s of 'RL') this.drive(P['thigh' + s], _q2.copy(P.pelvis.q).multiply(qx(.5 + .6 * Math.sin(this.t * 6 + side(s) * 1.5))), 8, .08);
    }
  }
  // A body on its way down only ever loses speed unless something shoves it. When limbs that ended up inside each other, a wall or a
  // gun are pushed apart, the engine hands out speed nobody paid for, and the dead would hop or fly off. This takes it back.
  // lift: the shove may carry them upward as well, as a blast or a pair of hands does. A bullet never does
  shove(t = .06, lift) { this.shoveT = this.t + t; if (lift) this.liftT = this.shoveT; }
  settle(dt) {
    const g = 9.81 * dt; let top = 0, M = 0, up = 0; for (const p of this.list) if (p.attached) { top = Math.max(top, p.v.length()); M += p.mass; up += p.v.y * p.mass; } up /= M || 1;
    if (this.vmax !== undefined) {
      const cap = this.shoveT > this.t ? 99 : Math.max(.6, this.vmax + g * 1.3 + .03), rise = this.liftT > this.t ? 99 : Math.max(0, this.vup) + .007; if (top > cap) for (const p of this.list) if (p.attached && p.v.length() > cap) { p.v.setLength(cap); p.dirty = true; }
      if (up > rise) { const d = up - rise; for (const p of this.list) if (p.attached) { p.v.y -= d; p.dirty = true; } up = rise; } top = Math.min(top, cap);
    } this.vmax = top; this.vup = up;
  }
  // Passive joint: drag, plus stops at the angles where a real shoulder, hip or neck stops
  flesh(p, tight = 1) {
    if (!p.attached || !p.parent || p.hang) return; const o = p.parent, ip = o.I / (o.I + p.I), R = p.range, drag = Math.min(.3, .022 * tight * (R ? R[5] : 1));
    _v3.subVectors(p.w, o.w).multiplyScalar(drag); p.w.addScaledVector(_v3, -ip); o.w.addScaledVector(_v3, 1 - ip); o.dirty = p.dirty = true; if (!R) return;
    _q.copy(o.q).invert().multiply(p.q); if (_q.w < 0) _q.set(-_q.x, -_q.y, -_q.z, -_q.w);
    const tw = 2 * Math.atan2(_q.y, _q.w), tl = Math.hypot(_q.y, _q.w) || 1; _q2.set(0, -_q.y / tl, 0, _q.w / tl); _q.multiply(_q2); // swing is what is left after untwisting
    const s = Math.hypot(_q.x, _q.z), a = 2 * Math.atan2(s, _q.w), sx = s > 1e-5 ? a * _q.x / s : 0, sz = s > 1e-5 ? a * _q.z / s : 0, m = p.name.endsWith('L') ? -1 : 1;
    const stop = (ax, e, q) => { if (Math.abs(e) < .001) return; _ax.copy(ax).applyQuaternion(q); const w = _v3.subVectors(p.w, o.w).dot(_ax), want = -clamp(e * 13, -5, 5); let d = (want - w) * .3; if (d * e > 0) return; d = clamp(d, -2.5, 2.5); p.w.addScaledVector(_ax, d * ip); o.w.addScaledVector(_ax, -d * (1 - ip)); };
    stop(X, sx - clamp(sx, R[0], R[1]), o.q); stop(Zc, sz * m - clamp(sz * m, R[2], R[3]), m < 0 ? _q3.copy(o.q).multiply(FLIP) : o.q); stop(Y, tw - clamp(tw, -R[4], R[4]), p.q);
  }

  // ---- hands ----
  freeSupport(gun) { const o = other(gun.hand), h = this.hands[o]; return !h.item && this.brace?.hand !== o && this.cig?.hand !== o && !h.grab && !h.reaching && this.handOk(o); }

  useHands(dt) {
    const up = this.state === 'up', live = up || this.armsLive, m = up ? smooth(this.rise) * (1 - this.stagger * .5) : live ? (this.limpOn ? lerp(0, .62, this.rouse = this.stir(dt)) : .3) * (1 - this.stagger * .5) : this.conscious && this.brace?.hand ? .3 : 0;
    this.updateEye();
    for (const s of ['R', 'L']) {
      const h = this.hands[s]; h.noGrab = Math.max(0, h.noGrab - dt);
      if (h.item && (!this.handOk(s) || !this.alive || !this.conscious)) this.drop(s);
      if (h.grab && (!h.reaching || !live || !this.handOk(s) || h.grab.gone)) this.letGo(s);
      if (h.item) this.holdItem(s, h, dt, m);
    }
    this.runActs(dt, live);
    for (const s of ['R', 'L']) this.arm(s, this.hands[s], dt, m);
  }

  // Lying limp, the arms rest until there is a reason to lift them: looking around, aiming, shooting, reaching
  stir(dt) {
    const turned = Math.abs(this.yaw - (this.lastYaw ?? this.yaw)) + Math.abs(this.pitch - (this.lastPitch ?? this.pitch)), H = this.hands; this.lastYaw = this.yaw; this.lastPitch = this.pitch;
    if (turned > .002 || H.R.down || H.L.down || H.R.reaching || H.L.reaching || this.ctl.ads || this.acts.length || this.aid || this.brace?.hand) this.stirT = 2.2; else this.stirT = Math.max(0, (this.stirT || 0) - dt);
    return lerp(this.rouse || 0, this.stirT > 0 ? 1 : 0, Math.min(1, dt * 5));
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
      if (d.two) { ox = lerp(.12, 0, A); oy = lerp(-.235, -d.sight, A); oz = lerp(-.235, d.lens?.mag ? -.1 - d.lens.z : -.275, A); } else { ox = lerp(.1, 0, A); oy = lerp(-.17, -d.sight, A); oz = lerp(-.4, -.45, A); }
      if (both) ox = .2;
      ox += sp * .02; oy -= sp * .1; oz += sp * .05; rx = -sp * .55; ry = sp * (d.two ? .95 : .2);
      { // whatever the other hand is doing to it, the gun is turned and lifted to suit
        const P = this.work ||= [0, 0, 0, 0, 0, 0], a = this.acts[0], W = a?.pose || REST0, k = Math.min(1, dt * (a ? 9.5 : 7)); for (let i = 0; i < 6; i++) P[i] += (W[i] - P[i]) * k; ox += P[0]; oy += P[1]; oz += P[2]; rx += P[3]; ry += P[4]; rz = P[5]; const J = this.thump || 0; if (J > .002) { oy += J * .03; rx += J * .1; this.thump = J * Math.exp(-dt * 16); }
      }
      const sw = (.0045 + (two ? 0 : d.two ? .02 : .006) + (this.hp['arm' + s] < 25 ? .02 : 0) + (1 - this.body.consc) * .03 + Math.min(.02, this.pain * .014) + this.body.adren * .003 + Math.min(.012, this.supp * .009)) * (this.settled > 0 ? .82 : 1) * (1 - this.steady * .78) * (this.wind < .25 ? 1.7 : 1) * (1 - A * .45) * (this.crouchV > .5 ? .7 : 1) * lerp(d.hold || 1, d.calm || 1, A);
      rx += (Math.sin(n * 1.3) + Math.sin(n * 2.9) * .5) * sw; ry += (Math.cos(n * 1.1) + Math.sin(n * 2.3) * .5) * sw;
      { const j = this.jolt; if (j > .01) { rx -= .3 * j; ry += this.joltS * .22 * j; oy -= .07 * j; } }
      const grip = two ? 1 : d.two ? .42 : .75; kq = (d.weight > 3 ? 15 : d.weight > 2 ? 17 : 21) * lerp(.7, 1, grip); a = .3 * grip + .08;
      rz -= this.leanV * .3; if (it.stabT !== undefined) { const u = it.stabT, w = smooth(u / .24), k = smooth((u - .24) / .2), b = smooth((u - .66) / .34); oz += lerp(lerp(.1 * w, -.36, k), 0, b); oy += lerp(lerp(0, .1, k), 0, b); ox = lerp(ox, lerp(.05, ox, b), k); rx = lerp(lerp(rx, -.02, w), rx, b); kp = 27; kq = 24; a = .6; }
      if (d.melee) { // carried upright, wound back over the shoulder, then brought down hard
        ox = d.two ? .1 : .19; oy = d.two ? -.36 : -.25; oz = -.36; rx = -.4 + sp * .5; ry = 0; rz = d.two ? .55 : .12; const u = it.sw; if (u !== undefined) {
          const w = smooth(u / .4), k = smooth((u - .4) / .26), b = smooth((u - .78) / .22), stab = d.reach < .4; kp = 27; kq = 24; a = .62;
          rx = lerp(lerp(lerp(rx, stab ? .5 : 1.05, w), stab ? -1.5 : -1.8, k), rx, b); oy += lerp(lerp(lerp(0, .22, w), .06, k), 0, b); oz += lerp(lerp(lerp(0, .22, w), -.2, k), 0, b); ox += lerp(lerp(lerp(0, .06, w), -.12, k), 0, b); ry = lerp(lerp(lerp(0, -.3, w), .5, k), 0, b); rz *= 1 - w * .8 * (1 - b);
        }
      }
    } else if (it.kind === 'ball') { ox = .17; oy = -.26 + it.def.r; oz = -.42; } else { ox = .17; oy = -.2; oz = -.38; }
    if (h.wind > 0 && it.kind !== 'gun') { const w = h.wind; ox = lerp(ox, .26, w); oy = lerp(oy, .06, w); oz = lerp(oz, .1, w); }
    tp.set(ox * sg, oy, oz).applyQuaternion(this.aimQ).add(this.eye);
    tq.copy(this.aimQ).multiply(euler(_q2, rx, ry * sg, rz * sg));
    if (h.act && (it.kind === 'mag' || it.kind === 'shell') && this.gun) tq.slerp(_q3.copy(this.gun.body.rotation()), smooth(h.act.t / h.act.dur * 1.6)); // turned to match the gun on the way
    if (h.act) { h.act.target(_v2); tp.copy(_v2).sub(_v3.copy(it.palm).applyQuaternion(tq)); }
    // Keep the grip within reach of the shoulder
    const sj = P['uarm' + s].a1, sight = it.kind === 'gun' && !h.act && this.adsV > .02 && (it.two || !it.def.two) ? this.adsV : 0, reach = (.53 + .035 * sight) * this.len, sh = this.at('chest', sj.x, sj.y, sj.z, _v2); _v3.subVectors(tp, sh); let L = _v3.length();
    if (L > reach && sight) { // too far to reach: bring it straight back along the line of sight, never off to one side
      const u = _v3.dot(this.fwd), D = u * u - L * L + reach * reach, back = clamp(u - Math.sqrt(Math.max(0, D)), 0, .2); tp.addScaledVector(this.fwd, -back * sight); _v3.subVectors(tp, sh); L = _v3.length();
    }
    if (L > reach) tp.addScaledVector(_v3, (reach / L - 1) * (1 - sight * .9));

    if (this.far) return farHold(this, it, tp, tq, h, dt);
    a *= Math.max(m, .05) * (1 - P['farm' + s].weak * .8); let ref = P.chest.v; const lead = sight * m;
    // Aiming, the hands go with the eye instead of after it: they know how fast the head is turning
    if (sight) { const dy = this.yaw - (it.yaw0 ?? this.yaw), dp = this.pitch - (it.pitch0 ?? this.pitch), W = it.aw ||= V(); _v.set(Math.cos(this.yaw) * dp, Math.atan2(Math.sin(dy), Math.cos(dy)), -Math.sin(this.yaw) * dp).divideScalar(dt); if (_v.length() > 9) _v.setLength(9); W.lerp(_v, .25); ref = V().crossVectors(W, _v.subVectors(tp, this.eye)).add(P.head.v).lerp(P.chest.v, 1 - lead); } else it.aw?.set(0, 0, 0);
    it.yaw0 = this.yaw; it.pitch0 = this.pitch;
    const lax = notLimp(this) ? 0 : 1 - (this.rouse || 0), hd = P['hand' + s]; // a resting hand just carries the thing along
    if (lax > .01) { _q2.copy(hd.q).multiply(_q3.copy(GRIP_Q).invert()); tq.slerp(_q2, lax); const c = it.kind === 'gun' ? _v3.set(.032 * sg, -.04, .035) : _v3.set(it.palm.x + .03 * sg, it.palm.y, it.palm.z + .03); tp.lerp(_v.copy(hd.p).sub(c.applyQuaternion(_q2)), lax); a = lerp(a, .5, lax); m = lerp(m, .85, lax); if (lax > .5) ref = hd.v; }
    const q = _q3.copy(b.rotation()), bp = V().copy(b.translation());
    if (bp.distanceTo(sh) > 1.2) { if (it.kind === 'gun' && it.stuck > .5) { this.drop(s); return; } it.stuck = (it.stuck || 0) + dt; } else it.stuck = 0;
    _v.subVectors(tp, bp).multiplyScalar(kp); const vl = _v.length(); if (vl > 9) _v.multiplyScalar(9 / vl);
    _v.add(ref).sub(it.v).multiplyScalar(a); const dl = _v.length(); if (dl > 1.4) _v.multiplyScalar(1.4 / dl);
    it.v.add(_v); it.v.y += 9.81 * dt * Math.min(1, m * 1.2);
    _q.copy(q).invert().premultiply(tq); if (_q.w < 0) _q.set(-_q.x, -_q.y, -_q.z, -_q.w);
    const sn = Math.sqrt(Math.max(0, 1 - _q.w * _q.w)), an = 2 * Math.acos(Math.min(1, _q.w));
    if (sn > 1e-4) _ax.set(_q.x, _q.y, _q.z).multiplyScalar(an * kq / sn); else _ax.set(0, 0, 0);
    if (sight) _ax.addScaledVector(it.aw, lead); _ax.sub(it.w).multiplyScalar(a); const wl = _ax.length(); if (wl > 5) _ax.multiplyScalar(5 / wl); it.w.add(_ax);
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
      if (this.cuffed) { this.pt('pelvis', .045 * sg, .12, this.team === 2 ? -.24 : .2, T); euler(TQ, this.team === 2 ? .7 : 0, this.bodyYaw, .5 * -sg); }
      else { this.pt('chest', .24 * sg, .42, -.06, T); euler(TQ, Math.PI, this.yaw, 0); curl = .05; }
    } else if (h.jab > 0) {
      T.set(.02 * sg, -.08, -.8).applyQuaternion(this.aimQ).add(this.eye); TQ.copy(this.aimQ).multiply(euler(_q2, 1.45, 0, 0)); curl = 1; fast = .8; this.jab(s, h, dt);
    } else if (h.reaching) {
      if (h.goal && !h.grab) T.copy(h.goal); else T.set(.1 * sg, -.06, -h.ext).applyQuaternion(this.aimQ).add(this.eye);
      TQ.copy(this.aimQ).multiply(euler(_q2, 1.35, 0, 0)); curl = h.grab ? .7 : .08; fast = .6;
      if (h.grab) this.haul(s, h, T, dt); else this.tryGrab(s, h);
    } else if (this.aid) { this.bandageSpot(T); T.x += Math.sin(this.t * 14 + sg) * .05; T.y += Math.cos(this.t * 14 + sg) * .05; TQ.copy(this.aimQ).multiply(GRIP_Q); curl = .6; }
    else if (this.cig?.hand === s && !h.down) { this.cig.m.getWorldPosition(T); _v.set(.055 * sg, -.045, -.05).applyQuaternion(P.head.mesh.quaternion); T.add(_v); vRef = P.head.v; TQ.copy(P.head.mesh.quaternion).multiply(euler(_q2, 2.35, 0, -.5 * sg)); curl = .55; fast = .55; }
    else if (this.brace?.hand === s) { // pressed over the wound
      const w = this.holdSpot(T); T.addScaledVector(_v.copy(w).normalize(), .035); T.x += Math.sin(this.t * 9 + 1) * .006; T.y += Math.sin(this.t * 7) * .006; vRef = this.parts[this.brace.on].v; TQ.setFromUnitVectors(_v.set(-sg, 0, 0), _v2.copy(w).negate().normalize()); if (Math.abs(w.y) < .8) TQ.multiply(_q2.setFromAxisAngle(X, 1.1)); curl = .38; fast = .62; str = Math.max(str, .5 * Math.max(m, this.conscious ? .3 : 0)); }
    else if (gun && gun.hand !== s && this.freeSupport(gun) && this.sprintV < .9 && (gun.def.two || this.adsV > .25)) {
      const d = gun.def, iq = _q3.copy(gun.body.rotation()); vRef = gun.v; fast = .75;
      if (d.melee) { gun.world(_v.set(.03 * sg, d.support.y, .03), T); TQ.copy(iq).multiply(GRIP_Q); curl = .95; }
      else if (d.two) { _v.copy(d.support); if (d.slide) _v.z += gun.boltT * d.boltTravel; _v.y -= .04; gun.world(_v, T); TQ.copy(iq).multiply(SUPPORT_Q[s]); curl = .5; }
      else { gun.world(_v.set(.036 * sg, -.05, .01), T); TQ.copy(iq).multiply(qx(1.05)); curl = .8; }
    } else if (!this.groundedArms()) return;
    else { // hanging, swinging opposite the legs
      const spd = Math.min(1, Math.hypot(this.vel.x, this.vel.z) / 4), sw = Math.sin((this.phase || 0)) * sg * -.3 * spd, run = this.sprintV;
      if (this.crawling) { const r = Math.sin(this.t * 4 + sg) * .5 + .5; T.set(.2 * sg, -.3 + r * .1, -.25 - r * .3).applyQuaternion(euler(_q2, 0, this.yaw, 0)).add(this.eye); T.y = Math.max(T.y, this.groundY + .06); }
      else this.pt('chest', (.235 + run * .02) * sg, -.36 + run * .3 + Math.abs(sw) * .1, -.06 - sw - run * .16, T);
      euler(TQ, run * 1.3 + .1, this.yaw - .2 * sg, .1 * sg); curl = .35 + run * .35; str *= .6;
    }
    h.curl = lerp(h.curl, curl, Math.min(1, dt * 14));
    // IK from the real shoulder to the wrist
    const sj = ua.a1, root = this.at('chest', sj.x, sj.y, sj.z, V());
    const wrist = _v.set(0, .055 * this.k, 0).applyQuaternion(TQ).add(T).clone();
    const pole = _v.set(.42 * sg, -.75, .55).applyQuaternion(P.chest.q).clone();
    ik2(root, wrist, this.uarmL, this.farmL, pole, 1, _q2, _q3); const qf = this.qf ||= Q(); qf.copy(_q3); if (this.far) return farArm(ua, fa, hd, _q2, qf, TQ);
    this.drive(ua, _q2.clone(), 26, .5 * str); this.drive(fa, qf, 28, .5 * str); this.drive(hd, TQ, 26, .55 * str);
    if (str > .02 && root.distanceTo(wrist) < .76 * this.len) this.pull(hd, T, vRef, 26, fast * str, 3);
    else if (str > .02) { _v2.subVectors(T, root).setLength(.6).add(root); this.pull(hd, _v2.clone(), vRef, 20, .5 * str, 2); }
  }

  press(s, down) {
    const h = this.hands[s]; if (h.down === down) return; h.down = down; h.downT = this.t;
    if (this.surrender || this.cuffed) return;
    if (down) {
      h.edge = true; if (this.brace && this.isPlayer) this.letWound();
      if (h.item) return;
      const goal = this.lookItem();
      const g = this.gun;
      if (g?.def.tool && g.hand !== s && g.beam) return this.freeze(g);
      if (g && g.def.slot < 3 && g.hand !== s && this.freeSupport(g) && !goal) { this.ctl.ads = true; h.ads = true; return; }
      h.reaching = true; h.goal = null; h.goalItem = goal; h.ext = .62; h.hitDone = false;
    } else {
      if (h.ads) { this.ctl.ads = false; h.ads = false; }
      if (h.reaching && !h.item && !h.grab && this.t - h.downT < .24 && (this.state === 'up' || this.armsLive)) { h.jab = .26; h.hitDone = false; this.parts.chest.w.y += side(s) * 3; this.game.audio.at('whoosh', this.eye, .3); }
      h.reaching = false; h.goal = null; h.goalItem = null;
      if (h.item && h.item.kind !== 'gun' && h.wind > 0 && !h.act) this.throwItem(s);
      h.wind = 0;
    }
  }
  lookItem(max = 2.3) {
    let best = null, bs = .955;
    for (const it of this.game.items) {
      if (it.holder || it.stowed || it.kind === 'junk') continue;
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
    this.game.phys.overlap(palm, .1, 0xffff & ~this.bit & ~HULL & ~STATIC, m => { if (m.item && !m.item.holder && !m.item.stowed) item = m.item; else if (m.body && !m.item) big = m; });
    if (item) { this.take(item, s); return; }
    if (!big && this.state === 'down' && age >= .12) { // on the floor, or hanging: hold on to the world itself and pull
      let wall = false; this.game.phys.overlap(palm, .11, STATIC, () => { wall = true; }); if (!wall) return; const w = this.game.phys.world, fb = w.createRigidBody(RAPIER.RigidBodyDesc.fixed().setTranslation(palm.x, palm.y, palm.z));
      const joint = w.createImpulseJoint(RAPIER.JointData.spherical(_v2.copy(palm).sub(hd.p).applyQuaternion(_q.copy(hd.q).invert()).clone(), V()), hd.body, fb, true); h.grab = { joint, body: fb, meta: {}, la: V(), dist: palm.distanceTo(this.eye), wall: true }; h.ext = .35; this.game.audio.at('cloth', palm, .5); (this.game.grabs ||= new Set()).add(h.grab); return;
    }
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
    this.game.phys.overlap(at, .13, 0xffff & ~this.bit & ~HULL & ~STATIC, x => { if (x.body && (!m || x.kind === 'limb')) m = x; }); if (!m) return;
    h.hitDone = true; this.game.audio.at('punch', at, .8); if (m.kind === 'limb') m.char.blunt(m.part, at, this.fwd, m.part === 'head' ? 13 : 9, this); else if (this.game.net?.claimBody(m.body) !== false) m.body.applyImpulseAtPoint(V().copy(this.fwd).multiplyScalar(Math.min(30, m.body.mass() * 5)), at, true);
  }
  haul(s, h, T, dt) {
    const g = h.grab; if (!g.body.isValid()) { h.grab = null; return; }
    const at = _v.copy(g.la).applyQuaternion(_q.copy(g.body.rotation())).add(g.body.translation()).clone();
    if (at.distanceTo(this.eye) > 1.8) { this.letGo(s); h.reaching = false; return; }
    if (g.wall) { // the wall does not move, so we do
      const J = _v3.subVectors(at, T).multiplyScalar(7).sub(this.vel).multiplyScalar(.12), l = J.length(), lim = 8.6 * dt * (1 - this.stagger * .5); if (l > lim) J.multiplyScalar(lim / l); for (const p of this.list) if (p.attached) p.v.add(J); return;
    }
    const mass = Math.min(45, g.body.mass() * (g.meta.char ? 5 : 1) + 2), vel = _v2.copy(g.body.linvel());
    const J = _v3.subVectors(T, at).multiplyScalar(9).add(this.vel).sub(vel).multiplyScalar(mass * .16); J.y += 9.81 * dt * Math.min(mass, 26);
    const lim = 620 * dt, l = J.length(), hp = g.meta.char?.parts[g.meta.part]; if (hp?.limp && !g.meta.char.remote && l > lim * .3 && (g.tug = (g.tug || 0) + dt) > 1.6) { let q = hp; while (q && !q.hang) q = q.parent; if (q) g.meta.char.sever(q.name, V().copy(J).normalize(), this); } if (l > lim) J.multiplyScalar(lim / l);
    if (g.meta.char?.remote) this.game.net?.pull(g.meta.char, g.meta.part, J, dt); else { g.meta.char?.shove(.06, true); g.body.applyImpulseAtPoint(J, at, true); }
    for (const n of ['pelvis', 'chest']) this.parts[n].v.addScaledVector(J, -.35 / 75);
    if (g.meta.char && g.meta.char.state === 'up' && g.meta.char !== this) g.meta.char.balance -= dt * .35;
  }
  letGo(s) { const g = this.hands[s].grab; if (!g) return; this.hands[s].grab = null; this.game.grabs?.delete(g); if (g.wall) this.game.phys.world.removeRigidBody(g.body); else if (!g.gone && g.joint.isValid()) this.game.phys.world.removeImpulseJoint(g.joint, true); }
  groundedArms() { return this.state === 'up'; } // a limp arm just hangs

  take(item, s, instant) { if (this.far) this.real();
    const h = this.hands[s]; if (h.item) return;
    if (item.holder) return; if (item.kind === 'armor') { h.reaching = false; h.goal = h.goalItem = null; if (item.shy > this.game.time || this.game.net?.claim(item) === false) return; const t = item.type, hp = item.hp; item.dispose(); this.wear(t, hp); return; } if (item.kind === 'med') { this.med[item.type]++; this.say(`${MED[item.type].name}: you have ${this.med[item.type]}`); this.game.audio.at('pickup', this.eye, .5); h.reaching = false; h.goal = h.goalItem = null; this.game.net?.claim(item); item.dispose(); return; }
    this.game.net?.claim(item);
    if (item.kind === 'gun' && instant) { item.body.setTranslation(this.at('hand' + s, 0, 0, 0), true); item.body.setRotation(this.aimQ, true); this.game.phys.snap(item.body); }
    h.item = item; item.hold(this, s); h.reaching = false; h.goal = null; h.goalItem = null; h.wind = 0; h.edge = false; h.downT = this.t; h.blockUntilUp = h.down;
    if (item.kind === 'nade') item.fuseHand = null;
    if (!instant) this.game.audio.at('pickup', item.body.translation(), .5);
  }
  drop(s, vel) { if (this.far) this.real();
    const h = this.hands[s], it = h.item; if (!it) return; h.item = null; h.wind = 0; h.blockUntilUp = false;
    if (h.act) this.cancelActs();
    it.release(vel || V().copy(it.body.linvel()).addScaledVector(this.flat, .6), null);
    if (it.kind === 'nade' && it.primed) { it.fuse = it.fuse ?? 3.2; if (it.type === 'petrol') it.live = 0; }
    if (it.kind === 'gun') it.boltHeld = 0;
    this.ctl.ads = false;
  }
  throwItem(s) {
    const h = this.hands[s], it = h.item, pw = h.wind, heavy = it.def?.mass || .4;
    const v = V().copy(this.fwd).multiplyScalar(lerp(3.2, 16, pw) / (1 + heavy * .16)); v.y += lerp(1, 2.4, pw); v.add(this.vel);
    h.item = null; it.release(v, V(rand(-9, 9), rand(-4, 4), rand(-9, 9)));
    if (it.kind === 'nade') { if (it.type === 'petrol') it.live = 0; it.fuse = it.type === 'petrol' ? 9 : it.type === 'smoke' ? 1.8 : 3.2; it.owner = this; this.game.audio.at(it.type === 'petrol' ? 'lighter' : 'pin', this.eye, .8); }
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
    const slot = it.def.slot; it.stowed = true; it.wearer = this; it.boltHeld = 0; this.game.phys.enable(it.body, false); this.game.phys.synced.delete(it.body.syncEntry);
    const on = slot === 1 || slot === 4 ? this.parts.chest.mesh : slot === 3 ? this.parts.pelvis.mesh : this.parts.thighR.mesh; it.beam = null; on.add(it.group);
    if (slot === 1) { it.group.position.set(-.05, .02, this.look.pack ? .35 : .215); it.group.rotation.set(-1.05, Math.PI / 2, 0, 'YXZ'); } else if (slot > 2) { it.group.position.set(-.17, slot === 3 ? -.12 : -.1, slot === 3 ? -.02 : .2); it.group.rotation.set(slot === 3 ? 2.9 : -1.2, slot === 3 ? 0 : -Math.PI / 2, 0, 'YXZ'); } else { it.group.position.set(.118, .11, 0); it.group.rotation.set(-1.45, 0, 0); }
    this.slots[slot] = it;
  }
  unstow(it) {
    it.stowed = false; it.wearer = null; this.game.scene.add(it.group); this.game.phys.enable(it.body, true); const p = this.at('hand' + (this.handOk('R') ? 'R' : 'L'), 0, 0, 0);
    it.body.setTranslation(p, true); it.body.setRotation(this.aimQ, true); it.body.setLinvel(this.vel, true); it.body.setAngvel({ x: 0, y: 0, z: 0 }, true); this.game.phys.synced.add(it.body.syncEntry); this.game.phys.snap(it.body);
  }
  draw(slot) { if (this.far) this.real();
    const cur = this.gun; if (cur) { if (!this.stow(cur.def.slot)) this.drop(cur.hand); if (cur.def.slot === slot) { this.game.audio.at('cloth', this.eye, .6); return; } }
    const it = this.slots[slot]; if (!it) return; const s = this.handOk('R') && !this.hands.R.item ? 'R' : this.handOk('L') && !this.hands.L.item ? 'L' : null; if (!s) return;
    this.slots[slot] = null; this.unstow(it); this.take(it, s, false);
  }
  give(type, slotOnly, att) {
    const it = new Item(this.game, 'gun', type, this.at('chest', 0, 0, -.3), undefined, att); const d = it.def;
    if (d.mag) (this.spare[type] ||= []).push(...Array(d.mags).fill(d.cap)); else if (d.round) this.loose[type] = (this.loose[type] || 0) + d.loose;
    this.hands.R.item = it; it.hold(this, 'R');
    if (slotOnly) this.stow(d.slot); else { this.hands.R.item = null; it.holder = null; this.take(it, 'R', true); }
    return it;
  }

  // Change the parts on the gun you hold; spare magazines follow
  tune(slot, v) { const g = this.gun; if (!g || g.def.melee || g.def.tool || !options(g.type, slot).includes(v)) return false; this.cancelActs(); const a = [...g.att], i = SLOTS.indexOf(slot), cap = g.def.cap; a[i] = a[i] === v ? 0 : v; g.refit(a); const l = this.spare[g.type]; if (l && g.def.cap !== cap) this.spare[g.type] = l.map(n => (n === cap ? g.def.cap : Math.min(n, g.def.cap))); return true; }

  // ---- reloading, one hand movement at a time ----
  // pose: how the gun is held meanwhile. tick: called all the way through with how far along it is. direct: the hand stays on the thing instead of travelling to it
  queue(dur, target, done, { pose, tick, direct, lift = .035 } = {}) {
    const a = { t: 0, dur: dur * PACE.reload * (this.gun?.def.reload || 1) * (this.handOk(this.offHand()) ? 1 : 2.4), done, pose, tick }, C = this.parts.chest;
    a.target = direct ? target : o => { // a hand leaves slowly, swings out a little and slows down again before it gets there
      target(o); if (!a.from) a.from = V().copy(this.parts['hand' + this.offHand()].p).sub(C.p).applyQuaternion(_q3.copy(C.q).invert()); const u = Math.min(1, a.t / (a.dur * .8)); if (u >= 1) return o;
      const e = smooth(u), d = _w1.copy(a.from).applyQuaternion(C.q).add(C.p), l = Math.min(1, d.distanceTo(o) * 4); o.lerpVectors(d, o, e); o.addScaledVector(this.fwd, Math.sin(u * Math.PI) * lift * l); o.y += Math.sin(u * Math.PI) * lift * .6 * l; return o;
    }; this.acts.push(a);
  }
  // Tilt the gun over and look how much is left: the one way to know exactly
  peek() { const g = this.gun, d = g?.def; if (!d || d.slot > 2 || this.acts.length || !this.conscious) return; const pose = [-.06, .09, .03, .16, .22, -.95], n = g.mag + (g.chambered && !d.brk && !d.pump ? 1 : 0), o = this.well ? this.well(g) : null; this.queue(.42, d.mag && !d.belt ? o : x => g.world(_v.copy(d.support), x), () => this.game.audio.at('cloth', this.eye, .5), { pose }); this.queue(.75, d.mag && !d.belt ? o : x => g.world(_v.copy(d.support), x), () => this.say(d.flame ? `About ${Math.round(n / d.cap * 100)}% of the petrol left` : d.mag && !g.hasMag ? 'No magazine in it' : `${n} ${n === 1 ? 'round' : 'rounds'} left${d.mag ? `, ${(this.spare[g.type] || []).length} spare` : ''}`, 2.5), { pose, direct: true }); }
  offHand() { const g = this.gun; return g ? other(g.hand) : 'L'; }
  cancelActs() { this.acts.length = 0; this.auto = false; for (const s of ['R', 'L']) this.hands[s].act = null; const g = this.gun; if (g) { g.boltHeld = 0; g.magOut = 0; if (g.lid) g.lay = 0; } }
  runActs(dt, up) {
    if (this.far) return farLoad(this, dt);
    if (!up && this.acts.length) { this.cancelActs(); return; }
    const o = this.offHand(), h = this.hands[o]; this.hands[other(o)].act = null;
    if (!this.gun && this.acts.length) { this.cancelActs(); return; }
    if (!this.acts.length && this.auto && this.gun) this.nextReload();
    const a = this.acts[0]; h.act = a && this.handOk(o) ? a : null;
    if (!a) return;
    a.t += dt; a.tick?.(Math.min(1, a.t / a.dur));
    if (a.t >= a.dur) { this.acts.shift(); h.act = null; a.done?.(); }
  }
  pouch() { return o => this.pt('pelvis', .16 * side(this.offHand()), .1, -.13, o); }
  // Where a hand goes to hold the magazine of this gun, back: that far short of home
  well(g, back = 0) { const d = g.def, w = d.magDir || DOWN; return o => g.world(_v.copy(d.magAt).add(d.magHold || (d.slot === 2 ? PALM2 : PALM)).addScaledVector(w, back), o); }
  // The same for one that is already in the hand, so that it lines up with the hole
  home(g, back) { const d = g.def, w = d.magDir || DOWN, it = this.hands[this.offHand()].item, p = it?.palm || PALM; return o => g.world(_v.copy(d.magAt).addScaledVector(w, back), o).add(_w1.copy(p).applyQuaternion(_q3.copy(g.body.rotation()))); }
  clearOff() { const o = this.offHand(), it = this.hands[o].item; if (it && !(it.kind === 'mag' && it.type === this.gun.type) && it.kind !== 'shell') this.drop(o); this.hands[o].reaching = false; if (this.hands[o].grab) this.letGo(o); }
  takeMag() {
    const g = this.gun; if (!g || g.def.slot > 2 || this.acts.length) return; if (g.def.brk && !g.open) return this.rack(); const list = this.spare[g.type], o = this.offHand();
    if (!g.def.mag) return this.loadMag();
    if (this.hands[o].item?.kind === 'mag') return;
    if (!list?.length) { this.say('No magazines left on your vest'); this.auto = false; return; }
    this.clearOff();
    this.queue(.34, this.pouch(), () => { const n = list.pop(), it = new Item(this.game, 'mag', g.type, this.at('hand' + o, 0, 0, 0), this.aimQ, g.att); it.rounds = n; if (this.handOk(o)) this.take(it, o, true); else { this.insert(g, it); } this.game.audio.at('cloth', this.eye, .5); }, { pose: g.def.belt ? POSE.lid : POSE.mag });
  }
  insert(g, it) { g.mag = it.rounds; g.hasMag = true; it.dispose(); this.game.audio.at('magin', g.body.translation(), .8); g.body.applyImpulse({ x: 0, y: g.def.weight * .25, z: 0 }, true); }
  loadMag() { // R: magazine out if there is one, in if the hand holds one, or thumb in a shell
    const g = this.gun; if (!g || g.def.slot > 2 || this.acts.length) return; const o = this.offHand(), it = this.hands[o].item;
    if (g.def.pump || g.def.brk) {
      if (g.def.brk && !g.open) { this.rack(); if (g.def.brk !== 'load') return; }
      if (g.mag >= g.def.cap) { this.auto = false; return; } if (!this.loose[g.type]) { this.say(`Out of ${rounds(g.def)}`); this.auto = false; return; }
      this.clearOff();
      const P = g.def.brk ? g.def.brk === 'load' ? POSE.seat : POSE.open : g.def.slide ? POSE.port : POSE.top, port = x => g.world(g.def.slide ? _v.set(0, -.02, -.08) : _v.copy(g.def.magAt).add({ x: g.def.brk === 'side' ? -.05 : 0, y: .05, z: .03 }), x), push = g.def.slide ? V(0, .018, -.05) : g.def.brk === 'drop' ? V(0, -.03, -.05) : V(0, -.02, -.01);
      this.queue(.22, this.pouch(), () => { this.loose[g.type]--; if (this.handOk(o)) this.take(new Item(this.game, 'shell', g.type, this.at('hand' + o, 0, 0, 0), g.body.rotation()), o, true); }, { pose: P });
      this.queue(.23, port, null, { pose: P }); // up to the port, then pushed home with the thumb
      let u = 0; this.queue(.08, x => port(x).add(_w1.copy(push).multiplyScalar(u).applyQuaternion(_q3.copy(g.body.rotation()))), () => { const s = this.hands[o].item; if (s?.kind === 'shell') s.dispose(); g.mag++; this.thump = .35; this.game.audio.at('shellin', g.body.translation(), .7); }, { pose: P, direct: true, tick: k => { u = k; } });
      return;
    }
    if (g.hasMag) {
      this.clearOff(); const P = g.def.belt ? POSE.lid : POSE.mag, w = g.def.magDir || DOWN;
      if (g.def.cover && !g.lid) { this.queue(.24, this.latch(g), () => this.game.audio.at('boltback', g.body.translation(), .6), { pose: POSE.lid }); this.queue(.2, this.latch(g), null, { pose: POSE.lid, direct: true, tick: () => { g.lid = true; g.lay = 0; } }); }
      this.queue(.2, this.well(g), null, { pose: P }); // take hold, then pull it out and let go
      this.queue(.13, x => this.well(g, g.magOut || 0)(x), () => {
        const m = new Item(this.game, 'mag', g.type, g.world(_v.copy(g.def.magAt).addScaledVector(w, .085)), g.body.rotation(), g.att); m.rounds = g.mag; g.mag = 0; g.hasMag = false; g.magOut = 0;
        m.lastHolder = this; m.body.setLinvel(V().copy(g.v).add({ x: rand(-.4, .4), y: -1.2, z: rand(-.4, .4) }), true); m.body.setAngvel({ x: rand(-6, 6), y: rand(-3, 3), z: rand(-6, 6) }, true); this.game.audio.at('magout', g.body.translation(), .8);
      }, { pose: P, direct: true, tick: u => { g.magOut = u * u * .085; } });
    } else if (it?.kind === 'mag' && it.type === g.type) {
      const P = g.def.belt ? POSE.lid : POSE.seat; let b = .075; this.queue(.25, this.home(g, .075), null, { pose: P }); // under the well, up into it, and a slap to make sure
      this.queue(.1, x => this.home(g, b)(x), () => { const x = this.hands[o].item; if (x?.kind === 'mag') this.insert(g, x); this.thump = .5; if (!g.def.belt) { let k = 0; this.queue(.15, x => this.well(g, .07 * Math.sin(k * Math.PI))(x), () => { this.thump = 1; this.game.audio.at('thud', g.body.translation(), .18); }, { pose: P, direct: true, tick: u => { k = u; } }); } }, { pose: P, direct: true, tick: u => { b = .075 * (1 - u * u); } });
    }
    else if (it?.kind === 'mag') this.say('Wrong magazine'); else this.takeMag();
  }
  rack() {
    const g = this.gun; if (!g || g.def.slot > 2 || this.acts.length) return;
    const held = this.hands[this.offHand()].item; if (held) this.drop(this.offHand());
    const at = () => g.body.translation(), RT = g.def.rackT || [.16, .13];
    if (g.lid) { // the end of the belt goes across the tray, and the cover comes down on it
      if (g.hasMag && g.mag > 0) this.queue(.36, x => g.world(_v.copy(g.def.belt.in).add({ x: -.02 - .04 * (1 - (g.lay || 0)), y: .02 - .1 * (1 - (g.lay || 0)), z: .03 }), x), () => { g.lay = 1; this.game.audio.at('shellin', at(), .8); }, { pose: POSE.lid, tick: u => { g.lay = smooth(u * 1.3 - .3); } });
      this.queue(.2, this.latch(g), null, { pose: POSE.lid }); this.queue(.12, this.latch(g), () => { this.thump = .8; this.game.audio.at('boltfwd', at(), .8); }, { pose: POSE.lid, direct: true, tick: () => { g.lid = false; } }); if (g.chambered) return;
    }
    if (g.def.brk === 'load') { g.open = !g.open && g.mag < g.def.cap; g.chambered = !g.open && g.mag > 0; g.spentN = 0; return; } // nothing to open: it goes in at the front
    if (g.def.brk) { // open it and shake out the empties, or close it up
      if (g.open) this.queue(.2, x => g.world(_v.copy(g.def.bolt).add({ x: 0, y: -.02, z: -.06 }), x), () => { g.open = false; g.chambered = g.mag > 0; this.thump = 1; this.game.audio.at('boltfwd', at(), .9); }, { pose: POSE.shut });
      else this.queue(.26, x => g.world(_v.copy(g.def.bolt).add({ x: 0, y: .03, z: .02 }), x), () => { g.open = true; g.chambered = false; for (; g.spentN > 0; g.spentN--) this.game.fx.casing(g); this.game.audio.at('boltback', at(), .9); }, { pose: POSE.open });
      return;
    }
    const jam = g.jam, B = g.def.bolt, pose = g.def.slide || g.def.pump && g.def.two ? POSE.pump : B.x < -.004 ? POSE.rackL : g.def.slot === 2 ? POSE.slide : POSE.rackR, on = x => g.world(_v.copy(B).add({ x: 0, y: 0, z: g.def.boltTravel * (g.boltHeld || 0) }), x);
    this.queue(RT[0] * .75, on, null, { pose }); // a hand on the handle, all the way back, and let it fly (or push it home)
    this.queue(RT[0] * (jam ? 1.9 : .55), on, () => { this.game.audio.at('boltback', g.body.translation(), .8); if (g.jam) { g.jam = false; this.autoFresh = true; this.game.fx.casing(g); } g.boltHeld = 1; g.boltT = 1; if (g.chambered && !g.spent) this.game.fx.casing(g, true); if (g.spent) this.game.fx.casing(g); g.spent = false; g.chambered = false; }, { pose, direct: true, tick: u => { g.boltHeld = Math.max(.001, smooth(u)); } });
    this.queue(RT[1], on, () => { g.boltHeld = 0; if (g.mag > 0) { g.mag--; g.chambered = true; } this.thump = .4; this.game.audio.at('boltfwd', g.body.translation(), .8); }, { pose, direct: true, tick: u => { g.boltHeld = Math.max(.001, 1 - (g.def.pump ? smooth(u) : u * u)); } });
  }
  // The back edge of the top cover, wherever it has got to
  latch(g) { const c = g.def.cover; return x => { const a = (g.lidV || 0) * (c.turn || 1.15), L = c.len || .2; return g.world(_v.copy(c.at).add({ x: -.01, y: Math.sin(a) * L + .012, z: Math.cos(a) * L }), x); }; }
  autoReload() { const g = this.gun; if (!g || g.def.slot > 2 || this.auto || this.acts.length) return; this.farLoad = 0; this.aid = null; this.auto = true; this.autoFresh = false; }
  nextReload() {
    const g = this.gun, o = this.hands[this.offHand()].item;
    if (g.jam && g.hasMag) return this.rack();
    if (g.def.brk) { const more = g.mag < g.def.cap && this.loose[g.type] > 0; if (g.open !== more) return this.rack(); if (more) return this.loadMag(); this.auto = false; return; }
    if (g.def.pump) { if (!g.chambered && g.mag > 0) return this.rack(); if (g.mag < g.def.cap && this.loose[g.type] > 0) return this.loadMag(); this.auto = false; return; }
    if (o?.kind === 'mag' && o.type === g.type && !g.hasMag) { this.autoFresh = true; return this.loadMag(); }
    if (g.hasMag && !this.autoFresh && this.spare[g.type]?.length) return this.loadMag();
    if (!g.hasMag) return this.takeMag();
    if (g.lid || !g.chambered && g.mag > 0) return this.rack();
    this.auto = false;
  }
  hint() { // what the hands should do next
    const g = this.gun; if (!g || g.def.slot > 2) return null; const o = this.hands[this.offHand()].item;
    const rds = rounds(g.def); if (g.def.brk === 'load') return g.mag ? null : this.loose[g.type] > 0 ? ['R', 'load a rocket'] : null;
    if (g.def.brk) return g.open ? g.mag < g.def.cap && this.loose[g.type] > 0 ? ['R', `load ${rds}`] : ['F', 'close it'] : g.mag ? null : ['R', 'open it'];
    if (g.def.pump) { if (!g.chambered && g.mag > 0) return ['F', g.def.slide ? 'pump' : g.type === 'lever' ? 'work the lever' : 'work the bolt']; if (!g.chambered) return ['R', `load ${rds}`]; return null; }
    if (g.jam) return ['F', 'clear the jam']; if (!g.hasMag) return o?.kind === 'mag' ? ['R', 'insert magazine'] : ['R', 'take a magazine'];
    if (g.lid && g.hasMag) return ['F', 'lay the belt and shut the cover']; if (!g.chambered) return g.mag > 0 ? ['F', 'rack the action'] : ['R', 'magazine out'];
    return null;
  }
  say(t) { if (this.isPlayer) this.game.hud.toast(t); }

  gunStep(g, h, dt) {
    const d = g.def; g.cool = Math.max(0, g.cool - dt); if (g.stabT !== undefined) { this.game.tools.thrust(this, g, dt); h.edge = false; return; }
    if (h.blockUntilUp) { if (!h.down) h.blockUntilUp = false; h.edge = false; return; }
    if (d.melee) return this.swing(g, h, dt); if (d.tool) return this.toolStep(g, h, dt);
    if (d.burst && h.edge && h.down && g.cool <= 0) g.left = d.burst; const trig = g.left > 0 || h.down && (g.fireAuto || h.edge); if (this.ko > 0 || this.surrender || !g.chambered) g.left = 0;
    if (!trig || this.ko > 0 || this.surrender) { h.edge = false; return; }
    if (g.cool > 0) return;
    h.edge = false;
    if (this.acts.length) { if (this.auto && g.chambered) this.cancelActs(); else return; }
    if (this.sprintV > .6) return;
    if (!g.chambered) { if (!g.dry) { this.game.audio.at('dry', g.body.translation(), .6); g.dry = true; if (g.jam) this.say('The gun has jammed'); } g.cool = .25; return; }
    g.dry = false; this.fire(g); if (g.left > 0 && --g.left === 0) g.cool = .16;
  }
  // Clubs, blades. The weapon itself is what has to touch somebody.
  swing(g, h, dt) {
    const d = g.def; if (g.sw === undefined) { if (!h.down || this.surrender || this.acts.length) return; g.sw = 0; g.struck = false; h.edge = false; }
    const was = g.sw; g.sw += dt / d.swing; if (was < .42 && g.sw >= .42) { this.game.audio.at('whoosh', this.eye, .5); this.parts.chest.w.y += side(g.hand) * 3; this.parts.chest.w.addScaledVector(_v.set(1, 0, 0).applyQuaternion(this.aimQ), -1.6); }
    if (g.sw > .44 && g.sw < .74 && !g.struck) for (const k of [1, .78, .55]) {
      const at = g.world(_v.set(0, d.reach * k, -.03), V()); let m = null; this.game.phys.overlap(at, .075, 0xffff & ~this.bit & ~HULL, x => { if (x.kind === 'limb' ? m?.kind !== 'limb' : !m) m = x; }); if (!m) continue;
      g.struck = true; const G = this.game, dir = V().copy(this.fwd).addScaledVector(Y, d.reach < .4 ? -.1 : -.5).normalize();
      if (m.kind === 'limb') { const p = m.char.parts[m.part], from = V().copy(at).addScaledVector(dir, -.05); if (d.blade) { m.char.hit(m.part, from, dir, d.dmg * rand(.85, 1.15), { owner: this, blade: true, chop: d.chop }); G.audio.at('gore', at, .6); } if (!d.blade || d.chop) m.char.blunt(m.part, at, dir, d.chop ? 14 : d.dmg, this); G.audio.at('punch', at, .9); if (!p.attached) return; }
      else if (m.kind === 'glass') m.break(at, dir); else { G.audio.at(m.surf === 'metal' ? 'ping' : m.surf === 'wood' ? 'thunk' : 'thud', at, .7); if (m.melon) G.splat(m.melon, dir); else if (m.body && G.net?.claimBody(m.body) !== false && m.body.isDynamic()) m.body.applyImpulseAtPoint(V().copy(dir).multiplyScalar(Math.min(60, m.body.mass() * 4) * Math.min(1, d.weight)), at, true); g.v.multiplyScalar(-.3); g.w.multiplyScalar(-.3); } break;
    }
    if (g.sw >= 1) g.sw = undefined;
  }
  // The tractor beam: catches the first loose thing in front of you and carries it on a string of light
  toolStep(g, h, dt) {
    const G = this.game; h.edge = false; if (!h.down || this.surrender) { g.beam = null; return; }
    if (!g.beam) {
      if ((g.cool || 0) > 0) return; const hit = G.phys.cast(this.eye, this.fwd, 22, 0xffff & ~HULL & ~this.bit), m = hit?.meta; if (!m?.body || m.kind === 'door' || m.item?.holder) { g.cool = .1; return; } if (G.net?.claimBody(m.body) === false) return;
      const at = V().copy(this.eye).addScaledVector(this.fwd, hit.t); if (!m.char) m.body.setBodyType(RAPIER.RigidBodyType.Dynamic, true);
      g.beam = { body: m.body, meta: m, dist: clamp(hit.t, 1.1, 22), la: at.sub(m.body.translation()).applyQuaternion(_q.copy(m.body.rotation()).invert()) }; G.audio.at('freeze', this.eye, .3); return;
    }
    const b = g.beam, B = b.body; if (!B.isValid() || b.meta.item?.holder) { g.beam = null; return; } if ((this.humT = (this.humT || 0) - dt) < 0) { this.humT = .14; G.audio.at('hum', this.eye, .22); }
    const at = _v.copy(b.la).applyQuaternion(_q.copy(B.rotation())).add(B.translation()).clone(), T = _v2.copy(this.eye).addScaledVector(this.fwd, b.dist), want = _v3.subVectors(T, at).multiplyScalar(9).clampLength(0, 16).add(this.vel).clone(), c = b.meta.char;
    if (c) { // people hang by the limb you caught
      if (c.remote) { G.net?.pull(c, b.meta.part, want.sub(c.vel).multiplyScalar(3), dt); return; } if (c.alive && c.state === 'up') c.fall(.8); c.ko = Math.max(c.ko, .4); const p = c.parts[b.meta.part], v = want.clone().sub(p.v);
      c.shove(.06, true); p.body.applyImpulse(V().copy(v).multiplyScalar(p.mass * .5), true); for (const q of c.list) if (q !== p && q.attached) q.body.applyImpulse({ x: v.x * q.mass * .1, y: (v.y * .1 + 9.81 * dt * .9) * q.mass, z: v.z * q.mass * .1 }, true); return;
    }
    const v = V().copy(B.linvel()), M = B.mass(); B.wakeUp(); B.applyImpulseAtPoint({ x: (want.x - v.x) * M * .22, y: ((want.y - v.y) * .22 + 9.81 * dt) * M, z: (want.z - v.z) * M * .22 }, at, true); const w = B.angvel(); B.setAngvel({ x: w.x * .94, y: w.y * .94, z: w.z * .94 }, true);
  }
  freeze(g) { const b = g.beam; g.beam = null; g.cool = .35; if (b.meta.char || !b.body.isValid()) return; b.body.setLinvel({ x: 0, y: 0, z: 0 }, true); b.body.setAngvel({ x: 0, y: 0, z: 0 }, true); b.body.setBodyType(RAPIER.RigidBodyType.Fixed, true); this.game.audio.at('freeze', this.eye, .6); this.say('Frozen. Catch it again to loosen it'); }
  // Soot, heat, mud or a loose grip, and now and then the empty case is still in the way when the next round comes
  choke(g) {
    const d = g.def, k = [0, 1, 3][this.game.opt.jam ?? 1]; g.dirt = Math.min(1, (g.dirt || 0) + (d.quiet ? 1 / 500 : 1 / 900)); if (!k || !g.chambered || this.remote || d.launch || Math.random() >= k * stoppage(g.T || 0, g.dirt, d.two ? !g.two && !d.bipod : this.hp['arm' + g.hand] < 25)) return;
    g.jam = true; g.chambered = false; g.mag++; g.boltHeld = .55; g.dry = false; g.left = 0;
  }
  // A gun laid on a wall, a sandbag or a window sill does not have to be held up
  propped(g) { const a = g.world(_v.set(0, -.02, g.def.muzzle.z * .55), V()), h = this.game.phys.cast(a, { x: 0, y: -1, z: 0 }, .2, STATIC | PROP); return !!h && h.n.y > .6; }
  // The blast from the muzzle throws up whatever is loose on the ground under it
  kickUp(g, at, dir) {
    const G = this.game, d = g.def, J = (d.J || 0) * (d.att?.[1] || d.quiet ? .35 : 1); if (J < 700 || at.distanceTo(G.cam.position) > 60 || G.wet) return; const o = V().copy(at).addScaledVector(dir, .25), h = G.phys.cast(o, { x: 0, y: -1, z: 0 }, 1.1, STATIC); if (!h || h.n.y < .6 || /wood|metal|glass/.test(h.meta?.surf)) return;
    const k = (1 - h.t / 1.1) * clamp(J / 3000, .3, 1.8), p = o.setY(o.y - h.t + .05); for (let i = 0; i < 2 + 5 * k; i++) { const a = rand(6.283), s = rand(.5, 1.9) * k; G.fx.particle(V(p.x + Math.cos(a) * .12, p.y, p.z + Math.sin(a) * .12), V(Math.cos(a) * s + dir.x * k, rand(.1, .6) * k, Math.sin(a) * s + dir.z * k), .08, rand(.4, .85) * (.6 + k * .5), rand(.9, 2.1), '#a89a82', .3 + .14 * k, 2.4, .05); }
  }
  fire(g) {
    const d = g.def, q = Q().copy(g.body.rotation()), dir = V(0, 0, -1).applyQuaternion(q), mz = g.world(d.muzzle), game = this.game;
    // Do not let the barrel shoot through a wall it is poking into
    const inside = V().copy(g.body.translation()); const hit = game.phys.cast(inside, V().subVectors(mz, inside).normalize(), inside.distanceTo(mz), STATIC, null); const from = hit ? inside : mz;
    const seed = (Math.random() * 65535) | 0; if (d.taser) game.tools.zap(this, g, from, dir); else if (d.flame) game.fire.jet(this, from, dir); else if (d.launch) { const n = new Item(game, 'nade', d.nade || (d.rocket ? 'rocket' : 'slug'), from, q); n.owner = this; if (d.nade === 'flare') n.fuse = FLARE.pop; else { n.fuse = 4.5; n.live = 0; } n.body.setLinvel(V().copy(dir).multiplyScalar(d.speed).add(this.vel), true); if (d.rocket) game.backblast(from, dir, this); } else spray(game, from, dir, d, this, seed, false, warp(g)); game.net?.shot(this, g, from, dir, seed);
    g.cool = 60 / d.rpm; g.heat = Math.min(1, g.heat + .12); g.T = (g.T || 0) + (d.J || 0) * .75 / (Math.min(1.4, d.weight * .22) * 460); // about as much heat goes into the barrel as goes out with the bullet
    const rest = d.bipod && this.adsV > .5 && (this.crouchV > .6 || this.state === 'down') ? .38 : this.rest ? .6 : 1, loose = (g.two ? 1 : d.two ? 2.3 : this.adsV > .5 ? .8 : 1.25) * rest;
    const back = V().copy(dir).multiplyScalar(-d.recoil * loose), right = V(1, 0, 0).applyQuaternion(q);
    g.v.add(back); g.w.addScaledVector(right, d.climb * loose * rand(.8, 1.15) * .62).addScaledVector(Y, rand(-1, 1) * d.climb * .22 * loose);
    g.body.setLinvel(g.v, true); g.body.setAngvel(g.w, true);
    this.parts.chest.v.addScaledVector(back, .22); this.parts.chest.w.addScaledVector(right, d.recoil * .5); this.climb = Math.min(2, this.climb + d.recoil * .5);
    if (this.isPlayer) { this.pitch += d.climb * .0011 * loose; this.yaw += rand(-1, 1) * d.climb * .0005 * loose; }
    g.boltT = d.pump || d.brk ? 0 : 1; g.chambered = false;
    if (d.brk) { g.mag--; g.spentN++; g.chambered = g.mag > 0; } else if (d.pump) g.spent = true; else { if (!d.taser && !d.flame) game.fx.casing(g); if (g.hasMag && g.mag > 0 && !g.lid) { g.mag--; g.chambered = true; } else g.boltT = 1; if (!this.far) this.choke(g); }
    this.kickUp(g, mz, dir); if (!d.quiet && !d.taser && !d.flame) game.eyes.flash(from, .16 * Math.min(1.4, d.flash ?? 1)); if (!d.taser && !d.flame) game.fx.muzzle(from, dir, d); if (!d.flame) game.audio.at(d.sound, mz, 1, { rate: d.rate }); game.noise(this, mz, 38 * (d.loud || 1)); game.ears(mz, 163 + 30 * Math.log10(d.loud || 1)); this.lastShot = game.time; this.shots = (this.shots || 0) + 1;
  }

  tickHands(dt) { // winding up a throw
    for (const s of ['R', 'L']) { const h = this.hands[s]; if (h.blockUntilUp && !h.down) { h.blockUntilUp = false; h.edge = false; h.wind = 0; } if (h.item && h.item.kind !== 'gun' && h.down && !h.blockUntilUp && !h.act) h.wind = Math.min(1, Math.max(.05, h.wind + dt * 1.35)); }
  }
  jump() { if (this.ride || this.far) return; if (this.grounded && this.state === 'up' && this.rise >= 1 && !this.legsOut && this.active && this.crouchV < .5) { for (const p of this.list) if (p.attached) { p.body.setLinvel(V().copy(p.body.linvel()).add({ x: 0, y: 3.7, z: 0 }), true); } this.air = .25; this.grounded = false; } }
  // G: let go of everything that keeps you standing, or pull yourself together again. At a run it becomes a dive.
  ragdoll() {
    if (!this.alive || this.cuffed || this.ride) return; if (this.state === 'down') { if (this.limpOn || this.conscious) this.limpOn = !this.limpOn; return; }
    if (!this.active) return; const sp = Math.hypot(this.vel.x, this.vel.z); if (sp > 2.8) { const f = V().copy(this.flat).multiplyScalar(1.5); f.y = 1.9; for (const p of this.list) { p.body.setLinvel(V().copy(p.body.linvel()).add(f), true); p.v.add(f); } } this.limpOn = true; this.fade = .28; this.fall(0, true);
  }
  kick() { if (this.far) return; if (this.ride || this.kickT > 0 || this.state !== 'up' || !this.active || this.legsOut || this.aid) return; if (this.game.tools.stab(this)) return; this.kickT = .5; this.kicked = false; this.game.audio.at('whoosh', this.pos(), .4); }
  landKick() {
    const o = V(), dir = V(); const seen = new Set();
    for (const [h, sp] of [[.05, 0], [-.35, 0], [-.7, 0], [-.92, 0], [-.35, .3], [-.35, -.3], [-.7, .3], [-.7, -.3], [-.92, .22], [-.92, -.22], [-.92, .55], [-.92, -.55]]) {
      o.copy(this.pos()); o.y += h * this.len; dir.copy(this.flat).applyAxisAngle(Y, sp); if (h < -.5) dir.y = .02;
      const r = this.game.phys.cast(o, dir, 1.25, 0xffff & ~HULL & ~this.bit); if (!r) continue; const m = r.meta; o.addScaledVector(dir, r.t);
      if (m.char) { if (!seen.has(m.char)) { seen.add(m.char); m.char.blunt(m.part, o, dir, 14, this, true); this.game.audio.at('punch', o, 1); } }
      else if (m.kind === 'glass') m.break(o, dir);
      else if (m.body && !seen.has(m.body)) { seen.add(m.body); this.game.net?.claimBody(m.body); const ms = m.body.mass(), J = m.kind === 'door' ? 60 : Math.min(95, ms * (m.item ? 13 : 7)); const d = V().copy(this.fwd).setY(Math.max(.12, this.fwd.y * .6 + .25)).normalize(); m.body.applyImpulseAtPoint(V().copy(m.kind === 'door' ? this.flat : d).multiplyScalar(J), o, true); if (m.item) m.item.lastThrow = this; this.game.audio.at(m.kind === 'door' ? 'doorkick' : m.surf === 'rubber' ? 'ball' : 'thud', o, 1); }
      else if (m.kind === 'static' && !seen.size) { seen.add(m); this.game.audio.at('thud', o, .5); this.stagger = Math.min(1, this.stagger + .1); }
    }
  }

  // ---- injuries ----
  fall(t, voluntary) { if (this.far) this.real();
    if (this.remote || this.ride && this.alive && this.body.awake) return;
    if (this.state !== 'down') {
      let M = 0, up = 0, top = 0; for (const p of this.list) if (p.attached) { M += p.mass; up += p.v.y * p.mass; top = Math.max(top, p.v.length()); } this.vmax = top; this.vup = up / (M || 1); // the legs start to touch the ground again now
      this.state = 'down'; this.downT = 0; this.selfHit = false; this.tone = this.alive || this.cause !== 'brain' && this.cause !== 'crush' ? 1 : 0; for (const p of this.list) if (p.parent) p.hold.copy(p.parent.q).invert().multiply(p.q);
      this.setGroups(); this.cancelActs(); this.aid = null; for (const s of ['R', 'L']) { if (this.hands[s].grab) this.letGo(s); if (!voluntary && this.hands[s].item && Math.random() < .35) this.drop(s); } if (!voluntary) this.game.audio.at('fall', this.pos(), .6);
    }
    this.ko = Math.max(this.ko, t ?? rand(1.2, 2.3)); this.balance = 0; this.rise = 0; this.kickT = 0;
  }
  woke() { this.ko = Math.max(this.ko, 1.2); this.limpOn = false; this.say('You come round'); if (!this.cuffed) this.game.voice(this, 'pain'); }
  // A bone gives way
  snap(zone) {
    if (!zone || this.hp[zone] <= 0 && this.brokenSaid?.[zone]) return; (this.brokenSaid ||= {})[zone] = true; this.hp[zone] = Math.min(this.hp[zone], 0); this.body.splint[zone] = false; this.body.pain = Math.min(2, this.body.pain + .35);
    this.game.audio.at('bone', this.pos(), .9); this.say(`Your ${ZONE_NAME[zone]} is broken`); if (zone[0] === 'l') this.balance -= .85; else if (zone[0] === 'a') this.drop(zone.slice(-1));
  }
  // Bruising and broken bones from anything blunt: fists, falls, flying crates
  hurt(zone, dmg, by) {
    if (!this.alive || this.immortal || this.remote) return; const B = this.body, was = this.hp[zone]; this.hp[zone] = Math.max(-80, was - dmg);
    if (by) { this.dmgBy = by; this.dmgAt = this.game.time; } B.pain = Math.min(2, B.pain + dmg * .009); B.adren = Math.min(1, B.adren + dmg * .006); if (zone === 'head') B.knock(dmg * .026);
    if (this.isPlayer) this.game.hud.hurt(dmg);
    if (was > 0 && this.hp[zone] <= 0) { if (limbs.has(zone)) this.snap(zone); else { B.shock = 1; B.consc = Math.min(B.consc, .25); B.inner += zone === 'head' ? 0 : .5; if (zone === 'head') B.brain(.3); } }
    if (this.hp[zone] <= -45 && !limbs.has(zone)) { if (zone === 'head') return B.brain(.2 + dmg * .012); B.why ||= zone; B.inner += dmg * .02; if (this.hp[zone] <= -75) B.stop(zone); } // past mending, but it is still the brain that decides
    if (Math.random() < dmg * .03) this.game.voice(this, 'pain');
  }
  blunt(part, at, dir, dmg, by, kick) { if (this.far) this.real();
    this.game.net?.blunt(this, part, at, dir, dmg, by, kick);
    const cap = part === 'head' && this.helm.lv && this.helm.hp > 0; this.bluntLook(part, at, dir, cap ? dmg * .3 : dmg); if (this.remote) { this.game.onHit?.(this, by); return; } if (cap) { dmg *= .45; this.helm.hp = Math.max(.1, this.helm.hp - .25); }
    if (kick) { this.balance -= .55 / this.bulk; for (const p of this.list) if (p.attached) p.body.setLinvel(V().copy(p.body.linvel()).add({ x: dir.x * 2.2 / this.bulk, y: 0, z: dir.z * 2.2 / this.bulk }), true); }
    const p = this.parts[part]; this.batter(p, at, dir, dmg, by, kick); this.shove(); p.body.applyImpulseAtPoint(V().copy(dir).multiplyScalar(Math.min(p.mass, 14) * 3.2), at, true); p.weak = Math.max(p.weak, .8); this.flinch(.3 + dmg * .02, dir);
    this.stagger = Math.min(1, this.stagger + dmg * .035); this.balance -= dmg * (part === 'head' ? .045 : .016) / this.bulk; this.hurt(p.zone, dmg * (part === 'head' ? .7 : .55), by); this.game.onHit?.(this, by);
  }
  // Returns 'stop' when armour kept it out
  // Bullets and splinters come with info.round and info.v, and everything follows from those. dmg alone is for blades and burning cars
  hit(part, at, dir, dmg, info) { if (this.far) this.real();
    const kind = info.quiet ? 4 : info.chop ? 2 : info.blade ? 1 : 0, pen = info.pen ?? (info.chop ? 2 : info.blade ? 1.3 : .9);
    if (!info.quiet) this.game.net?.hit(this, part, at, dir, dmg, info.owner, kind, pen, info.round, info.v);
    if (this.remote) return this.hitLook(part, at, dir, dmg, info.owner, kind, pen, info.round, info.v, info);
    const p = this.parts[part], z = p.zone, fx = this.game.fx, wasUp = this.state === 'up', [local, ld] = this.into(p, at, dir), S = this.shot(p, local, ld, at, dir, dmg, kind, pen, info.round, info.v, !this.immortal, info), g = S.g; let d = S.d; dmg = S.raw;
    // A bullet carries little push. What drops people is what it breaks
    this.shove(); p.body.applyImpulseAtPoint(V().copy(dir).multiplyScalar(Math.min(p.mass * 2.4, S.push)), at, true);
    p.weak = 1; if (p.parent) p.parent.weak = Math.max(p.parent.weak, .6); for (const k of p.kids) k.weak = Math.max(k.weak, .7);
    this.stagger = Math.min(1, this.stagger + dmg * .011); this.balance -= dmg * (z[0] === 'l' ? .012 : z === 'head' ? .02 : .0055) * (wasUp && !this.immortal ? 1 : 0) / this.bulk; if (this.face) this.face.wince = Math.min(1, .5 + dmg * .012); this.flinch(.45 + dmg * .011, dir);
    if (g) {
      this.armorLook(g, local, ld, at, dir, dmg, g.stop); if (g.stop) { // what it was carrying still has to go somewhere: the back of the armour bulges into whoever is behind it
        const Jb = g.spent * (g.slot === 'helm' ? .06 : g.mm ? .035 : .12), b = .6 * Jb ** .57; this.dmgBy = info.owner || this.dmgBy; if (this.alive) { this.hurt(z, b, info.owner); if (g.slot === 'helm') this.body.knock(.08 + Jb / 130); else this.body.thump(Jb, g.x); this.body.pain = Math.min(2, this.body.pain + .05 + b * .014); } this.say(`${g.a.name} stopped it: ${this.hitsLeft(g.slot)}`);
      } if (g.slot === 'helm' && this.helm.hp <= 0) this.shed('helm', V().copy(dir).multiplyScalar(2.4).add({ x: 0, y: 2.2, z: 0 })); if (g.stop) { this.game.onHit?.(this, info.owner); return 'stop'; }
    }
    if (info.round === 'dart' && this.alive && !this.immortal) { this.body.dart += 1.1; this.say('A dart. Everything is getting heavy', 3); }
    if (!S.in) fx.blood(at, V().copy(dir).negate(), S.W ? 3 + cavity(S.W.cm[0]) * .05 : 5 + d * .12, S.W ? 1.5 : 2.2);
    this.stain(p, at, .035 + d * .0005); if (S.out && !info.blade) { const L = this.chord(p, at, dir), out = V().copy(at).addScaledVector(dir, L); this.stain(p, out, .055 + d * .0007); fleck(this.game, out, dir, 5, 2.6, .35, this); } if (d > 9) fleck(this.game, V().copy(at).addScaledVector(dir, -.03), V().copy(dir).negate(), info.pellet ? 2 : 5, 1.5, .5, this); this.wreck(part, local, ld, d, kind, at, dir, S);
    if (p.attached) {
      this.dmgBy = info.owner || this.dmgBy; this.dmgAt = this.game.time; const flat = V(local.x / p.sc.x * 1.05, local.y / p.sc.y, local.z / p.sc.z * 1.05);
      const deep = (info.blade ? .16 : S.deep) / (this.len * girth(part, this.fat)), got = this.alive && !this.immortal ? this.body.strike(part, flat.addScaledVector(ld, info.quiet && !info.round ? -.1 : 0), ld, d, deep, S.most) : { jet: 0 }; if (info.tell) info.tell.hits = got.hits || this.inWay(part, local, ld, d, deep, S.most);
      let w = this.wounds.find(w => !w.done && w.part === part && w.p.distanceTo(local) < .12); if (!w) this.wounds.push(w = { part, p: local, rate: 0, n: ld.negate() });
      w.rate += d * .0062 * (info.blade ? 2 : 1) + got.jet; if (got.jet) { w.art = true; w.packed = false; this.say('An artery is open'); if (this.isPlayer) this.game.hud.toast('An artery is open', 3); }
      this.squirt(w, d, info); this.clutch(w, d); if (!this.alive) { this.partWith(part, local, dir, d, info, S); return S.out; } this.hurtFlesh(z, d * (limbs.has(z) ? .55 : z === 'gut' ? .8 : .85), info.owner); this.game.onHit?.(this, info.owner, z);
      this.partWith(part, local, dir, d, info, S);
    } return S.out;
  }
  // One round, one body part: armour first, then flesh and whatever bone it meets. raw: as it arrived, d: what it does inside,
  // out: how fast it leaves, in metres a second, or nothing if it stays in
  shot(p, l, ld, at, dir, dmg, kind, pen, round, v, spend, info) {
    const tell = info.tell, known = ROUNDS[round], part = p.name, o = { raw: dmg, d: dmg, out: 0, push: dmg * .12 + 1, deep: .1 + dmg * .0065, most: 0, g: null, J: 0, W: null }; let R = known; if (!R && (kind === 0 || kind === 4)) [R, v] = kind ? [ROUNDS.frag, 700] : pen <= 1.1 ? [ROUNDS.p9, 330] : pen <= 1.6 ? [ROUNDS.p44, 430] : pen <= 2.95 ? [ROUNDS.r556, 800] : pen <= 3.75 ? [ROUNDS.r762h, 860] : [ROUNDS.r127, 850];
    const g = o.g = p.attached && this.guard(part, l, ld, R, v, pen, spend) || null, L = known ? this.chord(p, at, dir) : .2, soft = known?.key === 'shot' ? .8 : 1; if (known) { o.raw = harm(joules(R, v) * .8) * soft; o.push = Math.min(14, R.m * v * 1.15 + 1.4); } o.R = R; info.L = o.L = L; if (known) { o.in = this.inside(at, p); o.on = this.inside(_v3.copy(at).addScaledVector(dir, L + .006), p); } if (tell) Object.assign(tell, { g, L, inner: o.in }); if (g?.stop) return o; const v1 = g && R ? g.v : v;
    if (!known) { if (g && R) o.d *= v1 / v; o.out = !kind && o.d > (/chest|pelvis|head/.test(part) ? 40 : 20) ? v1 * .7 : 0; o.J = kind === 0 || kind === 4 ? (o.d / 1.04) ** (1 / .57) : 0; return o; }
    const s = this.len * girth(part, this.fat), bone = part === 'head' ? .006 : pierced(part, _v3.set(l.x / p.sc.x * 1.05, l.y / p.sc.y, l.z / p.sc.z * 1.05), ld, L / s, .004).some(h => h.kind === 'bone' && h.graze < .7) ? L * .3 : -1, W = flesh(R, v1, L, bone); Object.assign(o, { d: harm(W.J) * soft, out: W.v, deep: W.deep, most: W.most, J: W.J, W, bone: bone >= 0 && (part === 'head' || W.broke) }); if (tell) Object.assign(tell, { v1, W, bone: bone > 0 && part !== 'head' }); return o;
  }
  // Is this spot inside some other part as well? Where two meet, a round goes from one to the next without coming out
  inside(at, not) { if (this.far) return false; for (const q of this.list) if (q !== not && q.attached && q.col.containsPoint(at)) return true; return false; }
  // What a round passes through, for a body somebody else looks after
  inWay(part, l, ld, d, deep, most) { const p = this.parts[part]; return pierced(part, V(l.x / p.sc.x * 1.05, l.y / p.sc.y, l.z / p.sc.z * 1.05), ld, deep, .002 + d * .00008 + Math.min(.022, most * .00013)).map(h => (h.hurt = clamp(d / 46 * (1 - h.graze * .6), 0, 1), h)); }
  // How much of this part is in the way
  chord(p, at, dir) { _r.origin.x = at.x + dir.x * .7; _r.origin.y = at.y + dir.y * .7; _r.origin.z = at.z + dir.z * .7; _r.dir.x = -dir.x; _r.dir.y = -dir.y; _r.dir.z = -dir.z; let t = p.col.castRay(_r, .7, true); if (p.neck) { const n = p.neck.castRay(_r, .7, true); if (n >= 0 && !(t >= 0 && t < n)) t = n; } return t >= 0 && t < .7 ? clamp(.7 - t, .02, .45) : .12; }
  // Nothing comes off lightly. It has its price in joules, spent in one blow (OFF in ballistics.js), and for a head they must be spent in
  // the neck. Short of that bone breaks, a skull caves in or bursts, and everything stays on. An axe has to be sent all the way through
  partWith(part, l, dir, d, info, S) {
    if (part === 'chest' && info.chop && l.y > .13 * this.k && Math.abs(l.x) < .09 * this.k) part = 'neck'; else if (part === 'chest' || part === 'pelvis' || info.blade && !info.chop) return;
    const low = part === 'head' && !info.chop ? -.088 : -.03, neck = part === 'neck' || part === 'head' && l.y < low * this.k, head = neck || part === 'head', key = neck ? 'neck' : part.replace(/[RL]$/, ''), p = this.parts[head ? 'head' : part], a = this.accum[key + part.slice(-1)] ||= { t: 0, J: 0, cut: 0 }, by = info.owner;
    if (info.chop) { if (head && !neck) return this.smash(p, l, dir, (p.crush || 0) + .5, by); a.cut += 4.6 * d / 62; if (a.cut >= THICK[key] || p.hang) this.sever(p.name, dir, by); else if (!head && a.cut > THICK[key] * .75 && Math.random() < .6) this.dangle(p.name, dir, by); else if (!head) this.smash(p, l, dir, a.cut / THICK[key] * .9, by); return; }
    if (this.game.time - a.t > .12) a.J = 0; a.t = this.game.time; const along = neck ? _v.copy(dir).applyQuaternion(_q.copy(p.q).invert()).y : 0; a.J += S.J * (head || S.bone || !S.W ? 1 : .6) * (1 - along * along); if (neck) { if (a.J >= OFF.neck) this.sever('head', dir, by); return; } if (head) { this.smash(p, l, dir, skull(a.J), by, S.out > 0 && !info.pellet ? 1 : 2); return this.chip(p, l, dir, S, info); }
    const fresh = p.hang && this.game.time - p.hangT < .12, k = a.J / OFF[key] / (fresh ? 1.7 : p.hang ? .2 : (p.crush || 0) > .9 && a.broke !== this.game.time ? .5 : 1); if (k >= 1) return k < 1.6 && !p.hang && Math.random() < .35 ? this.dangle(part, dir, by) : this.sever(part, dir, by); if (k > .8 && Math.random() < (info.pellet ? .15 : .45) && this.dangle(part, dir, by)) return; if (k > .35) { a.broke = this.game.time; this.smash(p, l, dir, (k - .15) * 1.15, by); }
  }
  // Every place on a skull remembers what has been let loose in it. A big rifle spends enough in one go, a shotgun up close with one
  // shell, anything else has to strike the same part again and again. Then that part comes away, and only that part
  chip(p, l, dir, S, info) {
    if (this.game.gore < 2 || this.immortal || !(S.J > 0)) return; const ld = V().copy(dir).applyQuaternion(_q.copy(p.q).invert()), un = v => V(v.x / p.sc.x, v.y / p.sc.y, v.z / p.sc.z).sub(heart).normalize(), sites = this.sites ||= [], through = S.out > 0 && !info.pellet;
    const add = (n, J) => { let s = sites.find(s => s.n.dot(n) > .74); if (!s) { if (sites.length > 9) sites.shift(); sites.push(s = { n: n.clone(), J: 0, last: 0, luck: rand(.86, 1.14) }); } s.n.multiplyScalar(s.J + 1).addScaledVector(n, J + 1).normalize(); s.J += J; return s; };
    const a = add(un(l), through ? S.J * .7 : S.J), b = through ? add(un(V().copy(l).addScaledVector(ld, S.L)), S.J) : null, s = b && b.J * 1.02 > a.J ? b : a, need = PIECE * s.luck; if (s.J < (s.last ? s.last * 1.55 : need)) return; s.last = s.J;
    this.bite(s.n, clamp(.027 + .024 * (s.J / need - 1) ** .75, .027, .085), dir, info.owner);
  }
  // n: which side of the head, deep: how many metres of it
  bite(n, deep, dir, by) {
    const p = this.parts.head; if (this.remote || !p.attached || this.game.gore < 2 || this.immortal) return false; const seed = Math.random() * 60000 | 0, b = this.biteLook(n, deep, dir, seed); if (!b) return false; this.game.net?.ev('bite', this.idx, ...[n.x, n.y, n.z, deep, dir.x, dir.y, dir.z].map(v => +v.toFixed(3)), seed);
    if (by) { this.dmgBy = by; this.dmgAt = this.game.time; } const B = this.body; this.wounds.push({ part: 'head', p: V().copy(heart).addScaledVector(b.n, b.c).multiply(p.sc), rate: 2.2 + b.gone * 40, n: b.n.clone(), jet: true, art: true }); for (const e of ['R', 'L']) if (this.face?.gone[e]) B.organs['eye' + e] = 0;
    if (this.alive) { B.pain = 2; this.fall(rand(4, 8)); this.say('Part of your head is gone'); B.brain(b.face ? clamp((b.gone - .022) * 14, .1, .6) : clamp((b.gone - .012) * 26, .3, 2)); if (!this.alive) this.cause = 'brain'; } return true;
  }
  biteLook(n, deep, dir, seed) {
    const p = this.parts.head, geo = p.mesh.geometry, sc = p.sc, G = this.game, mask = p.mesh.layers.mask; if (this.helm.lv && !this.remote) this.shed('helm', V().copy(dir).multiplyScalar(2.6).add({ x: 0, y: 2.6, z: 0 })); if (this.gear.hat) this.hat(false);
    const b = plan(geo, sc, n, deep, seed); if (!b) return null; const cut = clip(geo, sc, b); if (!cut) return null; const cap = opening(b, sc);
    for (const o of p.caps ||= []) clip(o.geometry, sc, b, .3); for (const o of p.bites ||= []) if (o.n.dot(b.n) > .72 && o.c > b.c) { p.caps[p.bites.indexOf(o)]?.removeFromParent(); } p.caps.push(cap); p.bites.push(b); cap.layers.mask = mask; cap.name = 'opening'; p.mesh.add(cap);
    for (const t of [...p.mesh.children]) if (t.isTear && beyond(b, _v.set(t.position.x / sc.x, t.position.y / sc.y, t.position.z / sc.z)) > -.012) t.removeFromParent(); this.face?.lose(b);
    const at = V().copy(heart).addScaledVector(b.n, b.c).multiply(sc).applyQuaternion(p.q).add(p.p), out = V().copy(b.n).applyQuaternion(p.q), way = V().copy(out).multiplyScalar(.75).addScaledVector(dir, .8).normalize(), k = clamp(b.gone / .05, .5, 1.6);
    for (const s of shards(cut, b, sc)) G.fx.shard(s.m, V().copy(s.at).applyQuaternion(p.q).add(p.p), p.q, V().copy(way).multiplyScalar(rand(1.6, 4.4) * k ** .5).add({ x: rand(-1, 1), y: rand(.5, 2.2), z: rand(-1, 1) }).add(p.v));
    G.fx.spray(at, way, 16 * k, 4.5); G.fx.gibs(at, way, 5 + 6 * k | 0); G.fx.bits(at, way, 'bone', 5 + 5 * k | 0, 3.2); G.fx.bits(at, way, 'meat', 6 + 7 * k | 0, 2.6); this.stain(p, at, .085); this.stain(this.parts.chest, at, .13); G.audio.at('bone', at, 1); G.audio.at('gore', at, 1); return b;
  }
  // ---- broken in ----
  // What something heavy and blunt does to bone. A first good swing dents a skull, a second one opens it; a boot does the same to
  // somebody already on the ground, and arms and legs come out bent
  batter(p, at, dir, dmg, by, kick) {
    const head = p.name === 'head', low = this.state === 'down', capped = head && this.helm.lv && this.helm.hp > 0; if (!p.attached || this.immortal) return;
    const f = head ? kick && low ? .34 : (dmg - 17) / 30 : p.name === 'chest' || p.name === 'pelvis' ? (dmg - 33) / 40 : kick ? low ? .2 : 0 : (dmg - 19) / 26; if (f <= .1) return; const [l] = this.into(p, at, dir); this.smash(p, l, dir, (p.crush || 0) + Math.min(.85, f) * (capped ? .5 : 1), by);
  }
  smash(p, l, dir, to, by, shot = 0) {
    const was = p.crush || 0, head = p.name === 'head', core = p.name === 'chest' || p.name === 'pelvis'; to = Math.min(1, to); if (!p.attached || this.remote || to - was < .16 && !(to >= 1 && was < .99) || this.immortal && head) return;
    this.crushLook(p, l, dir, to, shot); this.game.net?.ev('crush', this.idx, this.list.indexOf(p), ...[l.x, l.y, l.z, dir.x, dir.y, dir.z].map(v => +v.toFixed(3)), +to.toFixed(2), shot); const B = this.body; if (by) { this.dmgBy = by; this.dmgAt = this.game.time; }
    if (head) { B.knock(.3 + to * .7); if (this.alive) { B.consc *= 1 - to * .8; this.say('Your skull is cracked'); if (to > .45) this.fall(rand(3, 6)); B.brain((to - was) * (to > .7 ? 1.4 : .75)); if (!this.alive) this.cause = 'crush'; else B.why = 'crush'; } }
    else if (core) { if (p.name === 'chest') { B.holeR = Math.min(1, B.holeR + to * .7); B.holeL = Math.min(1, B.holeL + to * .5); B.organs.lungR *= 1 - to * .4; B.organs.lungL *= 1 - to * .4; if (this.alive) this.say('Ribs give way'); } B.inner += to * 1.4; B.pain = Math.min(2, B.pain + .5); if (to > .8 && this.alive) B.stop(p.name === 'chest' ? 'heart' : 'guts'); }
    else if (to > .4) { this.snap(p.zone); this.hp[p.zone] = Math.min(this.hp[p.zone], -10); if (to > .75) { let w = this.wounds.find(w => !w.done && w.part === p.name); if (!w) this.wounds.push(w = { part: p.name, p: l.clone(), rate: 0, n: this.into(p, l, dir)[1].negate() }); w.rate += 1.1; if (/hand/.test(p.name)) this.drop(p.name.slice(-1)); } }
  }
  // The same thing to look at, on every computer. shot: 1 for a round that went on out, 2 for one or a clutch of them that did not. A skull
  // cracks and opens where they came through and otherwise keeps its shape. Only what is heavy and blunt flattens it
  crushLook(p, l, dir, to, shot = 0) {
    const G = this.game, was = p.crush || 0, head = p.name === 'head', shaft = /arm|thigh|shin/.test(p.name), core = p.name === 'chest' || p.name === 'pelvis'; p.crush = Math.max(was, to); if (!G.gore) return; const full = G.gore > 1, k = (head && was > .3 ? (to - was) * 1.25 : to - was * .7) * (full ? 1 : .5) * (core ? .7 : 1), ld = V().copy(dir).applyQuaternion(_q.copy(p.q).invert()).normalize(), at = this.at(p.name, l.x, l.y, l.z);
    if (head && Math.abs(ld.y) > .75) ld.y *= .5; ld.normalize(); const r = (head ? .1 : core ? .15 : shaft ? /thigh/.test(p.name) ? .1 : .07 : .05) * this.k * (head ? 1 : girth(p.name, this.fat)), kind = head ? 0 : shaft ? 1 : 2, geo = p.mesh.geometry, spot = V().copy(l); if (shaft) spot.y = clamp(spot.y, -.09 * this.k, .07 * this.k); const b = blow(spot, ld, k, r, kind), open = full && to > .62; if (head && shot) b.soft = .04 + .12 * to * to;
    const move = o => { for (const t of o.children) if (t.isTear) squash(t.position, b); }; move(p.mesh); crush(geo, b, (full ? open ? 1 : .45 : .15) * (b.soft ? .1 : 1)); if (!full || !open) bruise(geo, skin(geo, V().copy(spot).addScaledVector(ld, -.3), ld) || spot, ld, r * .7, .8);
    const gear = head ? this.gear.helm || this.gear.hat : p.name === 'chest' ? this.gear.vest : null; if (gear) { move(gear); crush(gear.geometry, head ? { ...b, r: r * 1.12 } : b, 0); if (head) for (const o of gear.children) if (!o.isTear && k > .3 && !b.soft) o.visible = false; }
    if (head && this.face) { const s = this.k; this.face.caved({ ...b, p: V(b.p.x / p.sc.x, b.p.y / p.sc.y, b.p.z / p.sc.z), r: r / s * .98, u0: b.u0 / s, red: open && !b.soft }); }
    if (open && !(core && gear) && !(b.soft && (shot === 1 || p.burst))) { if (b.soft) p.burst = true; const P = skin(geo, V().copy(spot).addScaledVector(b.d, -.3), b.d); if (P) { const two = /farm|shin/.test(p.name), t = tear(b.soft ? 'skull' : head || core ? 'cave' : shaft ? two ? 'break2' : 'break1' : 'break', V().copy(P).addScaledVector(b.d, r * .04), V().copy(b.d).negate(), r * (b.soft ? .3 : head ? .56 : core ? .4 : shaft ? .62 : .55), shaft ? .12 * Math.sin(p.name.length + spot.y * 99) : (p.tears || 0) * 2.4 + p.name.length, 1, geo, (p.tears = (p.tears || 0) + 1) + p.name.length); if (head) t.layers.mask = p.mesh.layers.mask; p.mesh.add(t); } }
    G.audio.at('bone', at, head ? 1 : .8); if (to > .5) G.audio.at('gore', at, .8); G.fx.blood(at, V().copy(dir).negate(), full ? 8 + to * 16 : 5, 2.6); if (open) { G.fx.gibs(at, dir, head ? 6 : 3); this.stain(p, at, .1 + to * .05); if (p.parent) this.stain(p.parent, at, .1); }
  }
  into(p, at, dir) { const inv = Q().copy(p.body.rotation()).invert(); return [V().copy(at).sub(p.body.translation()).applyQuaternion(inv), V().copy(dir).applyQuaternion(inv)]; }
  armorLook(g, l, ld, at, dir, dmg, stop) {
    const fx = this.game.fx, m = this.gear[g.slot]; (this[g.slot].marks ||= []).push([g.x, g.y, g.z]); if (this[g.slot].marks.length > 12) this[g.slot].marks.shift(); fx.puff(at, dir, 4, '#9a968a'); if (g.mm || g.slot === 'helm') { fx.impact(at, V().copy(dir).negate(), 'metal', dir, false); this.game.audio.at('ping', at, .9); } else this.game.audio.at('thunk', at, .7);
    if (!m || (m.holes = (m.holes || 0) + 1) > 12) return; const P = skin(m.geometry, V().copy(l).addScaledVector(ld, -.3), ld); if (!P) return; scorch(m.geometry, P, ld, .02 + dmg * .00025, stop ? .006 : .012); const t = tear('plate', V().copy(P).addScaledVector(ld, stop ? .003 : .007), V().copy(ld).negate(), .011 + dmg * .0001, m.holes); if (g.slot === 'helm') t.layers.mask = m.layers.mask; m.add(t);
  }
  // What a hit leaves behind on the body, in the sizes the sums give (holeIn, holeOut and cavity in ballistics.js).
  // kind: 0 bullet, 1 blade, 2 axe, 3 blunt, 4 splinters from a blast
  wreck(part, l, ld, dmg, kind, at, dir, S = {}) {
    const G = this.game, full = G.gore > 1, p = this.parts[part], geo = p.mesh.geometry, head = part === 'head', torso = part === 'chest' || part === 'pelvis', { W, R, L } = S; if (!G.gore) return;
    if (W?.v && !S.on) { const e = V().copy(at).addScaledVector(dir, L + .01), s = spatter(W.e); G.fx.spray(e, dir, s.n, s.v); if (S.bone && full) G.fx.bits(e, dir, 'bone', 2 + Math.min(7, W.e * .05), s.v * .8); } else if (kind === 0 && S.out && !W) G.fx.spray(V().copy(at).addScaledVector(dir, .12), dir, 9, 5);
    if ((p.tears = (p.tears || 0) + 1) > 18) return; const P = skin(geo, V().copy(l).addScaledVector(ld, -.32), ld); if (!P) return;
    const limb = /arm|thigh|shin/.test(part), put = (kind, q, n, size, stretch, spin = limb && kind !== 'entry' && kind !== 'slash' ? (p.tears % 2) * Math.PI + .25 * Math.sin(p.tears * 7) : p.tears * 2.4 + part.length) => { const t = tear(kind, q, n, size, spin, stretch, geo, p.tears + part.length); if (head) t.layers.mask = p.mesh.layers.mask; p.mesh.add(t); }, round = q => V(q.x, torso ? q.y * .15 : 0, q.z).normalize(), cave = (q, d, r, h, o) => { h *= 1 / (1 + (p.caved || 0) * 22); p.caved = (p.caved || 0) + Math.abs(h); dent(geo, q, d, r, h, o); if (head && this.face) this.face.struck(V(q.x / p.sc.x, q.y / p.sc.y, q.z / p.sc.z), d, r / this.k, h / this.k, true); }, out = V().copy(ld).negate().lerp(round(P), .45).normalize();
    if (kind === 1 || kind === 2) { const big = kind === 2; if (full) cave(P, ld, big ? .05 : .026, big ? .016 : .005); put('slash', V().copy(P).addScaledVector(ld, big ? .008 : .002), out, big ? .055 : .03); return; }
    if (kind === 3) { cave(P, ld, .05, full ? .008 : .004, { core: [.16, .02, .025], rim: [.11, .03, .05] }); if (full) put('slash', P, out, .034); return; }
    const r = Math.max(.0058, holeIn(R || ROUNDS.p9) * .00082); if (kind === 4) { if (S.in) return; scorch(geo, P, ld, .02, .002); put('entry', P, out, r); return; } if (!full) return void (S.in || put('entry', P, out, r));
    const cav = W ? Math.max(...W.cm.map(cavity)) : 50 + dmg, wide = Math.min(.07, .012 + cav * .00017), h = (head ? .0035 : .003) + cav * .00004; // the whole place swells and tears with the hollow the round threw open
    if (!S.in) { const hi = h * (head ? .4 : .7), cos = clamp(-out.dot(ld), .5, 1), q = _q.setFromUnitVectors(_v2.set(0, 0, 1), out).invert(), t = _v.copy(ld).applyQuaternion(q); cave(P, ld, wide * (head ? .55 : .8), hi); put('entry', V().copy(P).addScaledVector(ld, hi * .72), out, r * 1.15, 1 / cos, Math.atan2(t.y, t.x)); } // struck at a slant, the hole is longer than it is wide
    if (!(W ? W.v : S.out) || S.on) return; const E = skin(geo, V().copy(l).addScaledVector(ld, .4), V().copy(ld).negate()); if (!E || E.distanceTo(P) < .02) return; // out the other side, taking more with it
    const back = V().copy(ld).negate(), eo = V().copy(ld).lerp(round(E), .45).normalize(), er = clamp((W ? holeOut(R, W) : 22) * .00068, .0075, .07); if (head && er > .012) cave(E, back, er * 2.2, h * .8); else cave(E, ld, er * 2.3, h * .5);
    const low = part === 'pelvis' || part === 'chest' && E.y < -.09 * this.k; put(er < .0115 ? S.bone && limb ? /farm|shin/.test(part) ? 'bone2' : 'bone1' : 'slit' : head ? 'skull' : torso ? low ? 'belly' : 'trunk' : limb ? S.bone ? /farm|shin/.test(part) ? 'bone2' : 'bone1' : 'limb' : 'exit', head ? V().copy(E).addScaledVector(er > .012 ? back : ld, h * (er > .012 ? .8 : .45)) : V().copy(E).addScaledVector(ld, h * .45), eo, er); this.stain(p, V().copy(at).addScaledVector(dir, P.distanceTo(E)), .05 + er * 2.6);
  }
  hurtFlesh(z, d, by) { const B = this.body, p = B.pain, k = B.conc; this.hurt(z, d, by); B.pain = Math.max(p, B.pain - d * .009); B.conc = Math.max(k, Math.min(1, k + (z === 'head' ? d * .012 : 0))); }
  // The visible half of a hit, for a body somebody else is running
  hitLook(part, at, dir, dmg, by, kind = 0, pen = 1, round, v, info = {}) {
    const p = this.parts[part], fx = this.game.fx, [local, ld] = this.into(p, at, dir), S = this.shot(p, local, ld, at, dir, dmg, kind, pen, round, v, false, info), g = S.g; dmg = S.d; if (info.tell && !g?.stop) info.tell.hits = this.inWay(part, local, ld, dmg, S.deep / (this.len * girth(part, this.fat)), S.most); if (this.face) this.face.wince = Math.min(1, .5 + dmg * .012); this.game.onHit?.(this, by);
    if (g) { this.armorLook(g, local, ld, at, dir, dmg, g.stop); if (g.stop) return 'stop'; }
    if (!S.in) fx.blood(at, V().copy(dir).negate(), S.W ? 3 + cavity(S.W.cm[0]) * .05 : 5 + dmg * .12, S.W ? 1.5 : 2.2); this.stain(p, at, .035 + dmg * .0005); if (S.out && kind !== 1) this.stain(p, V().copy(at).addScaledVector(dir, this.chord(p, at, dir)), .055 + dmg * .0007); this.wreck(part, local, ld, dmg, kind, at, dir, S);
    if (p.attached && !this.wounds.some(w => w.part === part && w.p.distanceTo(local) < .12)) { const w = { part, p: local, rate: dmg * .008, n: ld.negate() }; this.wounds.push(w); this.squirt(w, dmg, { blade: kind === 1 }); } return S.out;
  }
  // Fists leave bruises and black eyes, a steel pipe leaves a dent
  bluntLook(part, at, dir, dmg) {
    const p = this.parts[part], [l, ld] = this.into(p, at, dir), G = this.game; if (this.face) this.face.wince = Math.min(1, .5 + dmg * .03); if (part === 'head' && dmg > 8) G.fx.blood(at, dir, 5, 2); if (!G.gore) return;
    if (part === 'head' && dmg > 20) this.wreck(part, l, ld, dmg, 3, at, dir); const P = skin(p.mesh.geometry, V().copy(l).addScaledVector(ld, -.3), ld); if (!P) return; bruise(p.mesh.geometry, P, ld, .03 + dmg * .0008, clamp(dmg / 18, .3, 1)); if (part === 'head' && this.face) this.face.struck(V(P.x / p.sc.x, P.y / p.sc.y, P.z / p.sc.z), ld, .03, -.001, false, dmg * .03);
  }
  // Blood soaks into whatever is worn there, and into the sleeve or the trouser leg next to it (soak.js)
  stain(p, at, r, k = 1) { if (this.game.gore && !(this.far && this.game.chars.length > 14 && Math.random() < .5)) mark(this, p, at, r, k); }
  sever(part, dir, by) { if (this.far) this.real();
    const p = this.parts[part]; if (!p.attached || !p.joint || this.immortal && part === 'head' || this.game.gore < 2) return false;
    this.game.phys.world.removeImpulseJoint(p.joint, true); p.joint = null; this.severLook(p, dir);
    this.game.audio.at('gore', p.p, 1); p.body.applyImpulse(V().copy(dir).multiplyScalar(p.mass * 3).add({ x: 0, y: p.mass * 1.6, z: 0 }), true);
    if (limbs.has(p.zone)) this.snap(p.zone); this.hp[p.zone] = Math.min(this.hp[p.zone], -20); this.body.pain = Math.min(2, this.body.pain + .5);
    if (part === 'head') { this.parts.chest.body.applyTorqueImpulse({ x: rand(-1, 1), y: rand(-1, 1), z: 0 }, true); if (this.alive && !this.remote) { this.body.behead(); this.fall(1e9); this.tone = 0; for (const s of ['R', 'L']) this.drop(s); this.aid = null; if (this.isPlayer) this.game.hud.quiet(); } } else if (p.zone[0] === 'l') this.balance = 0;
    this.say(`You lost your ${ZONE_NAME[p.zone]}`); return true;
  }
  // Nearly off. The bone is gone and so is the muscle: what is left is a strip of skin and a few sinews, and the limb swings from it.
  // Another hit, or a good pull, has it off
  dangle(part, dir, by) { if (this.far) this.real();
    const p = this.parts[part]; if (!p.attached || !p.joint || p.hang || !p.parent || part === 'head' || part === 'chest' || this.game.gore < 2) return false; const W = this.game.phys.world;
    if (by) { this.dmgBy = by; this.dmgAt = this.game.time; } W.removeImpulseJoint(p.joint, true); this.dangleLook(p, dir); p.joint = W.createImpulseJoint(RAPIER.JointData.spherical(p.a1, p.a2), p.parent.body, p.body, true); p.joint.setContactsEnabled(false);
    this.shove(); p.body.applyImpulse(V().copy(dir).multiplyScalar(p.mass * 1.4), true); this.game.net?.ev('hang', this.idx, this.list.indexOf(p), ...dir.toArray().map(v => +v.toFixed(2))); this.snap(p.zone); this.hp[p.zone] = Math.min(this.hp[p.zone], -20); this.body.pain = Math.min(2, this.body.pain + .5); if (p.zone[0] === 'l') this.balance = 0; this.say(`Your ${ZONE_NAME[p.zone]} is hanging by a thread`); return true;
  }
  dangleLook(p, dir) {
    const part = p.name, i = this.list.indexOf(p.parent), J = V().copy(p.parent.rest).add(p.a1), limp = q => { q.limp = true; q.kids.forEach(k => k.attached && limp(k)); }; this.ends(p); p.hang = this.hung = true; p.hangT = this.game.time; limp(p); for (const s of ['R', 'L']) if (this.parts['hand' + s].limp) this.drop(s);
    const m = strap(RAD[part.replace(/[RL]$/, '')] * this.k * 1.05 * girth(part, this.fat), J, i, this.list.indexOf(p), this.look.seed % 97 + i); m.bind(this.skeleton, new THREE.Matrix4()); this.root.add(m); p.strap = m; p.end = p.a2.clone(); p.a2.y += (/hand|foot/.test(part) ? .022 : .034) * this.k;
    const at = this.at(p.parent.name, p.a1.x, p.a1.y, p.a1.z); this.wounds.push({ part: p.parent.name, p: p.a1.clone(), rate: /hand|foot/.test(part) ? 1.2 : 3.4, n: V().copy(p.a1).normalize(), jet: true, art: true }); this.game.fx.blood(at, V().copy(dir), 20, 3.4); this.game.fx.gibs(at, dir, 3); this.stain(p.parent, at, .15); this.stain(p, at, .13); this.game.audio.at('bone', at, .9); this.game.audio.at('gore', at, .8);
  }
  // Both sides of where it came apart
  ends(p) {
    const part = p.name, kind = part.replace(/[RL]$/, ''); for (const [q, l, u] of [[p, p.a2, true], [p.parent, p.a1, false]]) { const m = stump(RAD[kind], u !== (part === 'head'), kind); m.position.copy(l); m.scale.setScalar(this.k * 1.05 * girth(q.name, this.fat)); if (part.endsWith('L')) m.scale.x *= -1; q.mesh.add(m); }
    unjoin(p.mesh.geometry, p.parent.name); unjoin(p.parent.mesh.geometry, part); const s = part === 'head' ? -1 : 1, R = RAD[kind] * this.k * 2.1; trim(p.mesh.geometry, p.a2, s, R); if (!/uarm|thigh/.test(kind)) trim(p.parent.mesh.geometry, p.a1, -s, R);
  }
  severLook(p, dir) {
    const part = p.name;
    const off = q => { q.attached = false; q.col.setCollisionGroups(grp(SMALL, 0xffff & ~HULL)); q.neck?.setCollisionGroups(grp(SMALL, 0xffff & ~HULL)); q.col.setFriction(.9); q.kids.forEach(k => k.attached && off(k)); }; off(p);
    for (const s of ['R', 'L']) if (!this.parts['hand' + s].attached) this.drop(s);
    const at = this.at(p.parent.name, p.a1.x, p.a1.y, p.a1.z);
    this.wounds.push({ part: p.parent.name, p: p.a1.clone(), rate: part === 'head' ? 9 : /hand|foot/.test(part) ? 1.6 : 4.6, n: V().copy(p.a1).normalize(), jet: true, art: true }); this.wounds = this.wounds.filter(w => this.parts[w.part].attached);
    this.game.fx.blood(at, V().copy(dir), 26, 4); this.game.fx.gibs(at, dir, 5); this.stain(p.parent, at, .16); this.stain(p, at, .14);
    if (!p.hang) this.ends(p); else { p.strap.removeFromParent(); p.strap.geometry.dispose(); p.strap = null; p.a2.copy(p.end); p.hang = false; } this.severed.add(part);
  }
  die(cause) { if (this.far) this.real();
    if (!this.alive || this.immortal || this.remote) return; this.alive = false; this.cause = cause; this.deadT = this.t; this.aid = null; this.limpOn = false; this.fade = .7;
    this.fall(1e9); if (cause === 'brain' || cause === 'head' || cause === 'neck' || cause === 'crush' || cause === 'stem') this.tone = 0; for (const s of ['R', 'L']) this.drop(s); if (this.body.awake && !this.body.cut && !['head', 'brain', 'neck', 'crush'].includes(cause)) this.game.voice(this, 'death'); this.body.awake = false; this.game.onDeath(this, this.dmgBy);
  }
  // Small things a body does by itself
  nature(dt) {
    const G = this.game, B = this.body, chest = this.parts.chest; if (this.far || !dt) return; const near = chest.p.distanceTo(G.cam.position) < 30; if (near) linen(this, dt);
    if ((this.restT = (this.restT || 0) - dt) < 0) { this.restT = .16; const g = this.gun; this.rest = !!g && !g.def.melee && !g.def.tool && this.adsV > .5 && this.vel.lengthSq() < .4 && this.propped(g); }
    if (this.awakeWas && !B.awake && !B.cut && B.para < 2 && B.organs.stem > .4 && B.conc > .45 && !this.remote && Math.random() < .6) this.stiff = rand(1.6, 4); this.awakeWas = B.awake; // knocked out by a blow to the head, the arms go stiff for some seconds
    this.stiff = Math.max(0, (this.stiff || 0) - dt);
    if (this.alive && B.arrest && !B.cut && B.para < 2 && B.organs.stem > .2 && B.organs.brain > .15 && !this.remote) { if ((this.gaspT = (this.gaspT ?? rand(2, 4)) - dt) < 0) { this.gaspT = rand(4, 8); chest.w.addScaledVector(V(1, 0, 0).applyQuaternion(chest.q), 2.2); this.parts.head.w.addScaledVector(V(1, 0, 0).applyQuaternion(this.parts.head.q), 3); chest.dirty = this.parts.head.dirty = true; chest.body.wakeUp(); if (this.face) this.face.talk = .8; G.audio.at('voice', this.eye, .3, { kind: 'gasp', pitch: (this.voicePitch || 1) * .85 }); } } else this.gaspT = undefined; // no pulse, and still a breath now and then. It is not breathing
    if (near && G.air.T < 11 && this.alive && !B.arrest && B.breath > .15 && this.parts.head.attached && (this.fogT = (this.fogT ?? rand(3)) - dt) < 0) { const n = B.rr || 14; this.fogT = 60 / clamp(n + (1 - (this.puff ?? 1)) * 22, 8, 44); const o = this.at('head', 0, -.055, -.13), k = clamp((11 - G.air.T) / 9, .25, 1) * (this.isPlayer ? .55 : 1); for (let i = 0; i < 3; i++) G.fx.particle(o, V().copy(this.fwd).multiplyScalar(rand(.35, .8)).add({ x: this.vel.x + rand(-.08, .08), y: rand(-.08, .05), z: this.vel.z + rand(-.08, .08) }), .03, rand(.14, .3), rand(.7, 1.4), '#c9ced2', .13 * k, 1.8, .12); }
    if (near && this.state === 'down' && G.gore && this.wounds.length && (this.dragT = (this.dragT || 0) - dt) < 0) { this.dragT = .1; const w = this.wounds.find(w => !w.done && w.rate > .5 && !/arm|hand/.test(w.part)); if (w) { const p = this.at(w.part, w.p.x, w.p.y, w.p.z, V()), was = this.dragAt; if (!was || was.distanceTo(p) > .8) this.dragAt = p; else if (was.distanceTo(p) > .2) { const h = G.phys.cast(p, { x: 0, y: -1, z: 0 }, .4, STATIC); this.dragAt = p; if (h && h.n.y > .6) G.fx.smear(V(p.x, p.y - h.t, p.z), h.n, V().subVectors(p, was).normalize(), rand(.2, .3)); } } }
  }
  vitals(dt) {
    const B = this.body; if (this.alive && !this.immortal) { const was = B.awake; B.tick(dt); this.bleeding = B.out; if (was && !B.awake && this.alive) this.say('You pass out'); }
    else { this.bleeding = 0; for (const w of this.wounds) if (!w.done) this.bleeding += w.rate * (this.alive ? 1 : .5); }
    this.leak(dt, this.bleeding); if (this.aid) this.aidStep(dt); const O = B.organs; if (this.conscious && Math.min(O.lungR, O.lungL, O.trachea, O.stomach) < .72 && (this.coughT = (this.coughT ?? 2) - dt) < 0) { this.coughT = rand(2.5, 6); this.cough(); this.game.net?.ev('cough', this.idx); }
    if (B.felt > .7 && this.conscious && Math.random() < dt * .09) this.game.voice(this, 'pain');
  }
  cough() { // blood that went down the wrong way
    const f = this.face; if (f) { f.mouthBlood = Math.min(1, f.mouthBlood + .5); f.talk = .8; f.wince = .7; } if (!this.game.gore) return; const at = this.pt('head', 0, -.055, -.11); this.game.fx.blood(at, V(0, -.1, -1).applyQuaternion(this.parts.head.q), 6, 1.6); this.stain(this.parts.head, this.pt('head', .004, -.075, -.1), .032); if (!this.remote) { this.parts.chest.w.addScaledVector(V(1, 0, 0).applyQuaternion(this.aimQ), -1.6); this.parts.head.w.addScaledVector(V(1, 0, 0).applyQuaternion(this.aimQ), -2); }
  }
  // What the face has to go on
  get mood01() {
    if (this.remote) return this.ex || CALM; const B = this.body, h = this.hands, work = Math.max(this.sprintV * .55, h.R.grab || h.L.grab ? .6 : 0, this.gun?.sw !== undefined ? .9 : 0, this.game.time - (this.lastShot ?? -9) < .4 ? .5 : 0, h.R.jab > 0 || h.L.jab > 0 ? .7 : 0, this.kickT > 0 ? .7 : 0);
    return { pain: clamp(B.felt * 1.1, 0, 1), fear: clamp((this.surrender || this.cuffed ? .75 : 0) + this.fearOf + B.adren * .3 + (this.bot?.hot > 0 && !this.gun ? .5 : 0) + clamp((78 - B.o2) / 40, 0, .7), 0, 1), effort: work, daze: clamp(B.conc * .8 + (1 - B.consc) * .8, 0, 1) };
  }
  // ---- first aid ----
  startAid(key, who = this) {
    if (this.aid || this.acts.length || !who?.alive || !(this.state === 'up' && this.active || this.armsLive)) return false; if (!this.handOk('R') && !this.handOk('L')) { this.say('You have no working hand'); return false; }
    if (!(this.med[key] > 0) && key !== 'cpr') { this.say(`No ${MED[key].name.toLowerCase()} left`); return false; } if (key === 'cpr' && who === this) return false;
    this.auto = false; this.ctl.ads = false; this.aid = { key, who, t: .001, dur: MED[key].t * (this.handOk('R') && this.handOk('L') ? 1 : 1.7) }; this.game.audio.at('cloth', this.eye, .5); return true;
  }
  autoAid(who = this) { if (who.remote) { this.game.askVitals(who, true); return true; } const k = who.body.best(this.med); if (!k) { this.say(who === this ? 'Nothing you can treat' : `Nothing you can do for ${who.name}`); return false; } return this.startAid(k, who); }
  aidStep(dt) {
    const a = this.aid, w = a.who; if (!w.alive || !(this.state === 'up' && this.active || this.armsLive) || this.acts.length || w !== this && w.pos().distanceTo(this.pos()) > 2.1) { this.aid = null; return; }
    a.t += dt; if (a.t < a.dur) return; this.aid = null; if (a.key !== 'cpr') this.med[a.key]--; this.game.audio.at('tape', w.pos(), .7);
    if (w.remote) this.game.net?.ev('treat', w.idx, a.key, this.idx); else w.treat(a.key, this); if (a.key === 'cpr' && (w.remote ? w.vit?.pack[1] < 5 : w.body.arrest)) this.startAid('cpr', w); // keep pressing until told otherwise
  }
  treat(key, by) { const t = this.body.use(key), G = this.game; this.say(t || 'That did nothing'); if (by?.remote) G.net?.vitals(this, by); if (by && by !== this) G.tell(by, t ? `${this.name}: ${t[0].toLowerCase()}${t.slice(1)}` : `That did nothing for ${this.name}`); if (key === 'cpr') { const d = V(0, -1.4, 0); this.parts.chest.body.applyImpulse(d.multiplyScalar(9), true); } }
  strap(z, wood) { // tourniquet high on the limb, or two slats and tape
    const n = (z[0] === 'a' ? wood ? 'farm' : 'uarm' : wood ? 'shin' : 'thigh') + z.slice(-1), p = this.parts[n]; if (!p.attached) return; const arm = z[0] === 'a', r = (arm ? .062 : .09) * this.k * girth(n, this.fat);
    const add = (g, m) => { const o = new THREE.Mesh(g, m); p.mesh.add(o); return o; }; if (!wood) { add(new THREE.CylinderGeometry(r, r * .97, .035, 12, 1, true), strapMat()).position.y = arm ? .05 : .1; add(new THREE.BoxGeometry(.012, .012, .09), bandMat()).position.set(r * (z.endsWith('R') ? 1 : -1), arm ? .05 : .1, 0); return; }
    for (const x of [-1, 1]) add(new THREE.BoxGeometry(.012, .3, .04), slatMat()).position.set(x * r * .82, 0, 0); for (const y of [-.1, 0, .1]) add(new THREE.CylinderGeometry(r * .9, r * .9, .025, 12, 1, true), bandMat()).position.y = y;
  }
  leak(dt, rate) {
    if (!(rate > .04) || !this.game.gore || this.blood <= 6) return; const G = this.game, fx = G.fx, full = G.gore > 1 ? 1 : .5;
    if (!this.alive && !this.remote) this.blood = Math.max(5, this.blood - rate * dt);
    const beating = this.alive && (!this.body.arrest || this.body.outT < 3) || this.t - (this.deadT ?? this.t) < 4, near = this.eye.distanceTo(G.cam.position) < 45, hz = clamp((this.body.pulse || 90) / 60, .7, 3); this.beat = (this.beat + dt * hz) % 1;
    // Pressure in an artery over one heartbeat: a hard push, a dip, and a smaller second push
    const b = this.beat, sys = Math.exp(-(((b - .16) / .1) ** 2)) + .34 * Math.exp(-(((b - .44) / .1) ** 2)), fade = this.alive ? 1 : clamp(1 - (this.t - this.deadT) / 4, 0, 1), press = (this.alive && !this.remote ? clamp((this.body.sys - 20) / 95, .12, 1.25) : clamp(this.blood / 80, .3, 1)) * fade;
    if (near && beating) for (const w of this.wounds) if (!w.done) {
      const art = w.art && !w.packed && w.flow !== 0; w.sq = Math.max(0, (w.sq || 0) - dt); if (!art && !w.sq) continue;
      const k = (art ? (w.jet ? 1.25 : 1) : .62 * (w.sqP || .6) * Math.min(1, w.sq)) * press * (w.held ? .16 : 1); w.em = (w.em || 0) + dt * full * (art ? 170 : 95) * (.05 + sys) * Math.min(1, k + .1); if (w.em < 1) continue;
      const at = this.at(w.part, w.p.x, w.p.y, w.p.z), n = this.wayOut(w, _v2), v0 = (.35 + 3.1 * sys) * k, wob = this.t * 3 + w.p.x * 40; for (; w.em >= 1; w.em--) fx.jet(at, n, v0, this.parts[w.part].v, wob, art && w.jet ? 1.3 : 1, w);
    }
    this.drip -= dt * Math.min(9, 1.1 + rate * 4);
    if (this.drip <= 0) {
      this.drip = rand(.7, 1.2); const live = this.wounds.filter(w => !w.done && w.flow !== 0), w = live[(Math.random() * live.length) | 0]; if (!w) return; const at = this.at(w.part, w.p.x, w.p.y, w.p.z), p = this.parts[w.part];
      fx.drop(at, V(rand(-.3, .3), 0, rand(-.3, .3)).add(this.vel), w.rate * 3); this.stain(p, at, Math.min(w.rate > .5 ? .27 : .15, .045 + (w.soak = (w.soak || 0) + .0045)), .95);
      if (this.state === 'down' && this.vel2() < .6) fx.pool(at, Math.min(.95, .16 + (w.pool = (w.pool || 0) + .035 * Math.min(2, w.rate * 3))), w);
    }
    if (near && (this.runT = (this.runT || 0) - dt) <= 0) { this.runT = .16; this.trickle(); }
  }
  // Blood finds its way down the body, from the wound over the belt and along the leg
  trickle() {
    const L = this.wounds.filter(w => !w.done && w.rate > .1 && (w.run || 0) < 26 * Math.min(1, w.rate + .35)); if (!L.length) return; const w = L[(Math.random() * L.length) | 0]; w.run = (w.run || 0) + 1; const T = w.tr ||= { part: w.part, p: w.p.clone() }; let p = this.parts[T.part]; if (!p.attached) { w.run = 99; return; }
    T.p.addScaledVector(_v.set(rand(-.25, .25), -1, rand(-.25, .25)).applyQuaternion(_q.copy(p.q).invert()), .026 * this.k); const end = { chest: .19, pelvis: .1, head: .13, hand: .08, foot: .05 }[T.part.replace(/[RL]$/, '')] || .15;
    if (T.p.y < -end * this.k) { const sd = T.p.x > 0 ? 'R' : 'L', nx = T.part === 'head' ? 'chest' : T.part === 'chest' ? 'pelvis' : T.part === 'pelvis' ? 'thigh' + sd : p.kids[0]?.name; if (!nx || !this.parts[nx].attached) { fx1(this, T); w.run = 99; return; } const q = this.parts[nx]; T.p.copy(this.at(T.part, T.p.x, T.p.y, T.p.z, _v2)).sub(q.p).applyQuaternion(_q.copy(q.q).invert()); T.part = nx; p = q; }
    this.stain(p, this.at(T.part, T.p.x, T.p.y, T.p.z, _v2), .03 + Math.min(.03, w.rate * .012));
  }
  vel2() { return this.parts.chest.v.length(); }
  worst() { let b = null; for (const w of this.wounds) if (!w.done && !this.body.tq[limbOf(w.part)] && (!b || w.rate > b.rate)) b = w; return b; }
  // ---- reflexes ----
  flinch(k, dir) { if (!this.alive || this.remote) return; k *= this.isPlayer ? .55 : 1; if (k <= this.jolt) return; this.jolt = Math.min(1, k); this.joltHold = .05 + k * .12; if (dir) this.joltS = dir.x * Math.cos(this.yaw) - dir.z * Math.sin(this.yaw) > 0 ? -1 : 1; }
  // A round has just gone by, k is how close (0 to 1)
  pressed(k, b, dx, dz) {
    if (this.remote || !this.alive) return; const g = b.def.pellets ? .35 : 1; this.supp = Math.min(1.6, this.supp + (.035 + .125 * k) * g); this.suppT = .7; if (Math.random() < .35 + k * .8) this.flinch((.2 + .55 * k) * g, V(-dx, 0, -dz)); this.body.adren = Math.min(1, this.body.adren + .03 * g); this.bot?.underFire(b.owner, k);
  }
  // Hands go to a wound by themselves, but not at once: it takes a moment before it is felt
  clutch(w, d) {
    if (!this.alive || this.remote || d < 9 || this.immortal || !this.conscious || this.surrender || this.cuffed || this.brace && this.brace.on && this.brace.w.rate > w.rate * 1.4) return;
    this.next = { w, wait: rand(.28, .75), keep: (this.isPlayer ? rand(1.3, 2.2) : rand(2.2, 4.6)) + Math.min(3, w.rate * 1.2) };
  }
  startBrace({ w, keep }) {
    if (w.done || !this.parts[w.part].attached) return; const arm = /arm|hand/.test(w.part) ? w.part.slice(-1) : null, G = this.gun, can = s => s !== arm && this.handOk(s) && !this.hands[s].item && !this.hands[s].act && !this.hands[s].reaching, hand = G ? can(other(G.hand)) ? other(G.hand) : null : ['R', 'L'].filter(can).sort((a, b) => side(a) * w.p.x < side(b) * w.p.x ? 1 : -1)[0] || null;
    this.brace = { w, hand, keep, t: 0, on: w.part, low: /thigh|shin|foot/.test(w.part), side: Math.sign(w.p.x) || (w.part.endsWith('L') ? -1 : w.part.endsWith('R') ? 1 : 0) };
  }
  letWound() { if (this.brace) { this.brace.w.held = false; this.brace = null; } this.next = null; }
  holdSpot(out) { // the wound, or as close to it as an arm can get. Returns the way the skin faces there
    const w = this.brace.w; let part = w.part, p = w.p; const n = V(w.p.x, 0, w.p.z); if (/shin|foot/.test(part)) { part = 'thigh' + part.slice(-1); p = _v2.set(0, -.12 * this.k, -.07 * this.k); n.set(0, 0, -1); } if (n.lengthSq() < 1e-5) n.set(0, 0, -1); const z = p.z > .03 && !/arm|farm/.test(part) ? .02 : p.z; if (z !== p.z) n.z = Math.min(n.z, 0); // nobody reaches the middle of their own back
    this.at(part, p.x, p.y, z, out); return n.normalize().applyQuaternion(this.parts[part].q);
  }
  reflexes(dt) {
    this.supp = Math.max(0, this.supp - dt * ((this.suppT = (this.suppT || 0) - dt) > 0 ? 0 : .2)); if ((this.joltHold = (this.joltHold || 0) - dt) <= 0) this.jolt = Math.max(0, this.jolt - dt * 2.7);
    if (this.next && (this.next.wait -= dt) <= 0) { const n = this.next; this.next = null; if (this.conscious && !this.surrender && !this.cuffed) this.startBrace(n); }
    const B = this.brace; if (B) { B.t += dt; const h = B.hand && this.hands[B.hand]; if (B.t > B.keep || B.w.done || !this.conscious || this.surrender || this.cuffed || !this.parts[B.on].attached || this.aid || h && (h.item || h.act || h.reaching || !this.handOk(B.hand)) || this.isPlayer && (this.acts.length || this.sprintV > .5)) this.letWound(); else if (B.hand) { const near = B.t > .35 && this.parts['hand' + B.hand].p.distanceTo(this.at(B.on, B.w.p.x, B.w.p.y, B.w.p.z, _v)) < .17; B.w.held = near; if (near && !B.red) { B.red = true; const hd = this.parts['hand' + B.hand]; this.stain(hd, hd.p, .09); } } }
    this.hunch = lerp(this.hunch, this.brace && this.state === 'up' ? this.isPlayer ? .5 : 1 : 0, 1 - Math.exp(-dt * 5));
    // Running with a pack, a plate and a rifle does not go on for ever
    const load = this.load / this.kg * .11, hurt = 1 - Math.min(this.body.organs.lungR, this.body.organs.lungL) + this.body.ribs * .4 + (1 - this.body.organs.diaph) * .5; this.puff = clamp((this.puff ?? 1) - dt * (this.sprintV > .5 ? .03 + load + hurt * .05 - Math.min(.02, this.body.adren * .03) : this.vel.lengthSq() > 1.4 ? -.032 : -.07), 0, 1);
    // Holding your breath: a few steady seconds, then it is worse than before
    const hold = this.isPlayer && this.ctl.breath && this.adsV > .6 && !this.winded; this.wind = clamp(this.wind + dt * (hold ? -.2 : .16), 0, 1); if (this.wind <= 0) this.winded = true; else if (this.wind > .5) this.winded = false; this.steady = lerp(this.steady, hold ? 1 : this.rest ? .6 : 0, 1 - Math.exp(-dt * 5));
  }
  // Fresh wounds spit under pressure before they settle down to a steady flow
  squirt(w, d, info) { if (d < 9) return; w.sq = Math.min(3.4, .9 + d * .024); w.sqP = clamp(.45 + d * .009, .5, 1.25) * (/head|chest|pelvis/.test(w.part) ? 1 : .85) * (info.blade ? .8 : 1); w.run = 0; w.runT = .3; }
  // Which way blood leaves this wound: outwards, and a little to one side
  wayOut(w, out) { const n = out.copy(w.n); if (n.z > .2 && /chest|pelvis/.test(w.part)) n.z *= .6; return n.normalize().applyQuaternion(this.parts[w.part].q); }
  bandageSpot(out) { const c = this.aid?.who || this, w = c.worst(); return this.aid?.key !== 'cpr' && w ? c.at(w.part, w.p.x, w.p.y, w.p.z, out) : c.pt('chest', 0, .02, -.13, out); }
  wrap(w) {
    const p = this.parts[w.part], round = /arm|thigh|shin/.test(w.part);
    const m = new THREE.Mesh(round ? new THREE.CylinderGeometry(.066, .062, .08, 12, 1, true) : new THREE.CircleGeometry(.055, 10), bandMat());
    if (round) { m.position.y = clamp(w.p.y, -.12, .12); const r = p.name.startsWith('thigh') ? 1.4 : p.name.startsWith('farm') ? .82 : 1.06; m.scale.set(r, 1, r); } else { m.position.copy(w.p).multiplyScalar(1.08); m.lookAt(V().copy(w.p).multiplyScalar(3)); }
    m.scale.multiplyScalar(this.k * 1.05 * girth(p.name, this.fat)); p.mesh.add(m);
  }

  frame(dt) {
    farFrame(this, dt); if (this.near !== false) for (const s of ['R', 'L']) { const h = this.hands[s]; h.fingers.curl(h.curl); }
    if ((this.lookT = (this.lookT ?? rand(.3)) - dt) < 0) { // is somebody pointing something at me?
      this.lookT = .25; let f = 0; if (!this.remote && this.conscious) for (const c of this.game.chars) if (c !== this && c.alive && c.gun && !c.gun.def.tool) { const to = _v.subVectors(this.parts.head.p, c.eye), d = to.length(); if (d < 9 && to.divideScalar(d).dot(c.fwd) > .95) f = Math.max(f, this.gun ? .25 : .8); } this.fearOf += (f - this.fearOf) * .5; this.tint();
    }
    if (this.face && (!this.isPlayer || !this.alive) && this.game.cam.position.distanceTo(this.parts.head.mesh.position) < 24) { const lost = !this.parts.head.attached && this.t - (this.deadT ?? this.t) < 2.8; this.face.update(dt, lost ? { pain: .35, fear: 1, effort: 0, daze: .5, pale: .55, alive: true, awake: true } : { ...this.mood01, pale: this.pallor, alive: this.alive, awake: this.body.awake }); }
  }
  get pallor() { return clamp((80 - this.blood) / 46 + (this.alive ? 0 : Math.min(.85, (this.t - (this.deadT ?? this.t)) / 45)), 0, 1); }
  // The blood leaves the skin of the head as it leaves the body
  tint() {
    if (this.look.team === 4) return; const k = Math.round(this.pallor * 12) / 12; if (k === (this.tinted || 0)) return; this.tinted = k; const g = this.parts.head.mesh.geometry, c = g.attributes.color, a = new THREE.Color(k > .75 ? '#8b8a80' : '#b9ad98'), t = g.tone, m = k * .62; for (const i of this.bare) if (!g.wet[i]) c.setXYZ(i, lerp(t[i * 3], a.r, m), lerp(t[i * 3 + 1], a.g, m), lerp(t[i * 3 + 2], a.b, m)); c.needsUpdate = true;
  }
  hideHead(on) { this.headOff = on; this.parts.head.mesh.traverse(o => o.layers.set(on ? 1 : 0)); }

  dispose() {
    if (this.ride) { this.ride.v.seats[this.ride.i] = null; this.ride = null; } for (const s of ['R', 'L']) { if (this.hands[s].grab) this.letGo(s); this.drop(s); }
    for (const it of [...this.game.items]) if (it.wearer === this) { it.group.removeFromParent(); it.dispose(); }
    for (const g of this.game.grabs || []) if (g.meta.char === this) { g.gone = true; this.game.grabs.delete(g); }
    for (const p of this.list) { this.game.phys.removeBody(p.body); p.mesh.geometry.dispose(); for (const c of p.caps || []) c.geometry.dispose(); } this.face?.geo.dispose(); for (const p of this.list) p.strap?.geometry.dispose(); this.skeleton.dispose(); for (const g of [this.gear.vest, this.gear.helm]) g?.geometry.dispose();
    this.game.scene.remove(this.root);
  }
}
// One trigger pull. A hot barrel droops and scatters. The scatter comes from a seed, so every player's screen shows the same pattern.
export const warp = g => 1 + clamp(((g.T || 0) - 110) / 160, 0, 1.6);
export function spray(game, from, dir, d, owner, seed, ghost, wide = 1) {
  const rnd = () => { seed = (seed * 1664525 + 1013904223) >>> 0; return seed / 2147483648 - 1; };
  const flat = d.flat && V().crossVectors(dir, Y).normalize(), rise = flat && V().crossVectors(flat, dir), aim = (u, v, w) => (flat ? V().copy(dir).addScaledVector(flat, u * 1.9).addScaledVector(rise, v * .4) : V().copy(dir).add({ x: u, y: v, z: w })).normalize(); // a duckbill lays the shot out in a flat sheet
  const tell = !ghost && owner && owner === game.player ? { n: 0, J: 0 } : null, w = d.spread * wide; // no two charges burn quite the same: speeds differ by a few metres a second
  for (let i = 0; i < (d.pellets || 1); i++) game.shots.spawn(from, aim(rnd() * w, rnd() * w, rnd() * w), d, owner, ghost, tell, 1 + rnd() * .009);
}
const CALM = { pain: 0, fear: 0, effort: 0, daze: 0 };
const limbs = new Set(['armR', 'armL', 'legR', 'legL']);
let _strap, _slat; const strapMat = () => (_strap ||= new THREE.MeshStandardMaterial({ color: '#20201e', roughness: .9, side: THREE.DoubleSide })), slatMat = () => (_slat ||= new THREE.MeshStandardMaterial({ color: '#8b6a40', roughness: .9 }));
let _bandm; const bandMat = () => (_bandm ||= new THREE.MeshStandardMaterial({ color: '#d9d3c4', roughness: 1, side: THREE.DoubleSide }));
