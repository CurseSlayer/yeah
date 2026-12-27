// Damage you can see. Bullets push the skin in and leave a torn hole, big rounds and clubs cave the bone in, and the way out is worse than the way in.
import * as THREE from 'three';
import { V, Q, clamp, lerp } from './physics.js';
import { Kit } from './mesh.js';
import { dice } from './charmesh.js';

const _a = V(), _b = V(), _c = V(), _p = V(), _n = V(), _r = V(), _q = Q(), Z = V(0, 0, 1), ray = new THREE.Ray();
// Where a line first meets the skin of a part, in that part's own space
export function skin(geo, from, dir) {
  const p = geo.attributes.position, ix = (geo.full || geo.index).array; ray.origin.copy(from); ray.direction.copy(dir); let best = null, bt = 9; for (let i = 0; i < ix.length; i += 3) { _a.fromBufferAttribute(p, ix[i]); if (_c.subVectors(_a, from).addScaledVector(dir, -_c.dot(dir)).lengthSq() > .02) continue; _b.fromBufferAttribute(p, ix[i + 1]); _c.fromBufferAttribute(p, ix[i + 2]); if (!ray.intersectTriangle(_a, _b, _c, true, _p)) continue; const t = _p.distanceTo(from); if (t < bt) { bt = t; best = _p.clone(); } } return best;
}
const CORE = [.028, .002, .002], RIM = [.19, .012, .012], BRUISE = [.075, .022, .055], SOOT = [.012, .011, .01];
// Push the surface in (or, with a negative depth, out) around p. Returns how many corners moved
export function dent(geo, p, d, r, h, { core = CORE, rim = RIM, paint = 1, rough = .35 } = {}) {
  const pos = geo.attributes.position, nor = geo.attributes.normal, col = geo.attributes.color; let n = 0;
  for (let i = 0; i < pos.count; i++) {
    _r.set(pos.getX(i) - p.x, pos.getY(i) - p.y, pos.getZ(i) - p.z); const l = _r.dot(d); if (l > r * 1.25 || l < -r) continue; _r.addScaledVector(d, -l); const q = _r.length() / r; if (q >= 1.35) continue;
    const j = 1 + rough * Math.sin(pos.getX(i) * 911 + pos.getY(i) * 577 + pos.getZ(i) * 733), a = q * j; if (paint) { const k = clamp((1.3 - a) / .75, 0, 1) * paint, c = a < .5 ? core : rim; col.setXYZ(i, lerp(col.getX(i), c[0], k), lerp(col.getY(i), c[1], k), lerp(col.getZ(i), c[2], k)); if (geo.wet) geo.wet[i] = 1; }
    if (q >= 1) continue; const e = 1 - q * q, m = h * e * e * (1 + rough * .4 * Math.sin(i * 1.7)), s = h * 4 * q * e / r; pos.setXYZ(i, pos.getX(i) + d.x * m, pos.getY(i) + d.y * m, pos.getZ(i) + d.z * m); if (q > .01) { _n.fromBufferAttribute(nor, i).addScaledVector(_r.normalize(), -s).normalize(); nor.setXYZ(i, _n.x, _n.y, _n.z); } n++;
  }
  pos.needsUpdate = nor.needsUpdate = col.needsUpdate = true; geo.boundingSphere = null; return n;
}
export const bruise = (geo, p, d, r, k) => dent(geo, p, d, r, -.004 * k, { core: BRUISE, rim: BRUISE, paint: .55 * k, rough: .15 });
export const scorch = (geo, p, d, r, h) => dent(geo, p, d, r, h, { core: SOOT, rim: [.09, .085, .07], paint: .9 });

