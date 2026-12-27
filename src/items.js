// Everything a hand can hold: guns, magazines, shells, balls, grenades.
import * as THREE from 'three';
import { RAPIER, V, Q, grp, STATIC, PROP, HULL, SMALL, rand, clamp } from './physics.js';
import { Kit, loft, dense, METAL, POLY, CLOTH, PLAIN, GLOSS, LEATHER, made } from './mesh.js';
import { GUNS, GUN_KEYS, LONG, SIDE, HAND, SHOOT } from './guns.js';
import { propShape, JUNK } from './props.js';
import { MED } from './health.js';
import { nadeKit, rocketKit, NADE_NAME } from './gadgets.js';
import { fit, dress, clean, code, bare } from './attach.js';
import { ARMOR, vestKit, helmKit } from './armor.js';
import { glass } from './optics.js';
import { surfaced } from './surface.js';
export { GUNS, GUN_KEYS, LONG, SIDE, HAND, SHOOT };

const WORN = '#4b4d50', BRASS = '#b58a3c', OLIVE = '#3f4630';

let _mat;
export const itemMat = () => (_mat ||= surfaced(new THREE.MeshStandardMaterial({ vertexColors: true })));

export function ballGeo(kind, r) {
  const g = new THREE.SphereGeometry(r, 110, 80), p = g.attributes.position, col = new Float32Array(p.count * 3), v = V(), c = new THREE.Color();
  const ico = new THREE.IcosahedronGeometry(1, 0).attributes.position, dirs = [];
  for (let i = 0; i < ico.count; i++) { const d = V().fromBufferAttribute(ico, i).normalize(); if (!dirs.some(e => e.dot(d) > .99)) dirs.push(d); }
  for (let i = 0; i < p.count; i++) {
    v.fromBufferAttribute(p, i).normalize();
    if (kind === 'football') {
      const ds = dirs.map(d => d.dot(v)).sort((a, b) => b - a);
      c.set(ds[0] > .93 ? '#17181a' : ds[0] - ds[1] < .035 && ds[0] < .9 ? '#8f908c' : '#e9e8e1');
    } else if (kind === 'basketball') {
      const s = Math.min(Math.abs(v.x), Math.abs(v.y), Math.abs(Math.abs(v.z) - .62 - .2 * v.y * v.y));
      c.set(s < .035 ? '#1b1210' : '#c2591f');
    } else c.set(Math.abs(v.y) < .08 || Math.abs(v.x) < .03 ? '#31190f' : '#6d3a22');
    col.set([c.r, c.g, c.b], i * 3);
  }
  g.setAttribute('color', new THREE.BufferAttribute(col, 3));
  return made(g, kind === 'football' ? POLY : LEATHER);
}
export const BALLS = {
  football: { name: 'football', r: .11, mass: .43, rest: .78 },
  basketball: { name: 'basketball', r: .12, mass: .6, rest: .84 },
  medicine: { name: 'medicine ball', r: .15, mass: 4, rest: .25 },
};
const _ballCache = {};

