// Everything a hand can hold: guns, magazines, shells, balls, grenades.
import * as THREE from 'three';
import { RAPIER, V, Q, grp, STATIC, PROP, HULL, SMALL, rand, clamp } from './physics.js';
import { Kit, loft, dense, METAL, POLY, CLOTH, PLAIN, GLOSS, LEATHER, made } from './mesh.js';
import { GUNS, GUN_KEYS, LONG, SIDE, HAND, SHOOT } from './guns.js';
import { propShape, JUNK } from './props.js';
import { MED } from './health.js';
import { nadeKit, rocketKit, NADE_NAME } from './gadgets.js';
import { Belt } from './feed.js';
import { fit, dress, clean, code, bare } from './attach.js';
import { drum } from './parts.js';
import { soaked } from './soak.js';
import { ARMOR, vestKit, helmKit } from './armor.js';
import { glass } from './optics.js';
import { engrave } from './gundetail.js';
import { surfaced } from './surface.js';
import { ROUNDS, slowing, joules, harm, bore, thru, deep, steel, left, pit } from './ballistics.js';
export { GUNS, GUN_KEYS, LONG, SIDE, HAND, SHOOT };

const WORN = '#4b4d50', BRASS = '#b58a3c', OLIVE = '#3f4630';

let _mat;
export const itemMat = () => (_mat ||= surfaced(new THREE.MeshStandardMaterial({ vertexColors: true }), soaked));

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
      const d = this.def = GUNS[type], shot = d.round === 'shell', g = d.rocket ? rocketKit() : d.launch ? nadeKit(d.nade || 'slug') : new Kit(); this.name = d.rocket ? 'rocket' : d.nade === 'flare' ? 'flare' : d.launch ? '40 mm grenade' : shot ? 'shotgun shell' : `${d.short} cartridge`;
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
    const type = this.type; this.att = clean(type, att); this.code = code(this.att); const d = this.def = fit(type, this.att); this.name = d.name; for (const m of [this.gunMesh, this.boltMesh, this.magMesh, this.lidMesh, this.loads]) if (m) { m.parent.remove(m); m.geometry.dispose(); } this.lidMesh = this.loads = null;
    const mesh = geo => { const m = new THREE.Mesh(geo, itemMat()); m.castShadow = m.receiveShadow = true; this.group.add(m); return m; }, k = new Kit(); d.build(k); engrave(k, type, d); dress(k, d); this.gunMesh = mesh(k.geo()); const b = new Kit(); d.boltMesh(b); this.boltMesh = mesh(b.geo()); this.boltMesh.position.copy(d.bolt); if (d.mag) { this.magMesh = mesh(magGeo(d)); this.magMesh.position.copy(d.magAt); } if (d.cover) { const c = new Kit(); d.cover.build(c); this.lidMesh = mesh(c.geo()); this.lidMesh.position.copy(d.cover.at); } this.belt?.dispose(); this.belt = d.belt ? new Belt(this) : null; if (d.chambers) { const c = new Kit(); for (const [x, y, z, r = .0101] of d.chambers) c.of(1).cyl(r, .012, BRASS, x, y, z - .004, r, 16).cyl(r * .32, .0008, '#7a5a20', x, y, z + .0024, r * .32, 10).of(); this.loads = mesh(c.geo()); this.boltMesh.add(this.loads); this.loadN = this.loads.geometry.index.count / d.chambers.length; } if (this.mag > d.cap) this.mag = d.cap; if (this.lens) { this.group.remove(this.lens); this.lens.geometry.dispose(); this.lens.material.dispose(); } this.lens = glass(d); if (this.lens) this.group.add(this.lens); if (!d.laser && this.ray) this.ray.visible = this.spot.visible = false;
  }
  get big() { return this.kind === 'ball' || this.kind === 'junk'; }

  setGroups() {
    const held = this.holder, mem = held ? held.bit : this.big ? PROP : SMALL;
    const filter = held ? 0xffff & ~held.bit & ~HULL : this.kind === 'junk' ? 0xffff : 0xffff & ~HULL & ~(this.game.shy?.has(this) && this.lastHolder ? this.lastHolder.bit : 0);
    for (let i = 0; i < this.body.numColliders(); i++) this.body.collider(i).setCollisionGroups(grp(mem, filter));
  }

  hold(char, hand) { this.holder = char; this.hand = hand; this.setGroups(); this.body.wakeUp(); }
  release(vel, spin) {
    this.beam = null; this.lastHolder = this.holder; this.freeT = this.game.time; this.holder = null; this.hand = null; if (this.kind !== 'ball' && this.game.shy) { this.shyT = this.game.time + .6; this.game.shy.add(this); } /* let it fall clear of whoever had it first */ this.setGroups(); this.body.setGravityScale(1, true);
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
    if (this.loads) { const n = Math.min(d.chambers.length, this.mag + this.spentN); this.loads.visible = n > 0; this.loads.geometry.setDrawRange(0, n * this.loadN); }
    if (this.lidMesh) { const s = d.att?.[0] ? 0 : this.lid ? 1 : 0; this.lidV = (this.lidV || 0) + (s - (this.lidV || 0)) * Math.min(1, dt * 11); this.lidMesh.rotation.x = -this.lidV * (d.cover.turn || 1.15); }
    if (this.magMesh) { const M = this.magMesh, o = this.magOut || 0, w = d.magDir || DN; M.visible = this.hasMag && !d.belt?.loose; M.position.copy(d.magAt).addScaledVector(w, o); if (d.turns) { const want = (d.cap - this.mag) / d.cap * 6.283 * d.turns; this.magA = (this.magA ?? want) + (want - (this.magA ?? want)) * Math.min(1, dt * 22); M.rotation.y = this.magA; } }
    this.belt?.update(dt);
    this.heat = Math.max(0, this.heat - dt * .3); if (this.T) this.T *= 1 - dt / 45; if (dt && this.game.map.surface && (this.dipT = (this.dipT || 0) - dt) < 0) { this.dipT = .5; const p = this.body.translation(); if (this.game.map.surface(p.x, p.z) > p.y) this.dirt = Math.max(this.dirt || 0, .8); } if (d.tool) this.drawBeam(); if (d.laser) this.drawLaser();
  }
  drawLaser() {
    const on = this.lit && (!this.def.ir || this.game.gadgets.nv > .4) && !this.stowed && (!!this.holder || !this.body.isSleeping()), G = this.game; if (!this.ray) { if (!on) return; const add = o => new THREE.MeshBasicMaterial({ color: '#ff1c10', transparent: true, opacity: o, blending: THREE.AdditiveBlending, depthWrite: false, toneMapped: false }); this.ray = new THREE.Mesh(new THREE.CylinderGeometry(1, 1, 1, 4, 1, true).rotateX(Math.PI / 2), add(.16)); this.spot = new THREE.Mesh(new THREE.SphereGeometry(1, 8, 6), add(.95)); this.ray.frustumCulled = false; G.scene.add(this.ray, this.spot); }
    this.ray.visible = this.spot.visible = on; if (!on) return; const hue = this.def.ir ? '#ffffff' : '#ff1c10'; if (this.hue !== hue) { this.hue = hue; this.ray.material.color.set(hue); this.spot.material.color.set(hue); } const from = _bv.copy(this.def.lamp).applyQuaternion(this.group.quaternion).add(this.group.position), dir = _bt.set(0, 0, -1).applyQuaternion(this.group.quaternion), h = G.phys.cast(from, dir, 45, 0xffff & ~HULL & ~(this.holder ? this.holder.bit : 0)), len = h ? h.t : 45;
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
    for (const m of [this.beamMesh, this.ray, this.spot]) if (m) this.game.scene.remove(m); this.belt?.dispose(); for (const g of this.game.grabs || []) if (g.body === this.body) { g.gone = true; this.game.grabs.delete(g); }
    this.game.phys.removeBody(this.body); this.game.scene.remove(this.group); this.game.items.delete(this);
    this.group.traverse(o => { if (o.geometry && this.kind !== 'ball') o.geometry.dispose(); });
  }
}
// A magazine, longer if it is an extended one, with a loop of tape on the quick one
export function magGeo(d) {
  const g = new Kit(), m = d.att?.[4]; if (m === 3) { drum(d, g); return g.geo(); } d.mag(g); if (!m) return g.geo(); const o = g.geo(), p = o.attributes.position; o.computeBoundingBox(); const { min, max } = o.boundingBox;
  if (m === 1) { for (let i = 0; i < p.count; i++) p.setY(i, max.y + (p.getY(i) - max.y) * 1.38); return o; }
  let a = 0, b = 0, far = -1; for (let i = 0; i < p.count; i++) if (p.getY(i) < p.getY(a)) a = i; for (let i = 0; i < p.count; i++) { const h = p.getY(i) - min.y, f = Math.abs(p.getZ(i) - p.getZ(a)) - h * .4; if (h < .05 && f > far) { far = f; b = i; } } // the two ends of the floor plate, which may be tilted
  const sgn = Math.sign(p.getZ(b) - p.getZ(a)) || 1, tilt = -Math.atan2((p.getY(b) - p.getY(a)) * sgn, Math.abs(p.getZ(b) - p.getZ(a))), l = Math.hypot(p.getY(b) - p.getY(a), p.getZ(b) - p.getZ(a)) / 2, t = new Kit(); t.of(CLOTH).strap([[0, .03, -l - .002], [0, .006, -l - .001], [0, -.008, -l * .75], [0, -.018, -l * .2], [0, -.018, l * .2], [0, -.008, l * .75], [0, .006, l + .001], [0, .03, l + .002]], .014, .0032, '#7d7a5a').box(max.x - min.x + .003, .011, l * 2 + .008, '#2b2b28', 0, .024, 0).of();
  const g2 = t.geo(); g2.rotateX(tilt); g2.translate(0, (p.getY(a) + p.getY(b)) / 2, (p.getZ(a) + p.getZ(b)) / 2); const k = new Kit(); k.g.push(o, g2); return k.geo(); // a loop of webbing, taped on
}
const DN = V(0, -1, 0), _rq = Q(), _bv = V(), _bt = V(), _fw = V(0, 0, -1);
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

