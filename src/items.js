// Everything a hand can hold: guns, magazines, shells, balls, grenades.
import * as THREE from 'three';
import { RAPIER, V, Q, grp, STATIC, PROP, HULL, SMALL, charBit, rand } from './physics.js';
import { Kit } from './mesh.js';

const STEEL = '#26282b', DARK = '#17181a', WORN = '#4b4d50', WOOD = '#64452a', BRASS = '#b58a3c', OLIVE = '#3f4630';

let _mat;
export const itemMat = () => (_mat ||= new THREE.MeshStandardMaterial({ vertexColors: true, roughness: .5, metalness: .45 }));

// Gun frame: origin sits in the web of the firing hand, barrel along -Z, +Y up.
export const GUNS = {
  rifle: {
    name: 'K-74 rifle', short: 'K-74', slot: 1, two: true, auto: true, rpm: 640, dmg: 46, speed: 780, cap: 30, mags: 4, weight: 3.6, sight: .098,
    recoil: 1.15, climb: 7.5, spread: .0028, support: V(0, .038, -.25), muzzle: V(0, .056, -.58), magAt: V(0, -.025, -.115), bolt: V(.022, .062, -.05), boltTravel: .075, eject: V(.03, .06, -.06), sound: 'rifle',
    box: [[0, .045, -.12, .022, .045, .16], [0, .045, -.42, .014, .02, .16], [0, .02, .13, .016, .05, .1]],
    build(k) {
      k.box(.036, .05, .25, STEEL, 0, .04, -.075).box(.034, .022, .2, '#2d2f32', 0, .072, -.06).box(.03, .008, .19, '#33363a', 0, .085, -.06);
      k.box(.03, .09, .038, '#51301b', 0, -.045, .018, .32).box(.008, .04, .05, STEEL, 0, -.004, -.035).box(.006, .02, .008, DARK, 0, .004, -.03, .3);
      k.box(.04, .036, .16, WOOD, 0, .038, -.28).box(.034, .024, .15, WOOD, 0, .07, -.28).box(.042, .008, .03, STEEL, 0, .054, -.215);
      k.cyl(.0085, .3, STEEL, 0, .056, -.43).cyl(.0075, .14, STEEL, 0, .074, -.4).box(.02, .035, .025, STEEL, 0, .066, -.41);
      k.box(.014, .045, .018, STEEL, 0, .073, -.515).box(.003, .02, .003, WORN, 0, .099, -.515).box(.003, .016, .012, STEEL, .008, .1, -.515).box(.003, .016, .012, STEEL, -.008, .1, -.515);
      k.cyl(.012, .055, DARK, 0, .056, -.555, .0115).box(.026, .014, .05, STEEL, 0, .085, -.165, .08).box(.009, .01, .004, DARK, -.0065, .096, -.145).box(.009, .01, .004, DARK, .0065, .096, -.145);
      k.box(.03, .04, .06, WOOD, 0, .04, .075, .08).box(.03, .062, .1, WOOD, 0, .025, .15, .12).box(.032, .085, .05, WOOD, 0, .012, .215, .1).box(.033, .095, .008, WORN, 0, .008, .243, .1);
    },
    mag(k) { for (let i = 0; i < 5; i++) k.box(.024, .043, .056 - i * .0015, i === 0 ? STEEL : '#5b2f1b', 0, -.018 - i * .036, -.004 - i * i * .0042, -i * .1); },
    boltMesh(k) { k.box(.05, .009, .011, WORN, .012, 0, 0).box(.012, .014, .06, '#6a6d70', 0, .002, .01); },
  },
  smg: {
    name: 'PP-19 submachine gun', short: 'PP-19', slot: 1, two: true, auto: true, rpm: 760, dmg: 27, speed: 380, cap: 30, mags: 4, weight: 2.6, sight: .092,
    recoil: .55, climb: 3.6, spread: .005, support: V(0, .03, -.2), muzzle: V(0, .05, -.4), magAt: V(0, -.02, -.12), bolt: V(-.022, .06, -.1), boltTravel: .06, eject: V(.03, .055, -.07), sound: 'smg',
    box: [[0, .045, -.1, .022, .04, .13], [0, .045, -.3, .014, .02, .1]],
    build(k) {
      k.box(.036, .055, .24, STEEL, 0, .042, -.08).box(.032, .012, .22, '#303338', 0, .076, -.08).box(.03, .09, .036, DARK, 0, -.045, .016, .28).box(.008, .035, .05, STEEL, 0, -.002, -.035);
      k.box(.042, .042, .13, '#1d1f21', 0, .036, -.255).cyl(.0085, .13, STEEL, 0, .05, -.36).cyl(.014, .05, DARK, 0, .05, -.385);
      k.box(.012, .03, .012, STEEL, 0, .078, -.31).box(.003, .015, .003, WORN, 0, .093, -.31).box(.024, .012, .02, STEEL, 0, .084, .0).box(.007, .008, .004, DARK, -.007, .092, .0).box(.007, .008, .004, DARK, .007, .092, .0);
      for (const x of [-.014, .014]) k.box(.005, .008, .2, WORN, x, .05, .13); k.box(.036, .09, .008, WORN, 0, .025, .232);
    },
    mag(k) { k.box(.024, .15, .034, DARK, 0, -.07, 0, -.05).box(.027, .01, .038, STEEL, 0, -.145, .004, -.05); },
    boltMesh(k) { k.box(.04, .009, .011, WORN, -.008, 0, 0); },
  },
  shotgun: {
    name: 'IZh-12 pump shotgun', short: 'IZh-12', slot: 1, two: true, auto: false, pump: true, rpm: 90, dmg: 17, pellets: 9, speed: 400, cap: 6, shells: 18, weight: 3.4, sight: .082,
    recoil: 3.4, climb: 15, spread: .032, support: V(0, .022, -.27), muzzle: V(0, .056, -.62), magAt: V(0, .0, -.1), bolt: V(0, .026, -.27), boltTravel: .1, eject: V(.03, .05, -.07), sound: 'shotgun',
    box: [[0, .045, -.1, .022, .04, .14], [0, .045, -.42, .014, .025, .2], [0, .01, .13, .016, .05, .11]],
    build(k) {
      k.box(.038, .062, .21, '#34373b', 0, .04, -.075).cyl(.0125, .48, STEEL, 0, .058, -.38).cyl(.0125, .36, STEEL, 0, .028, -.34).box(.034, .02, .012, STEEL, 0, .043, -.5);
      k.ball(.005, BRASS, 0, .076, -.6, 1, 6).box(.02, .012, .012, STEEL, 0, .074, .0).box(.004, .006, .014, DARK, 0, .08, .0);
      k.box(.03, .07, .05, WOOD, 0, -.02, .035, .7).box(.03, .05, .12, WOOD, 0, -.01, .11, .22).box(.032, .1, .09, WOOD, 0, -.025, .2, .12).box(.033, .12, .012, DARK, 0, -.03, .248, .12).box(.008, .035, .05, STEEL, 0, .0, -.03);
    },
    boltMesh(k) { k.cyl(.022, .14, WOOD, 0, 0, 0); for (let i = -3; i < 4; i++) k.cyl(.0232, .006, '#5f3317', 0, 0, i * .018); },
  },
  pistol: {
    name: 'PM service pistol', short: 'PM', slot: 2, two: false, auto: false, rpm: 380, dmg: 30, speed: 330, cap: 12, mags: 3, weight: 1.0, sight: .056,
    recoil: .75, climb: 9, spread: .005, support: V(-.012, -.012, .0), muzzle: V(0, .034, -.15), magAt: V(0, -.05, .012), bolt: V(0, .036, -.045), boltTravel: .045, eject: V(.02, .04, -.03), sound: 'pistol',
    box: [[0, .02, -.05, .014, .03, .09], [0, -.03, .01, .013, .04, .02]],
    build(k) { k.box(.024, .018, .165, STEEL, 0, .012, -.05).box(.026, .095, .044, '#2a1c14', 0, -.035, .012, .2).box(.007, .026, .045, STEEL, 0, -.008, -.035).cyl(.006, .02, DARK, 0, .034, -.13); },
    mag(k) { k.box(.017, .095, .032, WORN, 0, .012, 0, .2).box(.024, .008, .042, DARK, 0, -.036, .008, .2); },
    boltMesh(k) { k.box(.026, .028, .185, '#3a3d41', 0, 0, 0).box(.004, .007, .006, WORN, 0, .017, -.08).box(.008, .007, .006, DARK, -.007, .017, .082).box(.008, .007, .006, DARK, .007, .017, .082); },
  },
};
export const GUN_KEYS = Object.keys(GUNS);