export class Item {
  // kind: 'gun' | 'mag' | 'shell' | 'ball' | 'nade' | 'med' | 'armor' | 'junk' (junk is too big to hold, only dragged)
  // extra: a gun's attachments, or the clothes a piece of armour should match
  constructor(game, kind, type, pos, rot, extra) {
    this.game = game; this.kind = kind; this.type = type; this.holder = null; this.hand = null; this.v = V(); this.w = V();
    this.group = new THREE.Group();
    const phys = game.phys, bd = RAPIER.RigidBodyDesc.dynamic().setTranslation(pos.x, pos.y, pos.z).setLinearDamping(.05).setAngularDamping(kind === 'ball' ? .4 : kind === 'junk' ? .5 : kind === 'nade' ? 12 : 1.2).setCcdEnabled(true);
    if (rot) bd.setRotation(rot);
    this.body = phys.world.createRigidBody(bd);
    const mesh = geo => { const m = new THREE.Mesh(geo, itemMat()); m.castShadow = m.receiveShadow = true; this.group.add(m); return m; };
    const col = (desc, mass, surf, fr = .6, re = .2) => phys.tag(phys.world.createCollider(desc.setMass(mass).setFriction(fr).setRestitution(re), this.body), { kind: 'item', surf, item: this, body: this.body });
    this.palm = V(); // where the palm touches, item space
    if (kind === 'gun') {
      this.refit(extra); const d = this.def;
      for (const [x, y, z, hx, hy, hz] of d.box) col(RAPIER.ColliderDesc.cuboid(hx, hy, hz).setTranslation(x, y, z), d.weight / d.box.length, 'metal');
      this.mag = d.cap; this.hasMag = true; this.chambered = true; this.boltT = 0; this.cool = 0; this.fireAuto = d.auto; this.heat = 0; this.open = false; this.openT = 0; this.spentN = 0; this.lit = true;
    } else if (kind === 'mag') {
      this.att = clean(type, extra); const d = this.def = fit(type, this.att); this.name = `${d.short} magazine`; this.rounds = d.cap;
      mesh(magGeo(d));
      col(RAPIER.ColliderDesc.cuboid(.013, d.slot === 2 ? .045 : .08, .025).setTranslation(0, d.slot === 2 ? .01 : -.07, 0), .35, 'metal');
      this.palm.set(0, d.slot === 2 ? .0 : -.09, 0);
    } else if (kind === 'shell') {
      const d = this.def = GUNS[type], shot = d.round === 'shell', g = d.rocket ? rocketKit() : d.launch ? nadeKit('slug') : new Kit(); this.name = d.rocket ? 'rocket' : d.launch ? '40 mm grenade' : shot ? 'shotgun shell' : `${d.short} cartridge`;
      if (d.launch); else if (shot) g.cyl(.0095, .045, '#8f1f1a', 0, 0, -.008).cyl(.0102, .014, BRASS, 0, 0, .02); else g.cyl(.006, .036, BRASS, 0, 0, 0).cyl(.0046, .016, '#8a5a3a', 0, 0, -.024, .0015); mesh(g.geo());
      col(RAPIER.ColliderDesc.cuboid(.01, .01, .03), .05, 'metal');
    } else if (kind === 'ball') {
      const d = this.def = BALLS[type]; this.name = d.name; mesh(_ballCache[type] ||= ballGeo(type, d.r)).material = ballMat();
      const c = col(RAPIER.ColliderDesc.ball(d.r), d.mass, 'rubber', .7, d.rest); c.setRestitutionCombineRule(RAPIER.CoefficientCombineRule.Max);
      this.palm.set(0, 0, 0);
    } else if (kind === 'junk') {
      const s = propShape(type); this.name = JUNK[type].toLowerCase(); mesh(s.k.geo()).material = junkMat(); this.mass = s.mass;
      for (const c of s.cs) { const o = col(c, s.mass / s.cs.length, s.surf, .65, .12), m = phys.meta.get(o.handle); delete m.item; m.kind = 'prop'; if (type === 'fuel') m.fuel = this; if (type === 'melon') m.melon = this; }
    } else if (kind === 'armor') {
      const a = this.def = ARMOR[type], vest = type[0] === 'v'; this.name = a.name.toLowerCase(); this.hp = a.hits; mesh((vest ? vestKit : helmKit)(extra || { kit: '#33402f', pot: '#454a38' }, +type[4]).geo()); if (vest) col(RAPIER.ColliderDesc.cuboid(.17, .17, .12), a.kg, 'cloth', .8, .02); else col(RAPIER.ColliderDesc.ball(.105).setTranslation(0, .07, 0), a.kg, 'metal', .5, .25);
    } else if (kind === 'med') {
      this.name = MED[type].name.toLowerCase(); const g = new Kit(); medLook(g, type); mesh(g.geo()); col(RAPIER.ColliderDesc.cuboid(.06, .035, .045), .3, 'cloth');
    } else {
      this.name = NADE_NAME[type]; this.body.enableCcd(true); mesh(nadeKit(type).geo()); if (type === 'rocket') this.body.setGravityScale(.35, false);
      col(RAPIER.ColliderDesc.ball(.034), .4, 'metal', .6, .35); this.fuse = null;
    }
    this.setGroups();
    game.scene.add(this.group); phys.sync(this.body, this.group);
    game.items.add(this); game.net?.track(this);
  }