const _ray = { origin: { x: 0, y: 0, z: 0 }, dir: { x: 0, y: 0, z: 1 } };
// Bullets are simulated points: they slow down, drop, drift, skip off hard things and go through whatever they have the joules for.
const MILD = .5; // sheet steel for cars and barrels is about half as strong as armour
const STUFFS = { wood: 'Wood', brick: 'Brick', concrete: 'Concrete', dirt: 'Earth', cloth: 'Cloth', foam: 'Foam', rubber: 'Rubber' };
export class Ballistics {
  constructor(game) {
    this.game = game; this.list = [];
    this.max = 60; const g = new THREE.CapsuleGeometry(1, 1, 3, 7); g.rotateX(Math.PI / 2);
    this.rods = new THREE.InstancedMesh(g, new THREE.MeshBasicMaterial({ color: '#fff3bf', toneMapped: false }), this.max); this.rods.frustumCulled = false; this.rods.count = 0; game.scene.add(this.rods);
  }
  spawn(p, dir, def, owner, ghost = false, tell = null, vary = 1) { const R = ROUNDS[def.load] || ROUNDS.p9, b = { R, ghost, tell, from: p.clone(), p: p.clone(), d: dir.clone(), s: def.speed * vary, owner, life: 3.2, hop: 0, def, skip: new Set([owner]), mask: ~HULL & 0xffff, born: 0, run: 0, log: null, get dmg() { return harm(joules(this.R, this.s) * .8); } }; b.trace = def.tracer !== undefined ? def.tracer : !def.pellets && (def.cap >= 60 ? owner?.shots % 4 === 0 : def.speed > 600 && owner?.gun?.def === def && owner.gun.mag < 3); this.list.push(b); if (tell) { b.log = { path: [p.clone()], ev: [], v: b.s, b }; (tell.logs ||= []).push(b.log); tell.gun = def; tell.R = R; this.game.cine.fired(b); } return b; }