function ballGeo(kind, r) {
  const g = new THREE.SphereGeometry(r, 56, 40), p = g.attributes.position, col = new Float32Array(p.count * 3), v = V(), c = new THREE.Color();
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
  return g;
}
export const BALLS = {
  football: { name: 'football', r: .11, mass: .43, rest: .78 },
  basketball: { name: 'basketball', r: .12, mass: .6, rest: .84 },
  medicine: { name: 'medicine ball', r: .15, mass: 4, rest: .25 },
};
const _ballCache = {};

export class Item {
  // kind: 'gun' | 'mag' | 'shell' | 'ball' | 'nade'
  constructor(game, kind, type, pos, rot) {
    this.game = game; this.kind = kind; this.type = type; this.holder = null; this.hand = null; this.v = V(); this.w = V();
    this.group = new THREE.Group();
    const phys = game.phys, bd = RAPIER.RigidBodyDesc.dynamic().setTranslation(pos.x, pos.y, pos.z).setLinearDamping(.05).setAngularDamping(kind === 'ball' ? .4 : 1.2).setCcdEnabled(true);
    if (rot) bd.setRotation(rot);
    this.body = phys.world.createRigidBody(bd);
    const mesh = geo => { const m = new THREE.Mesh(geo, itemMat()); m.castShadow = m.receiveShadow = true; this.group.add(m); return m; };
    const col = (desc, mass, surf, fr = .6, re = .2) => phys.tag(phys.world.createCollider(desc.setMass(mass).setFriction(fr).setRestitution(re), this.body), { kind: 'item', surf, item: this, body: this.body });
    this.palm = V(); // where the palm touches, item space
    if (kind === 'gun') {
      const d = this.def = GUNS[type]; this.name = d.name;
      const k = new Kit(); d.build(k); mesh(k.geo());
      const b = new Kit(); d.boltMesh(b); this.boltMesh = mesh(b.geo()); this.boltMesh.position.copy(d.bolt);
      if (d.mag) { const g = new Kit(); d.mag(g); this.magMesh = mesh(g.geo()); this.magMesh.position.copy(d.magAt); }
      for (const [x, y, z, hx, hy, hz] of d.box) col(RAPIER.ColliderDesc.cuboid(hx, hy, hz).setTranslation(x, y, z), d.weight / d.box.length, 'metal');
      this.mag = d.cap; this.hasMag = true; this.chambered = true; this.boltT = 0; this.cool = 0; this.fireAuto = d.auto; this.heat = 0;
    } else if (kind === 'mag') {
      const d = this.def = GUNS[type]; this.name = `${d.short} magazine`; this.rounds = d.cap;
      const g = new Kit(); d.mag(g); mesh(g.geo());
      col(RAPIER.ColliderDesc.cuboid(.013, type === 'pistol' ? .045 : .08, .025).setTranslation(0, type === 'pistol' ? .01 : -.07, 0), .35, 'metal');
      this.palm.set(0, type === 'pistol' ? .0 : -.09, 0);
    } else if (kind === 'shell') {
      this.name = 'shotgun shell'; const g = new Kit(); g.cyl(.0095, .045, '#8f1f1a', 0, 0, -.008).cyl(.0102, .014, BRASS, 0, 0, .02); mesh(g.geo());
      col(RAPIER.ColliderDesc.cuboid(.01, .01, .03), .05, 'metal');
    } else if (kind === 'ball') {
      const d = this.def = BALLS[type]; this.name = d.name; mesh(_ballCache[type] ||= ballGeo(type, d.r)).material = ballMat();
      const c = col(RAPIER.ColliderDesc.ball(d.r), d.mass, 'rubber', .7, d.rest); c.setRestitutionCombineRule(RAPIER.CoefficientCombineRule.Max);
      this.palm.set(0, 0, 0);
    } else {
      this.name = 'frag grenade'; const g = new Kit();
      g.ball(.032, OLIVE, 0, 0, 0, [1, 1.3, 1]).ycyl(.012, .03, WORN, 0, .052, 0).box(.008, .06, .012, WORN, .02, .035, 0, 0, 0, .25).add(new THREE.TorusGeometry(.012, .002, 6, 12), WORN, -.02, .055, 0);
      mesh(g.geo()); col(RAPIER.ColliderDesc.ball(.034), .4, 'metal', .6, .35); this.fuse = null;
    }
    this.setGroups();
    game.scene.add(this.group); phys.sync(this.body, this.group);
    game.items.add(this);
  }