  // Bolt parts on or take them off: new numbers, new model
  refit(att) {
    const type = this.type; this.att = clean(type, att); this.code = code(this.att); const d = this.def = fit(type, this.att); this.name = d.name; for (const m of [this.gunMesh, this.boltMesh, this.magMesh]) if (m) { this.group.remove(m); m.geometry.dispose(); }
    const mesh = geo => { const m = new THREE.Mesh(geo, itemMat()); m.castShadow = m.receiveShadow = true; this.group.add(m); return m; }, k = new Kit(); d.build(k); dress(k, d); this.gunMesh = mesh(k.geo()); const b = new Kit(); d.boltMesh(b); this.boltMesh = mesh(b.geo()); this.boltMesh.position.copy(d.bolt); if (d.mag) { this.magMesh = mesh(magGeo(d)); this.magMesh.position.copy(d.magAt); } if (this.mag > d.cap) this.mag = d.cap; if (this.lens) { this.group.remove(this.lens); this.lens.geometry.dispose(); this.lens.material.dispose(); } this.lens = glass(d); if (this.lens) this.group.add(this.lens); if (!d.laser && this.ray) this.ray.visible = this.spot.visible = false;
  }
  get big() { return this.kind === 'ball' || this.kind === 'junk'; }

  setGroups() {
    const held = this.holder, mem = held ? held.bit : this.big ? PROP : SMALL;
    const filter = held ? 0xffff & ~held.bit & ~HULL : this.kind === 'junk' ? 0xffff : 0xffff & ~HULL;
    for (let i = 0; i < this.body.numColliders(); i++) this.body.collider(i).setCollisionGroups(grp(mem, filter));
  }

  hold(char, hand) { this.holder = char; this.hand = hand; this.setGroups(); this.body.wakeUp(); }
  release(vel, spin) {
    this.beam = null; this.lastHolder = this.holder; this.freeT = this.game.time; this.holder = null; this.hand = null; this.setGroups(); this.body.setGravityScale(1, true);
    if (vel) this.body.setLinvel(vel, true);
    if (spin) this.body.setAngvel(spin, true);
  }