  // The air holds it back, the wind leans on it, the earth pulls, and the spin walks it a little to the right
  fly(b, dt) {
    const air = this.game.air, vel = _fv, rel = _fr, up = air.share(clamp(1.7 + b.p.y - b.from.y, .4, 60)); vel.copy(b.d).multiplyScalar(b.s); rel.set(vel.x - air.x * up, vel.y, vel.z - air.z * up); const s = rel.length(); vel.addScaledVector(rel, -slowing(b.R, s, air) / s * dt); vel.y -= 9.81 * dt; if (b.R.curve === 'G7') { vel.x -= b.d.z * .14 * dt; vel.z += b.d.x * .14 * dt; }
    b.s = vel.length(); b.d.copy(vel).divideScalar(b.s);
  }
  // Let one shot run on until it has done all it will do, while everything else stands still
  finish(tell) { const mine = this.list.filter(b => b.tell === tell), rest = this.list.filter(b => b.tell !== tell); this.list = mine; for (let i = 0; i < 90 && mine.length; i++) { this.step(.0016); if (mine.every(b => b.log.ev.length && b.run > b.log.ev[b.log.ev.length - 1].run + 9)) break; } this.list = [...rest, ...mine]; }
  step(dt) {
    const { phys, fx } = this.game;
    for (let i = this.list.length - 1; i >= 0; i--) {
      const b = this.list[i];
      b.life -= dt; b.born += dt; this.fly(b, dt); if (b.s < 45) b.life = 0;
      let left = b.s * dt, guard = 0, excl = null;
      while (left > 0 && guard++ < 9 && b.life > 0) {
        const M = this.game.map, S = M.surface && b.d.y < 0 ? M.surface(b.p.x, b.p.z) : -99; if (S > -99 && b.p.y > S && b.p.y + b.d.y * left < S) { const t = (S - b.p.y) / b.d.y, q = V().copy(b.p).addScaledVector(b.d, t), hw = phys.cast(b.p, b.d, t, b.mask, excl, undefined, b.skip); if (!hw && M.surface(q.x, q.z) > -99) { fx.splash(q, 2.2); this.game.audio.at('splash', q, 1); if (-b.d.y > .12 || b.hop > 2) { b.life = 0; break; } b.p.copy(q); b.p.y += .01; b.d.y = -b.d.y * .7; b.d.normalize(); b.s *= .72; b.hop++; this.game.audio.at('zing', q, .4); left -= t; continue; } } // under seven degrees it skips
        const h = phys.cast(b.p, b.d, left, b.mask, excl, undefined, b.skip); this.whizz(b, h ? h.t : left);
        if (!h) { b.p.addScaledVector(b.d, left); b.run += left; break; }
        b.p.addScaledVector(b.d, h.t); b.run += h.t; left -= h.t; excl = h.collider;
        this.impact(b, h, fx);
        b.p.addScaledVector(b.d, .004);
      }
      if (b.life <= 0 || b.p.y < -14) { this.list.splice(i, 1); b.gone = true; if (b.log) { b.log.path.push(b.p.clone()); b.log.done = true; } }
    }
  }