  get big() { return this.kind === 'ball'; }

  setGroups() {
    const held = this.holder, mem = held ? charBit(held.idx) : this.big ? PROP : SMALL;
    const filter = held ? 0xffff & ~charBit(held.idx) & ~HULL : 0xffff & ~HULL;
    for (let i = 0; i < this.body.numColliders(); i++) this.body.collider(i).setCollisionGroups(grp(mem, filter));
  }

  hold(char, hand) { this.holder = char; this.hand = hand; this.setGroups(); this.body.wakeUp(); }
  release(vel, spin) {
    this.lastHolder = this.holder; this.freeT = this.game.time; this.holder = null; this.hand = null; this.setGroups(); this.body.setGravityScale(1, true);
    if (vel) this.body.setLinvel(vel, true);
    if (spin) this.body.setAngvel(spin, true);
  }

  visual(dt) {
    if (this.kind !== 'gun') return;
    const d = this.def;
    this.boltT = Math.max(this.boltHeld || 0, this.boltT - dt * 14);
    this.boltMesh.position.copy(d.bolt); this.boltMesh.position.z += this.boltT * d.boltTravel;
    if (this.magMesh) this.magMesh.visible = this.hasMag;
    this.heat = Math.max(0, this.heat - dt * .3);
  }

  world(local, out = V()) { return out.copy(local).applyQuaternion(_rq.copy(this.body.rotation())).add(this.body.translation()); }

