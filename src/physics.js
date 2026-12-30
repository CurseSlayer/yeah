// Thin layer over Rapier: collision groups, ray helpers and render interpolation.
import RAPIER from '../vendor/rapier.mjs';
import * as THREE from 'three';

export { RAPIER };
export const DT = 1 / 120;
export const STATIC = 1, PROP = 2, HULL = 4, SMALL = 8;
// Sixteen collision bits: four for the world and twelve for people. When there are more people than bits, some share one
export const MAXC = 12, CHARS = 0xfff0, charBit = i => 1 << (i < 8 ? 8 + i : i - 4);
// The collision bit fewest of the others nearby are using
export const freeBit = (chars, self) => { let best = 0, n = 1e9; for (let i = 0; i < MAXC; i++) { const b = charBit(i), k = chars.reduce((a, c) => a + (c !== self && c.bit === b ? c.far ? .01 : c.alive ? 1 : .5 : 0), 0); if (k < n - 1e-6) { n = k; best = b; } } return best; };
export const grp = (member, filter) => ((((member & 0xffff) << 16) | (filter & 0xffff)) >>> 0);
export const V = (x = 0, y = 0, z = 0) => new THREE.Vector3(x, y, z);
export const Q = () => new THREE.Quaternion();
export const clamp = (v, a, b) => (v < a ? a : v > b ? b : v);
export const lerp = (a, b, t) => a + (b - a) * t;
export const smooth = t => { t = clamp(t, 0, 1); return t * t * (3 - 2 * t); };
export const rand = (a = 1, b) => (b === undefined ? Math.random() * a : a + Math.random() * (b - a));
export const pick = a => a[(Math.random() * a.length) | 0];
export const angDiff = (a, b) => { let d = (a - b) % (Math.PI * 2); if (d > Math.PI) d -= Math.PI * 2; if (d < -Math.PI) d += Math.PI * 2; return d; };

export class Phys {
  static async init() { await RAPIER.init(); }

  constructor() {
    this.world = new RAPIER.World({ x: 0, y: -9.81, z: 0 });
    this.world.timestep = DT;
    this.world.numSolverIterations = 6;
    this.meta = new Map();
    this.synced = new Set();
    this.away = new Set(); // people the engine is not looking after just now: see distant.js
    this.ray = new RAPIER.Ray({ x: 0, y: 0, z: 0 }, { x: 0, y: 0, z: 1 });
  }

  tag(collider, meta) { this.meta.set(collider.handle, this.last = meta); this.rec?.push(collider); return collider; }

  staticBox(x, y, z, hx, hy, hz, meta, ry = 0, tilt) {
    const d = RAPIER.ColliderDesc.cuboid(hx, hy, hz).setTranslation(x, y, z)
      .setCollisionGroups(grp(STATIC, 0xffff)).setFriction(.8).setRestitution(.15);
    if (tilt) d.setRotation(tilt); else if (ry) d.setRotation({ x: 0, y: Math.sin(ry / 2), z: 0, w: Math.cos(ry / 2) });
    return this.tag(this.world.createCollider(d), { kind: 'static', surf: 'concrete', ...meta });
  }

  // Nearest hit along a ray. Returns {t, collider, meta, nx, ny, nz} or null.
  // skip: people (and what they hold) the ray goes straight through
  cast(o, d, max, filter, exclCollider, exclBody, skip) {
    this.ray.origin.x = o.x; this.ray.origin.y = o.y; this.ray.origin.z = o.z;
    this.ray.dir.x = d.x; this.ray.dir.y = d.y; this.ray.dir.z = d.z;
    const h = this.world.castRayAndGetNormal(this.ray, max, true, undefined, grp(0xffff, filter), exclCollider, exclBody, skip && (c => { const m = this.meta.get(c.handle); return !m || !(skip.has(m) || m.char && skip.has(m.char) || m.veh && skip.has(m.veh) || m.item?.holder && skip.has(m.item.holder)); }));
    if (this.away.size && filter & CHARS) { const f = this.castAway(o, d, h ? h.timeOfImpact : max, filter, skip); if (f) return f; }
    if (!h) return null;
    return { t: h.timeOfImpact, collider: h.collider, meta: this.meta.get(h.collider.handle) || {}, n: V(h.normal.x, h.normal.y, h.normal.z) };
  }