  // Everybody a round passes close to hears it crack, ducks, and thinks again
  whizz(b, len) {
    this.game.drones.shot(b, len); if (b.born < .012 && len < 3) return; for (const c of this.game.chars) {
      if (c === b.owner || !c.alive || (b.near ||= new Set()).has(c)) continue; const e = c.eye, t = clamp((e.x - b.p.x) * b.d.x + (e.y - b.p.y) * b.d.y + (e.z - b.p.z) * b.d.z, 0, len), dx = b.p.x + b.d.x * t - e.x, dy = b.p.y + b.d.y * t - e.y, dz = b.p.z + b.d.z * t - e.z, d = Math.hypot(dx, dy, dz); if (d > 2.6) continue;
      b.near.add(c); c.pressed(1 - d / 2.6, b, dx, dz); if (c.isPlayer && d < 2.2) this.game.audio.at('snap', { x: e.x + dx, y: e.y + dy, z: e.z + dz }, (b.def.pellets ? .3 : .85) * (b.s > this.game.air.c ? 1 : .4));
    }
  }
  // What your own shot did to a wall, a door or a car: for the figures on the screen, the x-ray and the camera
  told(b, wall, v, more) {
    if (!b.tell) return; this.game.readout({ gun: b.def, R: b.R, dist: b.from.distanceTo(b.p), v, wall, shot: b.tell }); this.note(b, { k: wall.skip !== undefined ? 'skip' : 'wall', ...wall, v0: v, ...more });
  }
  note(b, e) { e.run = b.run; b.log.ev.push(e); b.log.path.push(b.p.clone()); this.game.xray.add(b, e); }
  // How much of something is in the way, from where the bullet went in to where it would come out. this.far is which way it faces there
  thick(col, p, d, max = 1.1) { _ray.origin.x = p.x + d.x * max; _ray.origin.y = p.y + d.y * max; _ray.origin.z = p.z + d.z * max; _ray.dir.x = -d.x; _ray.dir.y = -d.y; _ray.dir.z = -d.z; const h = col.castRayAndGetNormal(_ray, max, true), t = h ? h.timeOfImpact : -1; this.far = h && t > 0 ? V(h.normal.x, h.normal.y, h.normal.z) : null; return t < 0 || t > max ? .02 : max - t; }
  impact(b, h, fx) {
    const m = h.meta, game = this.game, R = b.R, v0 = b.s; if (m.bars && !m.bars(b.p, b.d)) return; // between the bars of a fence
    if (m.kind === 'limb') {
      if (b.ghost) { b.life = 0; return; } // somebody else's bullet: their game decides what it hit
      const tell = b.tell ? { gun: b.def, R, dist: b.from.distanceTo(b.p), v: b.s, part: m.part, who: m.char, shot: b.tell } : null, info = { owner: b.owner, pellet: !!b.def.pellets, gun: b.def, round: R.key, v: b.s, tell }, was = m.char.alive; if (tell) { tell.at = b.p.clone(); tell.dir = b.d.clone(); game.xray.pose(b, m.char); } const r = m.char.hit(m.part, b.p, b.d, b.dmg, info); if (tell) { game.readout?.(tell); this.note(b, { k: 'body', v0, killed: was && !m.char.alive, ...tell, v: r > 60 ? r : 0 }); }
      if (r > 60) { // on into whatever is behind: the chest behind an arm, or the next person
        b.s = r; b.skip.add(m); const L = info.L || .1; b.p.addScaledVector(b.d, L); b.run += L; const w = .05 * (1 - r / v0); b.d.x += rand(-w, w); b.d.y += rand(-w, w); b.d.z += rand(-w, w); b.d.normalize(); } else b.life = 0;
      return;
    }
    const J = joules(R, b.s); if (b.def.breach && m.kind === 'door' && !b.ghost && b.run < 1.4 && !(game.time - (m.blown ?? -9) < .3)) { m.blown = game.time; game.net?.claimBody(m.body); m.body.applyImpulseAtPoint({ x: b.d.x * 95, y: 0, z: b.d.z * 95 }, b.p, true); game.audio.at('doorkick', b.p, 1); fx.bits(b.p, b.d, 'wood', 14, 4); } // the lock and a hand's breadth of door around it
    if (m.kind === 'glass') { const v = bore('glass', R, b.s, .006); if (m.crack) m.crack(b.p, b.d, J, b.ghost); else if (!b.ghost) m.break(b.p, b.d); this.told(b, { what: m.thin || 'Window glass, 6 mm', need: thru('glass', R, .006), v }, v0, { surf: 'glass', at: b.p.clone(), dir: b.d.clone(), n: h.n, L: .006 }); if (!b.ghost) b.s = v; b.p.addScaledVector(b.d, .05); b.run += .05; return; }
    game.audio.at(m.surf === 'metal' ? 'ping' : m.surf === 'wood' ? 'thunk' : 'crack', b.p, .35);
    if (!b.ghost && !m.veh) game.net?.claimBody(m.body); if (!b.ghost && !m.veh && m.body && m.body.isDynamic()) { const k = R.m * b.s * 1.1; m.body.applyImpulseAtPoint({ x: b.d.x * k, y: b.d.y * k, z: b.d.z * k }, b.p, true); }
    if (!b.ghost && m.item && m.item.kind === 'nade') { game.explode(m.item); }
    if (!b.ghost && m.fuel && !m.fuel.boom) { m.fuel.owner = b.owner; m.fuel.shotN = (m.fuel.shotN || 0) + J; if (m.fuel.shotN > 330) return game.explode(m.fuel); }
    if (!b.ghost && m.melon && !m.melon.dead) { game.splat(m.melon, b.d); b.s *= .93; return; }
    const face = clamp(-b.d.dot(h.n), 0, 1), low = Math.asin(face), crit = { metal: .5, concrete: .33, brick: .3, dirt: .19 }[m.surf] || 0, spot = { surf: m.surf, at: b.p.clone(), dir: b.d.clone(), n: h.n, col: h.collider, meta: m }; // glancing blows skip off: the harder the surface, the steeper it may be
    if (low < crit && b.hop < 2 && Math.random() < 1.25 * (1 - low / crit) + .15) {
      fx.impact(b.p, h.n, m.surf, b.d, { size: pit(m.surf, R, v0 * .6, 0, 1), way: 3, meta: m, col: h.collider });
      b.d.reflect(h.n); b.d.addScaledVector(h.n, -.6 * b.d.dot(h.n)); b.d.x += rand(-.05, .05); b.d.y += rand(-.02, .05); b.d.z += rand(-.05, .05); b.d.normalize(); if (m.veh && !b.ghost) m.veh.hurt(harm(J * .1) * .3, b.owner, 0);
      b.s *= (.92 - .45 * low / crit) / Math.sqrt(R.mush); b.hop++; game.audio.at('zing', b.p, .4); this.told(b, { what: m.veh ? 'Car body' : STUFFS[m.surf] || 'Ground', skip: Math.round(low * 57.3), v: b.s }, v0, { ...spot, off: b.d.clone(), L: .1 }); return;
    }
    let go = 0, on = .02, say = null, L = 0; if (m.veh) { const A = m.veh.T.armor, mm = A || 1.2, SOFT = A ? 1 : MILD, lim = steel(R, mm * SOFT, face); say = { what: `${m.veh.T.armor ? 'Armoured car' : 'Car'} body, ${mm} mm of steel`, need: joules(R, lim), mm }; go = left(b.s, lim); on = .05; if (!b.ghost) m.veh.hurt(harm(J * (go ? .8 : .15)) * .75, b.owner, go ? 99 : 0); if (go) b.skip.add(m.veh); }
    else if (m.surf !== 'air' && m.surf !== 'net') { L = this.thick(h.collider, b.p, b.d); on = L; if (m.surf === 'metal') { const SOFT = MILD, mm = m.mm || (L > .03 ? 1.6 : L * 1000), lim = steel(R, mm * SOFT, face), one = left(b.s, lim); go = L > .03 ? left(one, lim) : one; say = { what: `${L > .03 ? 'Two walls' : 'Plate'} of ${+mm.toFixed(1)} mm steel`, need: joules(R, lim) * (L > .03 ? 2 : 1), mm, hollow: L > .03, half: one }; } else { if (L < 1) go = bore(m.surf, R, b.s, L); say = { what: `${STUFFS[m.surf] || 'Ground'}, ${L < 1 ? L < .1 ? (L * 100).toFixed(1) + ' cm' : Math.round(L * 100) + ' cm' : 'over a metre'}`, need: L < 1 ? thru(m.surf, R, L) : 0, dug: STUFFS[m.surf] && go < 70 ? deep(m.surf, R, b.s) : 0 }; } } // sheet metal is hollow: in through one wall, out through the other
    if (go < 70) go = 0; const size = say ? pit(m.surf, R, v0, say.half ?? go, L) : null; fx.impact(b.p, h.n, m.surf, b.d, size && { size, way: m.surf === 'metal' && !(say.half ?? go) ? 2 : 0, meta: m, col: h.collider }); if (!m.veh) fx.mist(b.p, h.n, m.surf, J);
    if (say) this.told(b, { ...say, v: go }, v0, { ...spot, L: m.veh ? (say.mm / 1000) / Math.max(.2, face) : L, size }); if (!go) { b.life = 0; return; }
    if (!m.veh && size?.far) { const e = V().copy(b.p).addScaledVector(b.d, L), n = this.far || h.n.clone().negate(); if (n.dot(b.d) > .05) fx.impact(e, n, m.surf, b.d, { size, way: 1, meta: m, col: h.collider }); } // and the hole on the far side, where more of it came away
    b.p.addScaledVector(b.d, on); b.run += on; const w = .1 * (1 - go / b.s); b.d.x += rand(-w, w); b.d.y += rand(-w, w); b.d.z += rand(-w, w); b.d.normalize(); b.s = go; b.holes = (b.holes || 0) + 1;
  }