  dispose() {
    if (this.dead) return; this.dead = true;
    if (this.holder) { const h = this.holder.hands[this.hand]; if (h && h.item === this) h.item = null; }
    this.game.phys.removeBody(this.body); this.game.scene.remove(this.group); this.game.items.delete(this);
    this.group.traverse(o => { if (o.geometry && this.kind !== 'ball') o.geometry.dispose(); });
  }
}
const _rq = Q();
let _bm; const ballMat = () => (_bm ||= new THREE.MeshStandardMaterial({ vertexColors: true, roughness: .6 }));

// Bullets are simulated points: they take time to arrive, drop, ricochet and punch through thin things.
export class Ballistics {
  constructor(game) {
    this.game = game; this.list = [];
    this.max = 60; const g = new THREE.CapsuleGeometry(1, 1, 3, 7); g.rotateX(Math.PI / 2);
    this.rods = new THREE.InstancedMesh(g, new THREE.MeshBasicMaterial({ color: '#fff3bf', toneMapped: false }), this.max); this.rods.frustumCulled = false; this.rods.count = 0; game.scene.add(this.rods);
  }
  spawn(p, dir, def, owner) { this.list.push({ p: p.clone(), d: dir.clone(), s: def.speed, dmg: def.dmg, base: def.dmg, owner, life: .9, hop: 0, def, mask: ~(charBit(owner.idx)) & ~HULL & 0xffff, born: 0 }); }

  step(dt) {
    const { phys, fx } = this.game, down = V();
    for (let i = this.list.length - 1; i >= 0; i--) {
      const b = this.list[i];
      b.life -= dt; b.born += dt;
      down.copy(b.d).multiplyScalar(b.s); down.y -= 9.8 * dt; b.s = down.length(); b.d.copy(down).divideScalar(b.s);
      let left = b.s * dt, guard = 0, excl = null;
      while (left > 0 && guard++ < 5 && b.life > 0) {
        const h = phys.cast(b.p, b.d, left, b.mask, excl);
        if (!h) { b.p.addScaledVector(b.d, left); break; }
        b.p.addScaledVector(b.d, h.t); left -= h.t; excl = h.collider;
        this.impact(b, h, fx);
        b.p.addScaledVector(b.d, .004);
      }
      if (b.life <= 0 || b.p.y < -2) this.list.splice(i, 1);
    }
  }

  impact(b, h, fx) {
    const m = h.meta, game = this.game;
    if (m.kind === 'limb') {
      m.char.hit(m.part, b.p, b.d, b.dmg, { owner: b.owner, pellet: !!b.def.pellets, gun: b.def });
      const soft = !['chest', 'pelvis', 'head'].includes(m.part);
      if (b.dmg > (soft ? 20 : 40)) { b.dmg *= soft ? .6 : .4; b.s *= .7; b.mask &= ~charBit(m.char.idx); m.char.exitWound(m.part, b.p, b.d); } else b.life = 0;
      return;
    }
    if (m.kind === 'glass') { m.break(b.p, b.d); b.dmg *= .9; return; }
    fx.impact(b.p, h.n, m.surf, b.d, m.kind === 'static');
    game.audio.at(m.surf === 'metal' ? 'ping' : m.surf === 'wood' ? 'thunk' : 'crack', b.p, .35);
    if (m.body && m.body.isDynamic()) m.body.applyImpulseAtPoint({ x: b.d.x * b.dmg * .06, y: b.d.y * b.dmg * .06, z: b.d.z * b.dmg * .06 }, b.p, true);
    if (m.item && m.item.kind === 'nade') { game.explode(m.item); }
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