  visual(dt) {
    if (this.type === 'rocket' && this.live != null) { const v = this.body.linvel(), l = Math.hypot(v.x, v.y, v.z); if (l > 3) { this.group.quaternion.setFromUnitVectors(_fw, _bv.set(v.x, v.y, v.z).divideScalar(l)); const p = this.group.position, fx = this.game.fx; for (let i = 0; i < 3; i++) fx.particle(_bt.copy(p).addScaledVector(_bv, -.3 - i * l * dt / 3), V(rand(-.4, .4), rand(-.1, .5), rand(-.4, .4)), .07, rand(.5, .9), rand(.7, 1.5), '#b5b1aa', .42, 1.5, .1); fx.particle(_bt.copy(p).addScaledVector(_bv, -.36), V(0, 0, 0), .16, .05, .05, '#ffc26a', 1, 0); } return; }
    if (this.kind !== 'gun') return;
    const d = this.def;
    this.boltT = Math.max(this.boltHeld || 0, this.boltT - dt * 14);
    this.boltMesh.position.copy(d.bolt); this.boltMesh.position.z += this.boltT * d.boltTravel;
    if (d.brk) { this.openT += ((this.open ? 1 : 0) - this.openT) * Math.min(1, dt * 12); if (d.brk === 'load') this.boltMesh.visible = this.mag > 0; else if (d.brk === 'drop') this.boltMesh.rotation.x = -this.openT * .62; else { this.boltMesh.position.x -= this.openT * .036; this.boltMesh.position.y -= this.openT * .006; this.boltMesh.rotation.z = (d.cap - this.mag) * Math.PI / 3; } }
    if (this.magMesh) this.magMesh.visible = this.hasMag;
    this.heat = Math.max(0, this.heat - dt * .3); if (d.tool) this.drawBeam(); if (d.laser) this.drawLaser();
  }
  drawLaser() {
    const on = this.lit && !this.stowed && (!!this.holder || !this.body.isSleeping()), G = this.game; if (!this.ray) { if (!on) return; const add = o => new THREE.MeshBasicMaterial({ color: '#ff1c10', transparent: true, opacity: o, blending: THREE.AdditiveBlending, depthWrite: false, toneMapped: false }); this.ray = new THREE.Mesh(new THREE.CylinderGeometry(1, 1, 1, 4, 1, true).rotateX(Math.PI / 2), add(.16)); this.spot = new THREE.Mesh(new THREE.SphereGeometry(1, 8, 6), add(.95)); this.ray.frustumCulled = false; G.scene.add(this.ray, this.spot); }
    this.ray.visible = this.spot.visible = on; if (!on) return; const from = _bv.copy(this.def.lamp).applyQuaternion(this.group.quaternion).add(this.group.position), dir = _bt.set(0, 0, -1).applyQuaternion(this.group.quaternion), h = G.phys.cast(from, dir, 45, 0xffff & ~HULL & ~(this.holder ? this.holder.bit : 0)), len = h ? h.t : 45;
    this.spot.visible = !!h; this.spot.position.copy(from).addScaledVector(dir, len - .004); this.spot.scale.setScalar(.005 + len * .0009); this.ray.position.copy(from).addScaledVector(dir, len / 2); this.ray.quaternion.copy(this.group.quaternion); this.ray.scale.set(.0011, .0011, len);
  }
  drawBeam() { // from the emitter to whatever it holds
    const b = this.beam, L = this.beamMesh; if (!b?.body.isValid()) { if (L) L.visible = false; return; }
    if (!L) { const g = new THREE.CylinderGeometry(1, 1, 1, 6, 1, true).rotateX(Math.PI / 2); this.beamMesh = new THREE.Mesh(g, new THREE.MeshBasicMaterial({ color: '#8dffd0', transparent: true, opacity: .75, blending: THREE.AdditiveBlending, depthWrite: false, toneMapped: false })); this.beamMesh.frustumCulled = false; this.game.scene.add(this.beamMesh); return this.drawBeam(); }
    const from = _bv.copy(this.def.muzzle).applyQuaternion(this.group.quaternion).add(this.group.position), s = b.body.syncEntry?.obj, to = _bt.copy(b.la); if (s) to.applyQuaternion(s.quaternion).add(s.position); const len = from.distanceTo(to); L.visible = true; L.position.copy(from).lerp(to, .5); L.lookAt(to); L.scale.set(.007 + Math.random() * .006, .007 + Math.random() * .006, len);
  }

  world(local, out = V()) { return out.copy(local).applyQuaternion(_rq.copy(this.body.rotation())).add(this.body.translation()); }