// ---- caved in ----
// Bone gives way as one piece: everything on the struck side is pushed back to a shallow bowl, and what is squeezed goes out sideways.
// The same sum moves the skin, the face, the helmet and any wound that was already there, so they stay together.
// b: { p, d, k, kind, r }, all in the part's own space. kind 0 is a skull, 1 the shaft of a limb, 2 a hand, a foot or a rib cage
const wild = (x, y, z) => { const a = Math.sin(x * 97 + Math.sin(y * 83 + 1) * 1.9 + z * 31), b = Math.sin(y * 109 + Math.sin(z * 71 + 2) * 2.1 - x * 23), c = Math.sin(z * 121 + Math.sin(x * 89) * 1.7 + y * 37); return a * b * .55 + b * c * .45 + Math.sin(x * 283 + c * 2) * Math.sin(y * 311 + a * 2) * .3; };
export function squash(v, b) {
  const { p, d, k, r, kind } = b;
  if (kind === 1) { // the shaft kinks and flattens where it broke
    const y = (v.y - p.y) / (r * 1.15), f = k * Math.exp(-y * y), w = v.x * d.x + v.z * d.z, n = f * (1 + .5 * wild(v.x, v.y, v.z)); v.x += d.x * (r * .5 * f - w * .62 * n); v.z += d.z * (r * .5 * f - w * .62 * n); const u = v.x * -d.z + v.z * d.x; v.x += -d.z * u * .34 * f; v.z += d.x * u * .34 * f; v.y += r * .05 * n * Math.sign(y); return f;
  }
  const cx = 0, cy = kind ? 0 : .014 * r / .1, cz = 0, x = v.x - cx, y = v.y - cy, z = v.z - cz, u = -(x * d.x + y * d.y + z * d.z), px = x + d.x * u, py = y + d.y * u, pz = z + d.z * u, q = Math.hypot(px, py, pz), a = Math.hypot(px - (p.x - cx + d.x * b.u0), py - (p.y - cy + d.y * b.u0), pz - (p.z - cz + d.z * b.u0)) / r, neck = kind ? 1 : clamp((v.y + r * 1.02) / (r * .34), 0, 1), lim = r * (kind ? .5 - .55 * k : .74 - 1.06 * k) + r * (kind ? .34 : .5 + .22 * k) * a * a, n = wild(v.x, v.y, v.z);
  let f = 0; b.a = a; if (u > lim) { const t = lim + (u - lim) * .1 + r * .06 * k * k * n, m = (u - t) * neck; f = clamp(m / (r * .4), 0, 1); v.x += d.x * m; v.y += d.y * m; v.z += d.z * m; } const out = 1 + (kind ? .16 : .15) * k * neck * clamp(1 - Math.abs(u) / (r * 1.4), 0, 1), e = out - 1; if (q > 1e-4) { v.x += px * e; v.y += py * e; v.z += pz * e; } return f;
}
export const blow = (p, d, k, r, kind) => { const b = { p: p.clone(), d: d.clone(), k, r, kind }; if (kind === 1) { b.d.y = 0; if (b.d.lengthSq() < 1e-4) b.d.set(1, 0, 0); b.d.normalize(); } b.u0 = -(p.x * d.x + (p.y - (kind ? 0 : .014 * r / .1)) * d.y + p.z * d.z); return b; };
export function crush(geo, b, paint) {
  const pos = geo.attributes.position, col = geo.attributes.color, nor = geo.attributes.normal; for (let i = 0; i < pos.count; i++) {
    _p.fromBufferAttribute(pos, i); const f = squash(_p, b); if (f < .003) continue; pos.setXYZ(i, _p.x, _p.y, _p.z); _n.fromBufferAttribute(nor, i); const j = wild(_p.x * 2, _p.y * 2, _p.z * 2); _n.addScaledVector(b.d, -f * .7).add(_q3.set(j, wild(_p.y, _p.z, _p.x), -j).multiplyScalar(f * .45)).normalize(); nor.setXYZ(i, _n.x, _n.y, _n.z);
    if (paint) { const e = b.kind === 1 ? f : clamp(1.15 - b.a * .95, 0, 1) * Math.min(1, f * 3), a = clamp(e * 1.7 - .5 + j * .55, 0, .96) * paint, c = e > .72 && j > -.25 ? CORE : RIM; col.setXYZ(i, lerp(col.getX(i), c[0], a), lerp(col.getY(i), c[1], a), lerp(col.getZ(i), c[2], a)); if (geo.wet && a > .3) geo.wet[i] = 1; }
  }
  pos.needsUpdate = col.needsUpdate = nor.needsUpdate = true; geo.boundingSphere = null;
}
const _q3 = V();