  // The same for people who are off its books, limb by limb
  castAway(o, d, max, filter, skip) {
    let best = null; for (const c of this.away) {
      if (!(filter & c.bit) || skip?.has(c)) continue; const p = c.parts.pelvis.p, x = p.x - o.x, y = p.y - o.y, z = p.z - o.z, t = x * d.x + y * d.y + z * d.z; if (t < -1.3 || t > max + 1.3 || x * x + y * y + z * z - t * t > 1.7) continue;
      for (const q of c.list) for (let col = q.col; col; col = col === q.neck ? null : q.neck) { if (!q.attached || skip?.has(this.meta.get(col.handle))) continue; const s = col.solid ||= { shape: col.shape, p: V().copy(col.translationWrtParent() || { x: 0, y: 0, z: 0 }), q: Q().copy(col.rotationWrtParent() || { x: 0, y: 0, z: 0, w: 1 }) }; _p.copy(s.p).applyQuaternion(q.q).add(q.p); const h = s.shape.castRayAndGetNormal(this.ray, _p, _sq.copy(q.q).multiply(s.q), max, true); if (h && h.timeOfImpact < max) { max = h.timeOfImpact; best = { t: max, collider: col, meta: this.meta.get(col.handle), n: V(h.normal.x, h.normal.y, h.normal.z) }; } }
    } return best;
  }

  overlap(pos, radius, filter, cb) {
    this.world.intersectionsWithShape(pos, { x: 0, y: 0, z: 0, w: 1 }, new RAPIER.Ball(radius), c => cb(this.meta.get(c.handle) || {}, c) !== false, undefined, grp(0xffff, filter));
  }

  sync(body, obj) {
    const s = { body, obj, p0: V(), q0: Q(), p1: V(), q1: Q() };
    s.p0.copy(body.translation()); s.p1.copy(s.p0); s.q0.copy(body.rotation()); s.q1.copy(s.q0);
    obj.position.copy(s.p1); obj.quaternion.copy(s.q1);
    body.syncEntry = s;
    this.synced.add(s);
    return s;
  }

  snap(body) { const s = body.syncEntry; if (s) { s.p0.copy(body.translation()); s.p1.copy(s.p0); s.q0.copy(body.rotation()); s.q1.copy(s.q0); } }

  // Take a body out of the world or put it back. Rapier's own setEnabled(false) can leave a body's old contacts alive,
  // and those then push some unrelated body about. A fixed body with its colliders off has no part in the solver.
  enable(body, on) {
    for (let i = 0; i < body.numColliders(); i++) body.collider(i).setEnabled(on);
    body.setBodyType(on ? RAPIER.RigidBodyType.Dynamic : RAPIER.RigidBodyType.Fixed, on);
  }

  removeBody(body) {
    if (body.syncEntry) this.synced.delete(body.syncEntry);
    for (let i = 0; i < body.numColliders(); i++) this.meta.delete(body.collider(i).handle);
    this.world.removeRigidBody(body);
  }

  step() {
    this.world.step();
    for (const s of this.synced) {
      if (s.body.isSleeping()) { if (!s.still) { s.p0.copy(s.p1); s.q0.copy(s.q1); s.still = true; } continue; }
      s.still = false;
      s.p0.copy(s.p1); s.q0.copy(s.q1);
      s.p1.copy(s.body.translation()); s.q1.copy(s.body.rotation());
    }
  }

  // Blend the two latest physics states so motion is smooth at any frame rate.
  interpolate(a) {
    for (const s of this.synced) {
      s.obj.position.lerpVectors(s.p0, s.p1, a);
      s.obj.quaternion.slerpQuaternions(s.q0, s.q1, a);
    }
  }
}

const _sq = Q(), _x = V(), _y = V(), _z = V(), _d = V(), _p = V(), _u = V(), _l = V(), _m = new THREE.Matrix4();
function basisQ(out, x, minusY) {
  _y.copy(minusY).negate(); _z.crossVectors(x, _y).normalize(); _x.crossVectors(_y, _z).normalize();
  return out.setFromRotationMatrix(_m.makeBasis(_x, _y, _z));
}

// Two-bone IK. Bones point down their local -Y and hinge around local X.
// flex=+1 bends like an elbow, flex=-1 bends like a knee. Returns true if the target is in reach.
export function ik2(root, target, a, b, pole, flex, qUpper, qLower) {
  _d.subVectors(target, root);
  let dist = _d.length();
  const ok = dist <= a + b;
  if (dist < 1e-4) { _d.set(0, -1, 0); dist = 1e-4; } else _d.divideScalar(dist);
  dist = clamp(dist, Math.abs(a - b) + .02, (a + b) * .998);
  _p.copy(pole).addScaledVector(_d, -pole.dot(_d));
  if (_p.lengthSq() < 1e-6) _p.set(_d.y, _d.z, _d.x).addScaledVector(_d, -(_d.y * _d.x + _d.z * _d.y + _d.x * _d.z));
  _p.normalize();
  const c = clamp((a * a + dist * dist - b * b) / (2 * a * dist), -1, 1), s = Math.sqrt(1 - c * c);
  _u.copy(_d).multiplyScalar(c).addScaledVector(_p, s);
  _l.copy(_d).multiplyScalar(dist).addScaledVector(_u, -a).normalize();
  const ax = new THREE.Vector3().crossVectors(_p, _d).normalize().multiplyScalar(flex);
  basisQ(qUpper, ax, _u.clone());
  basisQ(qLower, ax, _l.clone());
  return ok;
}