  dispose() {
    if (this.dead) return; this.dead = true; this.game.net?.gone(this);
    if (this.holder) { const h = this.holder.hands[this.hand]; if (h && h.item === this) h.item = null; }
    for (const m of [this.beamMesh, this.ray, this.spot]) if (m) this.game.scene.remove(m); for (const g of this.game.grabs || []) if (g.body === this.body) { g.gone = true; this.game.grabs.delete(g); }
    this.game.phys.removeBody(this.body); this.game.scene.remove(this.group); this.game.items.delete(this);
    this.group.traverse(o => { if (o.geometry && this.kind !== 'ball') o.geometry.dispose(); });
  }
}
// A magazine, longer if it is an extended one, with a loop of tape on the quick one
export function magGeo(d) { const g = new Kit(); d.mag(g); const m = d.att?.[4]; if (!m) return g.geo(); const o = g.geo(); o.computeBoundingBox(); const { min, max } = o.boundingBox; if (m === 1) { const p = o.attributes.position; for (let i = 0; i < p.count; i++) p.setY(i, max.y + (p.getY(i) - max.y) * 1.38); return o; } const k = new Kit(); k.g.push(o); k.box(.007, .035, .022, '#b9b29a', 0, min.y - .012, (min.z + max.z) / 2); return k.geo(); }
const _rq = Q(), _bv = V(), _bt = V(), _fw = V(0, 0, -1);
export const junkMat = () => itemMat();
export function medLook(g, t) {
  const W = '#e9e6da', R = '#b3261e', cross = (x, y, z) => g.of(PLAIN).box(.03, .002, .01, R, x, y, z).box(.01, .002, .03, R, x, y, z).of(); g.of();
  if (t === 'bandage') { const N = 60, P = []; for (let i = 0; i <= N; i++) { const a = i / N * 6.283 * 5, r = .012 + i / N * .021; P.push([Math.cos(a) * r, 0, Math.sin(a) * r]); } g.of(CLOTH).ycyl(.0315, .048, W, 0, 0, 0, .0315, 22).strap(P, .052, .0016, '#d8d3c2', [0, 1, 0]).strap([[.03, 0, .012], [.04, 0, -.01], [.052, -.012, -.02], [.066, -.022, -.018]], .05, .0018, W, [0, 1, 0]); cross(0, .026, 0); }
  else if (t === 'tourniquet') { const P = []; for (let i = 0; i <= 22; i++) { const a = i / 22 * 6.283; P.push([Math.cos(a) * .05, 0, Math.sin(a) * .036]); } g.of(CLOTH).strap(P, .036, .0035, '#20201e', [0, 1, 0]).strap([[.03, 0, .032], [.06, 0, .038], [.085, -.004, .03]], .034, .0025, '#2b2b28', [0, 1, 0]).of(POLY).box(.05, .034, .006, '#1b1d20', 0, 0, .04).cyl(.0055, .1, '#1b1d20', 0, 0, 0, .0055, 10); g.g.pop(); g.xcyl(.0055, .1, '#1b1d20', 0, .006, .05, .0055, 10).box(.004, .03, .014, '#1b1d20', .032, .004, .048).box(.022, .02, .003, W, -.008, 0, .0445).of(); }
  else if (t === 'splint') { for (const z of [-.02, .02]) g.box(.2, .008, .032, '#8b6a40', 0, .003 + z * .2, z); g.of(CLOTH); for (const x of [-.06, 0, .06]) g.box(.022, .026, .082, W, x, .003, 0).box(.006, .004, .03, '#c9c3b0', x + .004, .017, .012, 0, .5); g.of(); }
  else if (t === 'blood') { g.of(GLOSS).add(loft(dense([[-.062, .034, .006, 0, 0, '#6a0b0e'], [-.05, .044, .013, 0, 0, '#6a0b0e'], [.03, .044, .013, 0, 0, '#6a0b0e'], [.055, .036, .005, 0, 0, '#6a0b0e']], 14), 22, .5), null, 0, 0, 0, Math.PI / 2).of(PLAIN).box(.06, .002, .05, W, 0, .0135, .012).box(.02, .0022, .02, R, -.012, .0137, .012).box(.02, .0022, .003, '#4b4d50', .014, .0137, .004).box(.02, .0022, .003, '#4b4d50', .014, .0137, .012).of(POLY).box(.088, .004, .012, '#c9c6b8', 0, 0, -.062).cyl(.004, .03, W, -.014, 0, .07, .004, 8).cyl(.004, .03, W, .014, 0, .07, .004, 8).of(); }
  else if (t === 'pills') { g.of(GLOSS).ycyl(.024, .056, '#d2791c', 0, 0, 0, .024, 20).of(PLAIN).add(loft([[-.018, .0242, .0242, 0, 0, W], [-.017, .0247, .0247, 0, 0, W], [.015, .0247, .0247, 0, 0, W], [.016, .0242, .0242, 0, 0, W]], 20), null).box(.022, .004, .002, R, 0, .008, -.0247).box(.026, .002, .002, '#4b4d50', 0, -.001, -.0247).of(POLY).ycyl(.026, .016, W, 0, .036, 0, .025, 20); for (let i = 0; i < 20; i++) { const a = i / 20 * 6.283; g.box(.0016, .013, .003, '#cfcbbd', Math.cos(a) * .0258, .036, Math.sin(a) * .0258, 0, -a); } g.of(); }
  else { const c = { morphine: '#3a5fa0', adrenaline: '#d2a51c', clot: '#3d7a4a', needle: '#8d9094' }[t]; g.of(GLOSS).cyl(.0105, .085, '#cfd8d8', 0, 0, .002, .0105, 18).cyl(.0112, .038, c, 0, 0, -.016, .0112, 18).of(POLY).cyl(.007, .012, W, 0, 0, -.046, .0105, 14).cyl(.004, .012, W, 0, 0, -.057, .006, 12).cyl(.0045, .05, W, 0, 0, .062, .0045, 10).cyl(.013, .005, W, 0, 0, .088, .013, 16).box(.036, .009, .004, W, 0, 0, .044).of(METAL).cyl(.0011, .042, '#c5c8ca', 0, 0, -.084, .0011, 6).of(PLAIN); for (let i = 0; i < 6; i++) g.box(.006, .0008, .0012, '#33363a', .002, .0112, .008 + i * .006); g.of(); }
}
const ballMat = () => itemMat();

