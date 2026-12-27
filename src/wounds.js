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

let _m; const mat = () => (_m ||= new THREE.MeshStandardMaterial({ vertexColors: true, roughness: .24, side: THREE.DoubleSide }));
const cache = {};
// The torn part itself, about 1 across, facing +Z: entry, exit, slash, crater (bone showing), plate (a hole in armour)
function hole(kind, v) {
  if (cache[kind + v]) return cache[kind + v]; const rnd = dice(v * 77 + kind.length * 13 + 5), k = new Kit(), fan = (n, r0, r1, z0, z1, c, jag, sy = 1) => { const P = [], I = []; for (let i = 0; i <= n; i++) { const a = i % n / n * 6.2832, j = 1 + (i % n % 2 ? jag : -jag) * (.5 + ((i % n * 7 + v * 3) % 5) / 5); P.push(Math.cos(a) * r0, Math.sin(a) * r0 * sy, z0, Math.cos(a) * r1 * j, Math.sin(a) * r1 * j * sy, z1); if (i < n) I.push(i * 2, i * 2 + 1, i * 2 + 2, i * 2 + 2, i * 2 + 1, i * 2 + 3); } const g = new THREE.BufferGeometry(); g.setAttribute('position', new THREE.Float32BufferAttribute(P, 3)); g.setIndex(I); g.computeVertexNormals(); g.setAttribute('uv', new THREE.Float32BufferAttribute(new Float32Array(P.length / 3 * 2), 2)); k.add(g, c); };
  const flaps = (n, r, len, c, lift) => { for (let i = 0; i < n; i++) { const a = (i + rnd(.6)) / n * 6.283, w = r * rnd(.35, .6), l = len * rnd(.6, 1.2); k.box(l, w, .035, c[i % c.length], Math.cos(a) * (r + l * .35), Math.sin(a) * (r + l * .35), lift * rnd(.4, 1), 0, -lift * 2.2, a); } }, shards = (n, r, s, lift) => { for (let i = 0; i < n; i++) { const a = rnd(6.283), q = r * rnd(.6, 1.15); k.add(new THREE.TetrahedronGeometry(s * rnd(.6, 1.2)), i % 3 ? '#e2d6b8' : '#b99c86', Math.cos(a) * q, Math.sin(a) * q, lift * rnd(.2, 1), rnd(6), rnd(6), rnd(6), [1, 1.7, .45]); } }, meat = (n, r, s) => { for (let i = 0; i < n; i++) { const a = rnd(6.283), q = r * Math.sqrt(rnd()); k.ball(s * rnd(.6, 1.2), ['#7d1210', '#560a0a', '#91251d', '#3c0607'][i % 4], Math.cos(a) * q, Math.sin(a) * q, .01, [1, .8, .5], 6); } };
  if (kind === 'entry') { fan(14, 0, .5, -.04, .05, '#120203', .1); fan(14, .46, .8, .06, .0, '#5e0b0b', .16); meat(4, .5, .09); }
  else if (kind === 'exit') { fan(16, 0, .62, -.1, .06, '#170203', .2); fan(16, .55, 1, .1, .0, '#6b0d0c', .3); meat(14, .75, .15); flaps(9, .62, .5, ['#7d1512', '#4d0808', '#a2574a'], .22); }
  else if (kind === 'crater') { fan(18, 0, .75, -.16, .02, '#1c0304', .2); fan(18, .7, 1.08, .06, .0, '#6b0d0c', .28); meat(16, .7, .16); shards(11, .85, .16, .12); flaps(7, .85, .36, ['#6b0f0d', '#8c3a30'], .16); }
  else if (kind === 'bone') { fan(14, 0, .6, -.05, .05, '#170203', .2); fan(14, .55, 1, .08, .0, '#6b0d0c', .25); meat(9, .6, .14); shards(5, .4, .2, .3); k.box(.2, .75, .18, '#e6dbc0', .05, .05, .22, .7, .2, .5); }
  else if (kind === 'slash') { fan(22, 0, .85, -.12, .03, '#1a0304', .08, .13); fan(22, .8, 1.12, .05, 0, '#7a1512', .1, .24); for (let i = 0; i < 9; i++) k.ball(.055 * rnd(.7, 1.3), i % 3 ? '#6b0f0d' : '#c99a6a', (i / 8 - .5) * 1.3, rnd(-.05, .05), .0, [1.4, .7, .4], 6); }
  else { fan(12, 0, .55, -.06, .05, '#060606', .12); fan(12, .5, 1, .07, 0, '#77735f', .3); flaps(7, .6, .3, ['#8a8468', '#4b4a40'], .16); }
  return (cache[kind + v] = k.geo());
}
export function tear(kind, at, out, size, spin, stretch) {
  const m = new THREE.Mesh(hole(kind, (spin * 3 | 0) % 3), mat()); m.position.copy(at).addScaledVector(out, .0015); m.quaternion.setFromUnitVectors(Z, out).multiply(_q.setFromAxisAngle(Z, spin)); m.scale.set(size * (stretch || 1), size, size); m.receiveShadow = true; m.isTear = true; return m;
}