let _m; const mat = () => (_m ||= new THREE.MeshStandardMaterial({ vertexColors: true, roughness: .24, side: THREE.DoubleSide }));
const cache = {};
// The torn part itself, about 1 across, facing +Z: entry, exit, slash, crater (bone showing), plate (a hole in armour)
function hole(kind, v) {
  if (cache[kind + v]) return cache[kind + v]; const rnd = dice(v * 77 + kind.length * 13 + 5), k = new Kit(), fan = (n, r0, r1, z0, z1, c, jag, sy = 1) => { const P = [], I = []; for (let i = 0; i <= n; i++) { const a = i % n / n * 6.2832, j = 1 + (i % n % 2 ? jag : -jag) * (.5 + ((i % n * 7 + v * 3) % 5) / 5); P.push(Math.cos(a) * r0, Math.sin(a) * r0 * sy, z0, Math.cos(a) * r1 * j, Math.sin(a) * r1 * j * sy, z1); if (i < n) I.push(i * 2, i * 2 + 1, i * 2 + 2, i * 2 + 2, i * 2 + 1, i * 2 + 3); } const g = new THREE.BufferGeometry(); g.setAttribute('position', new THREE.Float32BufferAttribute(P, 3)); g.setIndex(I); g.computeVertexNormals(); g.setAttribute('uv', new THREE.Float32BufferAttribute(new Float32Array(P.length / 3 * 2), 2)); k.add(g, c); };
  const flaps = (n, r, len, c, lift) => { for (let i = 0; i < n; i++) { const a = (i + rnd(.6)) / n * 6.283, w = r * rnd(.35, .6), l = len * rnd(.6, 1.2); k.box(l, w, .035, c[i % c.length], Math.cos(a) * (r + l * .35), Math.sin(a) * (r + l * .35), lift * rnd(.4, 1), 0, -lift * 2.2, a); } }, shards = (n, r, s, lift) => { for (let i = 0; i < n; i++) { const a = rnd(6.283), q = r * rnd(.6, 1.15); k.add(new THREE.TetrahedronGeometry(s * rnd(.6, 1.2)), i % 3 ? '#e2d6b8' : '#b99c86', Math.cos(a) * q, Math.sin(a) * q, lift * rnd(.2, 1), rnd(6), rnd(6), rnd(6), [1, 1.7, .45]); } }, meat = (n, r, s) => { for (let i = 0; i < n; i++) { const a = rnd(6.283), q = r * Math.sqrt(rnd()); k.ball(s * rnd(.6, 1.2), ['#7d1210', '#560a0a', '#91251d', '#3c0607'][i % 4], Math.cos(a) * q, Math.sin(a) * q, .01, [1, .8, .5], 6); } };
  if (kind === 'entry') { fan(14, 0, .5, -.04, .05, '#120203', .1); fan(14, .46, .8, .06, .0, '#5e0b0b', .16); meat(4, .5, .09); }
  else if (kind === 'exit') { fan(16, 0, .62, -.1, .06, '#170203', .2); fan(16, .55, 1, .1, .0, '#6b0d0c', .3); meat(14, .75, .15); flaps(9, .62, .5, ['#7d1512', '#4d0808', '#a2574a'], .22); }
  else if (kind === 'crater') { fan(18, 0, .75, -.16, .02, '#1c0304', .2); fan(18, .7, 1.08, .06, .0, '#6b0d0c', .28); meat(16, .7, .16); shards(11, .85, .16, .12); flaps(7, .85, .36, ['#6b0f0d', '#8c3a30'], .16); }
  else if (kind === 'cave') { // an opened skull: broken plates standing up round what was inside
    fan(22, 0, .8, -.3, -.02, '#1a0304', .16); fan(22, .74, 1.12, .05, -.02, '#5e0b0b', .3); for (let i = 0; i < 26; i++) { const a = rnd(6.283), q = .62 * Math.sqrt(rnd()); k.ball(.13 * rnd(.6, 1.2), ['#8d4a46', '#a5655c', '#6d1f1e', '#7d1210', '#b07a6c'][i % 5], Math.cos(a) * q, Math.sin(a) * q, -.13 + rnd(.09), [1.2, .8, .6], 7); } shards(17, .84, .24, .13); shards(7, .45, .13, .0); flaps(11, .92, .42, ['#6b0f0d', '#8c3a30', '#a2574a'], .15); }
  else if (kind === 'break') { // both ends of a bone, through the skin
    fan(16, 0, .7, -.1, .0, '#170203', .22, .7); fan(16, .62, 1.1, .05, -.02, '#6b0d0c', .3, .7); meat(16, .65, .15); for (const s of [-1, 1]) { k.box(.17, .62, .16, '#dccfae', s * .07, s * .16, .2, .55 * s, .1, s * .34).box(.1, .1, .1, '#7d1512', s * .13, s * .42, .33); } shards(9, .5, .17, .26); flaps(7, .8, .36, ['#6b0f0d', '#8c3a30'], .16); }
  else if (kind === 'bone') { fan(14, 0, .6, -.05, .05, '#170203', .2); fan(14, .55, 1, .08, .0, '#6b0d0c', .25); meat(9, .6, .14); shards(5, .4, .2, .3); k.box(.2, .75, .18, '#e6dbc0', .05, .05, .22, .7, .2, .5); }
  else if (kind === 'slash') { fan(22, 0, .85, -.12, .03, '#1a0304', .08, .13); fan(22, .8, 1.12, .05, 0, '#7a1512', .1, .24); for (let i = 0; i < 9; i++) k.ball(.055 * rnd(.7, 1.3), i % 3 ? '#6b0f0d' : '#c99a6a', (i / 8 - .5) * 1.3, rnd(-.05, .05), .0, [1.4, .7, .4], 6); }
  else { fan(12, 0, .55, -.06, .05, '#060606', .12); fan(12, .5, 1, .07, 0, '#77735f', .3); flaps(7, .6, .3, ['#8a8468', '#4b4a40'], .16); }
  return (cache[kind + v] = k.geo());
}
export function tear(kind, at, out, size, spin, stretch) {
  const m = new THREE.Mesh(hole(kind, (spin * 3 | 0) % 3), mat()); m.position.copy(at).addScaledVector(out, .0015); m.quaternion.setFromUnitVectors(Z, out).multiply(_q.setFromAxisAngle(Z, spin)); m.scale.set(size * (stretch || 1), size, size); m.receiveShadow = true; m.isTear = true; return m;
}