// Bullets are simulated points: they take time to arrive, drop, ricochet and punch through thin things.
export class Ballistics {
  constructor(game) {
    this.game = game; this.list = [];
    this.max = 60; const g = new THREE.CapsuleGeometry(1, 1, 3, 7); g.rotateX(Math.PI / 2);
    this.rods = new THREE.InstancedMesh(g, new THREE.MeshBasicMaterial({ color: '#fff3bf', toneMapped: false }), this.max); this.rods.frustumCulled = false; this.rods.count = 0; game.scene.add(this.rods);
  }
  spawn(p, dir, def, owner, ghost = false) { this.list.push({ ghost, pen: def.pen || 1, p: p.clone(), d: dir.clone(), s: def.speed, dmg: def.dmg, base: def.dmg, owner, life: .9, hop: 0, def, skip: new Set([owner]), mask: ~HULL & 0xffff, born: 0 }); }

  step(dt) {
    const { phys, fx } = this.game, down = V();
    for (let i = this.list.length - 1; i >= 0; i--) {
      const b = this.list[i];
      b.life -= dt; b.born += dt;
      down.copy(b.d).multiplyScalar(b.s); down.y -= 9.8 * dt; b.s = down.length(); b.d.copy(down).divideScalar(b.s);
      let left = b.s * dt, guard = 0, excl = null;
      while (left > 0 && guard++ < 5 && b.life > 0) {
        const M = this.game.map, S = M.surface && b.d.y < 0 ? M.surface(b.p.x, b.p.z) : -99; if (S > -99 && b.p.y > S && b.p.y + b.d.y * left < S) { const t = (S - b.p.y) / b.d.y, q = V().copy(b.p).addScaledVector(b.d, t), hw = phys.cast(b.p, b.d, t, b.mask, excl, undefined, b.skip); if (!hw && M.surface(q.x, q.z) > -99) { fx.splash(q, 2.2); this.game.audio.at('splash', q, 1); b.life = 0; break; } }
        const h = phys.cast(b.p, b.d, left, b.mask, excl, undefined, b.skip); this.whizz(b, h ? h.t : left);
        if (!h) { b.p.addScaledVector(b.d, left); break; }
        b.p.addScaledVector(b.d, h.t); left -= h.t; excl = h.collider;
        this.impact(b, h, fx);
        b.p.addScaledVector(b.d, .004);
      }
      if (b.life <= 0 || b.p.y < -14) this.list.splice(i, 1);
    }
  }