  draw() {
    this.game.cine.draw(this.list, this.game.cam); let n = 0;
    if (!this.game.cine.fine) for (const b of this.list) {
      if (n >= this.max) break;
      if (b.born < .009) continue;
      const glow = b.trace && b.run > 6, len = b.def.pellets ? .5 : glow ? 3.4 : 1.5, r = b.def.pellets ? .012 : glow ? Math.max(.008, b.p.distanceTo(this.game.cam.position) * .0013) : .022; this.rods.setColorAt(n, _tc.set(!glow ? '#fff3bf' : b.owner?.team === 1 ? '#7dff72' : '#ff7a3a')); _tq.setFromUnitVectors(_tz, b.d); // one round in four from a belt burns, so the gunner can see where they go. The last three in a rifle magazine do too
      this.rods.setMatrixAt(n++, _tm.compose(_tp.copy(b.p).addScaledVector(b.d, -len / 2), _tq, _ts.set(r, r, len / 3)));
    }
    this.rods.count = n; this.rods.instanceMatrix.needsUpdate = true; if (this.rods.instanceColor) this.rods.instanceColor.needsUpdate = true;
  }
}
const _tc = new THREE.Color(), _fv = V(), _fr = V(), _tq = Q(), _tz = V(0, 0, 1), _tp = V(), _ts = V(), _tm = new THREE.Matrix4();