  // Everybody a round passes close to hears it crack, ducks, and thinks again
  whizz(b, len) {
    this.game.drones.shot(b, len); if (b.born < .012 && len < 3) return; for (const c of this.game.chars) {
      if (c === b.owner || !c.alive || (b.near ||= new Set()).has(c)) continue; const e = c.eye, t = clamp((e.x - b.p.x) * b.d.x + (e.y - b.p.y) * b.d.y + (e.z - b.p.z) * b.d.z, 0, len), dx = b.p.x + b.d.x * t - e.x, dy = b.p.y + b.d.y * t - e.y, dz = b.p.z + b.d.z * t - e.z, d = Math.hypot(dx, dy, dz); if (d > 2.6) continue;
      b.near.add(c); c.pressed(1 - d / 2.6, b, dx, dz); if (c.isPlayer && d < 2.2) this.game.audio.at('snap', { x: e.x + dx, y: e.y + dy, z: e.z + dz }, (b.def.pellets ? .3 : .85) * (b.s > 330 ? 1 : .5));
    }
  }
  impact(b, h, fx) {
    const m = h.meta, game = this.game;
    if (b.ghost && (m.kind === 'limb' || m.kind === 'glass')) { if (m.kind === 'limb') b.life = 0; return; } // somebody else's bullet: their game decides what it hit
    if (m.kind === 'limb') {
      const r = m.char.hit(m.part, b.p, b.d, b.dmg, { owner: b.owner, pellet: !!b.def.pellets, gun: b.def, pen: b.pen * Math.sqrt(b.dmg / b.base) }), soft = !['chest', 'pelvis', 'head'].includes(m.part);
      if (r !== 'stop' && b.dmg > (soft ? 20 : 40)) { b.dmg *= soft ? .6 : .4; b.s *= .7; b.skip.add(m.char); } else b.life = 0;
      return;
    }
    if (m.kind === 'glass') { m.break(b.p, b.d); b.dmg *= .9; return; }
    if (m.veh && !b.ghost) m.veh.hurt(b.dmg * .55, b.owner, b.pen);
    fx.impact(b.p, h.n, m.surf, b.d, m.kind === 'static');
    game.audio.at(m.surf === 'metal' ? 'ping' : m.surf === 'wood' ? 'thunk' : 'crack', b.p, .35);
    if (!b.ghost && !m.veh) game.net?.claimBody(m.body); if (!b.ghost && !m.veh && m.body && m.body.isDynamic()) m.body.applyImpulseAtPoint({ x: b.d.x * b.dmg * .06, y: b.d.y * b.dmg * .06, z: b.d.z * b.dmg * .06 }, b.p, true);
    if (!b.ghost && m.item && m.item.kind === 'nade') { game.explode(m.item); }
    if (!b.ghost && m.fuel && !m.fuel.boom) { m.fuel.owner = b.owner; m.fuel.shotN = (m.fuel.shotN || 0) + b.dmg; if (m.fuel.shotN > 24) return game.explode(m.fuel); }
    if (!b.ghost && m.melon && !m.melon.dead) { game.splat(m.melon, b.d); b.dmg *= .9; return; }
    const face = -b.d.dot(h.n);
    if (m.surf === 'wood' && b.dmg > 14) { b.dmg *= .6; b.s *= .75; b.p.addScaledVector(b.d, .05); return; }
    if (face < .32 && b.hop < 2 && Math.random() < .75 && m.surf !== 'wood') {
      b.d.reflect(h.n); b.d.x += rand(-.05, .05); b.d.y += rand(-.03, .06); b.d.z += rand(-.05, .05); b.d.normalize();
      b.s *= .55; b.dmg *= .5; b.hop++; game.audio.at('zing', b.p, .4); return;
    }
    b.life = 0;
  }

  draw() {
    let n = 0;
    for (const b of this.list) {
      if (n >= this.max) break;
      if (b.born < .009) continue;
      const len = b.def.pellets ? .5 : 1.5, r = b.def.pellets ? .012 : .022; _tq.setFromUnitVectors(_tz, b.d);
      this.rods.setMatrixAt(n++, _tm.compose(_tp.copy(b.p).addScaledVector(b.d, -len / 2), _tq, _ts.set(r, r, len / 3)));
    }
    this.rods.count = n; this.rods.instanceMatrix.needsUpdate = true;
  }
}
const _tq = Q(), _tz = V(0, 0, 1), _tp = V(), _ts = V(), _tm = new THREE.Matrix4();
