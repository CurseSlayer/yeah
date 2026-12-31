// Damage you can see. Bullets push the skin in and leave a torn hole, big rounds and clubs cave the bone in, and the way out is worse than the way in.
import * as THREE from 'three';
import { V, Q, clamp, lerp } from './physics.js';
import { Kit, merge } from './mesh.js';
import { dice } from './charmesh.js';
import { shaft, blade } from './bone.js';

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
const wild = (x, y, z) => { const a = Math.sin(x * 97 + Math.sin(y * 83 + 1) * 1.9 + z * 31), b = Math.sin(y * 109 + Math.sin(z * 71 + 2) * 2.1 - x * 23), c = Math.sin(z * 121 + Math.sin(x * 89) * 1.7 + y * 37); return a * b * .55 + b * c * .45 + Math.sin(x * 283 + c * 2) * Math.sin(y * 311 + a * 2) * .1; };
export function squash(v, b) {
  const { p, d, k, r, kind } = b, soft = b.soft ?? 1; // soft: a bullet goes through a skull, it does not flatten it
  if (kind === 1) { // the shaft kinks and flattens where it broke
    const y = (v.y - p.y) / (r * 1.15), f = k * Math.exp(-y * y), w = v.x * d.x + v.z * d.z, n = f * (1 + .5 * wild(v.x, v.y, v.z)); v.x += d.x * (r * .5 * f - w * .62 * n); v.z += d.z * (r * .5 * f - w * .62 * n); const u = v.x * -d.z + v.z * d.x; v.x += -d.z * u * .34 * f; v.z += d.x * u * .34 * f; v.y += r * .05 * n * Math.sign(y); return f;
  }
  const cx = 0, cy = kind ? 0 : .014 * r / .1, cz = 0, x = v.x - cx, y = v.y - cy, z = v.z - cz, u = -(x * d.x + y * d.y + z * d.z), px = x + d.x * u, py = y + d.y * u, pz = z + d.z * u, q = Math.hypot(px, py, pz), a = Math.hypot(px - (p.x - cx + d.x * b.u0), py - (p.y - cy + d.y * b.u0), pz - (p.z - cz + d.z * b.u0)) / r, neck = kind ? 1 : clamp((v.y + r * 1.02) / (r * .34), 0, 1), lim = r * (kind ? .5 - .55 * k : .74 - 1.06 * k) + r * (kind ? .34 : .5 + .22 * k) * a * a, n = wild(v.x, v.y, v.z);
  let f = 0; b.a = a; if (u > lim) { const t = lim + (u - lim) * .1 + r * .06 * k * k * n, m = (u - t) * neck * soft; f = clamp(m / (r * .4), 0, 1); v.x += d.x * m; v.y += d.y * m; v.z += d.z * m; } const out = 1 + (kind ? .16 : .15) * k * neck * clamp(1 - Math.abs(u) / (r * 1.4), 0, 1), e = (out - 1) * soft; if (q > 1e-4) { v.x += px * e; v.y += py * e; v.z += pz * e; } return f;
}
export const blow = (p, d, k, r, kind) => { const b = { p: p.clone(), d: d.clone(), k, r, kind }; if (kind === 1) { b.d.y = 0; if (b.d.lengthSq() < 1e-4) b.d.set(1, 0, 0); b.d.normalize(); } b.u0 = -(p.x * d.x + (p.y - (kind ? 0 : .014 * r / .1)) * d.y + p.z * d.z); return b; };
export function crush(geo, b, paint) {
  const pos = geo.attributes.position, col = geo.attributes.color, nor = geo.attributes.normal; for (let i = 0; i < pos.count; i++) {
    _p.fromBufferAttribute(pos, i); const f = squash(_p, b); pos.setXYZ(i, _p.x, _p.y, _p.z); if (f < .003) continue; _n.fromBufferAttribute(nor, i); const j = wild(_p.x * 2, _p.y * 2, _p.z * 2); _n.addScaledVector(b.d, -f * .7).add(_q3.set(j, wild(_p.y, _p.z, _p.x), -j).multiplyScalar(f * .45)).normalize(); nor.setXYZ(i, _n.x, _n.y, _n.z);
    if (paint) { const e = b.kind === 1 ? f : clamp(1.15 - b.a * .95, 0, 1) * Math.min(1, f * 3), a = clamp(e * 1.7 - .5 + j * .55, 0, .96) * paint, c = e > .72 && j > -.25 ? CORE : RIM; col.setXYZ(i, lerp(col.getX(i), c[0], a), lerp(col.getY(i), c[1], a), lerp(col.getZ(i), c[2], a)); if (geo.wet && a > .3) geo.wet[i] = 1; }
  }
  pos.needsUpdate = col.needsUpdate = nor.needsUpdate = true; geo.boundingSphere = null;
}
const _q3 = V();

// A wound goes in below the skin, but the skin over it is still one piece. So its depth is written as if it lay three centimetres
// nearer, as long as it faces you: you look down into the hole, and an arm in front of it still hides it
let _m; const mat = () => { if (_m) return _m; _m = new THREE.MeshStandardMaterial({ vertexColors: true, roughness: .24, side: THREE.DoubleSide }); _m.onBeforeCompile = o => { o.vertexShader = o.vertexShader.replace('#include <project_vertex>', `#include <project_vertex>
  { float away = length(mvPosition.xyz), face = dot(normalize(normalMatrix * vec3(0., 0., 1.)), -mvPosition.xyz / away); vec4 near = projectionMatrix * vec4(mvPosition.xyz * (1. - min(.3, .03 * smoothstep(.05, .4, face) / away)), 1.); gl_Position.z = near.z / near.w * gl_Position.w; }`); }; return _m; };
const cache = {}, _h = new THREE.Color(), _i = new THREE.Color();
// From the inside out, as it is cut: dark hollow, muscle, its pale sheath, fat, skin, and the bruise round it. fat: how thick it lies there
const cut = fat => [[0, '#0a0102'], [.2, '#240405'], [.36, '#5c100d'], [.48, '#8a2019'], [.6, '#8f251c'], [.65, '#9c5f50'], [.67, '#a5814c'], [.67 + fat, '#a8804a'], [.71 + fat, '#8f463a'], [.78 + fat, '#5a1613'], [1, '#2c0505']];
const FLESH = [[0, '#0a0102'], [.28, '#240304'], [.45, '#5a0b0a'], [.6, '#8a1f18'], [.8, '#5a0a0a'], [1, '#2c0505']];
// One torn surface: rings of points from the bottom of the hole up over a swollen lip and down under the skin again,
// ragged all round and pulled out into points where the skin ripped. fat is how much yellow shows in the lip
function rag(rnd, { deep = .1, lip = .08, rips = 7, len = .5, sy = 1, stops = FLESH, m = 9, n = 60, fat = .5, lump = .05, fib = 0 }) {
  const P = [], C = [], I = [], ray = Array.from({ length: rips }, (_, i) => [(i + rnd(.8)) / rips * 6.283, rnd(.07, .2), len * rnd(.15, .7)]), h = [rnd(6), rnd(6), rnd(6), rnd(6)];
  for (let j = 0; j <= m; j++) for (let i = 0; i <= n; i++) {
    const a = i % n / n * 6.2832, t = j / m, S = Math.sin; let rip = 0; for (const [b, w, l] of ray) { const d = Math.atan2(S(a - b), Math.cos(a - b)); rip += l * Math.exp(-d * d / (w * w)); }
    const r = t * (1 + (.1 * S(a * 3 + h[0]) + .07 * S(a * 7 + h[1]) + .05 * S(a * 17 + h[2]) + rip) * t * t), u = Math.min(1, t / .58), g = S(a * 11 + t * 9 + h[1]) * S(t * 15 + a * 5 + h[3]);
    P.push(Math.cos(a) * r, S(a) * r * sy, (t < .58 ? lerp(-deep, lip, u * u * (3 - 2 * u)) : lerp(lip, -.05, ((t - .58) / .42) ** 1.2)) * (1 + .35 * S(a * 5 + h[2])) + g * lump * (1 - t * .8));
    const q = clamp(t + g * .09, 0, 1); let k = 0; while (k < stops.length - 2 && stops[k + 1][0] < q) k++; const [t0, c0] = stops[k], [t1, c1] = stops[k + 1]; _h.set(c0).lerp(_i.set(c1), clamp((q - t0) / (t1 - t0), 0, 1)); const y = clamp((S(a * 9 + h[0]) * S(a * 23 + h[3]) + .1) * 3, 0, 1) * Math.exp(-(((t - .66) / .07) ** 2)) * fat; _h.lerp(_i.set('#ab8650'), y * .8); _h.multiplyScalar(1 + .25 * S(a * 31 + t * 20)); if (fib && t > .2 && t < .64) { const x = Math.cos(a) * r; _h.multiplyScalar(1 + .3 * S(x * 26 + h[1])).lerp(_i.set('#b98474'), Math.max(0, S(x * 15 + h[2]) - .72) * .8); } if (t > .5) _h.lerp(_i.set('#4d0c0a'), clamp((t - .5) * 2.4, 0, .5) + Math.min(.4, rip * 1.8)); /* soaked, and more so where it tore */ C.push(_h.r, _h.g, _h.b);
    if (j < m && i < n) { const o = j * (n + 1) + i; I.push(o, o + n + 1, o + 1, o + 1, o + n + 1, o + n + 2); }
  }
  return done(P, C, I);
}
const done = (P, C, I) => { const g = new THREE.BufferGeometry(); g.setAttribute('position', new THREE.Float32BufferAttribute(P, 3)); g.setAttribute('color', new THREE.Float32BufferAttribute(C, 3)); g.setAttribute('uv', new THREE.Float32BufferAttribute(new Float32Array(P.length / 3 * 2), 2)); g.setIndex(I); g.computeVertexNormals(); return g; };
// Shreds of skin and muscle hanging off the lip: each narrows to a point, curls and lies over against the body
function shreds(rnd, n, r, len, lift, cols, out = 1) {
  const P = [], C = [], I = [], N = 5; for (let i = 0; i < n; i++) {
    const a = (i + rnd(.9)) / n * 6.283, L = len * rnd(.25, 1) ** 1.4, w = r * rnd(.07, .2), curl = rnd(-.9, .9), up = lift * rnd(.3, 1.2), o = P.length / 3, c = cols[i % cols.length];
    for (let j = 0; j <= N; j++) { const s = j / N, q = a + curl * s * s * L, d = r * rnd(.96, 1.03) + out * L * s, e = w * (1 - s) ** .6 * (j === N ? 0 : rnd(.65, 1.25)), z = .03 + up * Math.sin(s * 2.4) - .05 * s * s; for (const k of [-1, 1]) { P.push(Math.cos(q) * d - Math.sin(q) * e * k, Math.sin(q) * d + Math.cos(q) * e * k, z + k * e * curl * .5); _h.set(c).multiplyScalar(1.15 - s * .6 + rnd(-.12, .12)); C.push(_h.r, _h.g, _h.b); } if (j < N) { const v = o + j * 2; I.push(v, v + 2, v + 1, v + 1, v + 2, v + 3); } }
  } return done(P, C, I);
}
// The torn part itself, about 1 across, facing +Z: entry, exit, slash, crater (bone showing), plate (a hole in armour)
function hole(kind, v) {
  if (cache[kind + v]) return cache[kind + v]; const rnd = dice(v * 77 + kind.length * 13 + 5), k = new Kit(), G = [], RED = ['#7d1512', '#4d0808', '#8c2f26', '#5f0f0c'], SKIN = [...RED, '#8c4238'];
  const chips = (n, r, s, lift) => { for (let i = 0; i < n; i++) { const a = rnd(6.283), q = r * rnd(.6, 1.1), g = new THREE.TetrahedronGeometry(s * rnd(.5, 1.2)); k.add(g, ['#d9cba9', '#b99c86', '#8f4a3c'][i % 3], Math.cos(a) * q, Math.sin(a) * q, lift * rnd(.2, 1), rnd(6), rnd(6), rnd(6), [1, 1.8, .35]); } }, meat = (n, r, s, z = .01) => { for (let i = 0; i < n; i++) { const a = rnd(6.283), q = r * Math.sqrt(rnd()); k.ball(s * rnd(.5, 1.2), ['#7d1210', '#560a0a', '#91251d', '#3c0607'][i % 4], Math.cos(a) * q, Math.sin(a) * q, z * rnd(.3, 1.4), [1.3, .7, .5], 6); } };
  // a broken end of bone: a shaft that stops in splinters, with the soft red core showing
  const stump = (r, L, x, y, z, rx, ry, rz) => { const g = shaft(rnd, r * 1.05, L * 1.15, .55, .34); g.translate(0, -L * .5, 0); g.applyMatrix4(new THREE.Matrix4().compose(V(x, y, z), Q().setFromEuler(new THREE.Euler(rx, ry, rz)), V(1, 1, 1))); G.push(g); };
  // points of broken bone standing round an opening: n of them, r from its middle, h high, leaning out by lean
  const points = (n, r, h, lean) => { for (let i = 0; i < n; i++) { const a = (i + rnd(.8)) / n * 6.283, g = blade(rnd, r * rnd(.18, .5), h * rnd(.35, 1), .022, rnd(-.2, .3)); g.applyMatrix4(new THREE.Matrix4().compose(V(Math.cos(a) * r * rnd(.92, 1.05), Math.sin(a) * r * rnd(.92, 1.05), -.03), Q().setFromEuler(new THREE.Euler(0, 0, a - Math.PI / 2)).multiply(Q().setFromEuler(new THREE.Euler(Math.PI / 2 - lean * rnd(.3, 1.4), 0, rnd(-.3, .3)))), V(1, 1, 1))); G.push(g); } };
  const strands = n => { for (let i = 0; i < n; i++) { const x = rnd(-.55, .55); k.ball(.055 * rnd(.7, 1.3), ['#8a211a', '#6b1210', '#9c3226', '#b98474'][i % 4], x, rnd(-.3, .3), rnd(-.12, .02) - Math.abs(x) * .05, [.7, rnd(3, 5), .6], 6); } }; // muscle runs the way the limb does
  // a neat round hole. The skin round it is scraped by the bullet as it goes in, and that rim is what tells the way in from the way out
  if (kind === 'entry') { G.push(rag(rnd, { deep: .14, lip: .02, rips: 4, len: .07, fat: 0, lump: .012, stops: [[0, '#050101'], [.42, '#140203'], [.54, '#4f0b0a'], [.62, '#6e2418'], [.76, '#57201a'], [.86, '#4a1412'], [1, '#2a0706']] })); }
  else if (kind === 'slit') { G.push(rag(rnd, { deep: .14, lip: .09, rips: 4, len: .4, sy: .5, fat: .2, stops: cut(.02) }), shreds(rnd, 5, .6, .3, .1, SKIN)); meat(5, .3, .09, 0); }
  else if (kind === 'limb') { G.push(rag(rnd, { deep: .24, lip: .12, rips: 7, len: .45, sy: 1.25, fat: .25, fib: 1, stops: cut(.05) }), shreds(rnd, 10, .74, .5, .14, SKIN)); strands(13); }
  else if (kind === 'bone1' || kind === 'bone2') { // the shaft itself lies along the limb, broken across, with a gap where a piece has gone
    G.push(rag(rnd, { deep: .3, lip: .12, rips: 9, len: .5, sy: 1.3, fat: .25, fib: 1, stops: cut(.05) }), shreds(rnd, 11, .78, .45, .13, SKIN)); strands(9); for (const [x, r, g] of kind === 'bone1' ? [[0, .2, .1]] : [[-.17, .16, .1], [.24, .11, .02]]) { stump(r, .8, x + rnd(-.04, .04), -.34 - g, -.03, .16, 0, rnd(-.12, .12)); stump(r, .8, x + rnd(-.06, .06), .34 + g, -.05, Math.PI - .2, 0, rnd(-.12, .12)); } chips(8, .34, .1, .12); }
  else if (kind === 'trunk') { // two ribs across it, snapped, and lung behind them
    G.push(rag(rnd, { deep: .34, lip: .13, rips: 8, len: .5, fat: .3, fib: .001, stops: cut(.07) }), shreds(rnd, 12, .72, .55, .15, SKIN)); for (let i = 0; i < 9; i++) k.ball(.12 * rnd(.6, 1.2), ['#9a5550', '#7d3b38', '#a86a62'][i % 3], rnd(-.35, .35), rnd(-.3, .3), -.24, [1.2, 1, .5], 7); for (const y of [-.24, .22]) { stump(.1, .55, -.42, y, -.05, 0, .12, -Math.PI / 2 + rnd(-.2, .2)); stump(.1, .55, .42, y + rnd(-.06, .06), -.06, 0, -.12, Math.PI / 2 + rnd(-.2, .2)); } meat(7, .55, .1, .01); chips(5, .4, .09, .08); }
  else if (kind === 'belly') { // thick fat, and a loop or two of gut in the opening
    G.push(rag(rnd, { deep: .3, lip: .16, rips: 7, len: .45, fat: .6, stops: cut(.13) }), shreds(rnd, 9, .8, .45, .14, SKIN)); for (const [x, y, z, q, a] of [[-.14, .08, -.02, .2, .4], [.16, -.1, .02, .18, 2.6], [.02, .16, -.08, .22, 4.4]]) { k.add(new THREE.TorusGeometry(q, .085, 9, 18, 4.6), x > .1 ? '#a8645a' : '#b3776a', x, y, z, .35, .3, a); } for (let i = 0; i < 9; i++) k.ball(.07 * rnd(.6, 1.2), i % 3 ? '#c79c52' : '#8a2a20', Math.cos(i * .7) * .48, Math.sin(i * .7) * .46, .05, [1.2, .9, .6], 6); }
  else if (kind === 'skull') { // scalp split into a star, the edge of the bone all round, thin plates lifted outwards, and what was behind it
    G.push(rag(rnd, { deep: .3, lip: .09, rips: 6, len: .75, fat: .08, lump: .03, stops: [[0, '#170304'], [.26, '#4f1614'], [.42, '#7d2c27'], [.5, '#5a0f0d'], [.53, '#d9ccab'], [.6, '#cbb892'], [.63, '#a03c2e'], [.74, '#8a3428'], [.84, '#4a0f0d'], [1, '#2e0505']] }), shreds(rnd, 7, .72, .4, .12, SKIN)); for (let i = 0; i < 10; i++) { const a = rnd(6.283), q = .34 * Math.sqrt(rnd()); k.ball(.1 * rnd(.6, 1.1), ['#a5706a', '#8d4a46', '#b58a80', '#6d1f1e'][i % 4], Math.cos(a) * q, Math.sin(a) * q, -.13 + rnd(.05), [1.3, .8, .6], 7); }
    points(10, .54, .5, .55); for (let i = 0; i < 5; i++) { const a = i / 5 * 6.283 + rnd(1.1), w = rnd(.08, .27); k.add(new THREE.CylinderGeometry(w, w * 1.15, .035, 5), i % 3 ? '#d9ccab' : '#c4a68c', Math.cos(a) * .52, Math.sin(a) * .52, .1, Math.PI / 2 + Math.sin(a) * rnd(.3, .8), -Math.cos(a) * rnd(.3, .8), rnd(3), [1, 1, .7]); } }
  else if (kind === 'exit') { G.push(rag(rnd, { deep: .2, lip: .13, rips: 8, len: .55 }), shreds(rnd, 13, .66, .6, .16, SKIN)); meat(12, .5, .12, .02); }
  else if (kind === 'crater') { G.push(rag(rnd, { deep: .26, lip: .1, rips: 9, len: .5, fat: .35 }), shreds(rnd, 11, .8, .5, .12, SKIN)); meat(16, .62, .13, -.02); chips(9, .72, .13, .08); }
  else if (kind === 'cave') { // an opened skull: broken plates standing up round what was inside
    G.push(rag(rnd, { deep: .36, lip: .06, rips: 13, len: .24, fat: .2, lump: .07, stops: [[0, '#1a0304'], [.3, '#4a1614'], [.55, '#7d2620'], [.7, '#6b0f0d'], [1, '#2e0505']] }), shreds(rnd, 12, .92, .42, .1, SKIN)); for (let i = 0; i < 30; i++) { const a = rnd(6.283), q = .6 * Math.sqrt(rnd()); k.ball(.11 * rnd(.6, 1.2), ['#8d4a46', '#a5655c', '#6d1f1e', '#7d1210', '#b07a6c'][i % 5], Math.cos(a) * q, Math.sin(a) * q, -.15 + rnd(.1), [1.3, .8, .6], 7); } chips(15, .8, .17, .07); points(17, .7, .42, .6); }
  else if (kind === 'break1' || kind === 'break2') { // a limb broken right through: both ends of what is in it, one of them out through the skin
    G.push(rag(rnd, { deep: .2, lip: .09, rips: 9, len: .45, sy: 1.15, fat: .3, fib: 1, stops: cut(.05) }), shreds(rnd, 11, .8, .4, .13, SKIN)); strands(14); for (const [x, r, g] of kind === 'break1' ? [[0, .17, 0]] : [[-.17, .13, .03], [.2, .085, -.05]]) { stump(r, .8, x + .05, -.2 - g, .12, .55, 0, rnd(-.25, .1)); stump(r, .75, x - .05, .36 + g, -.04, Math.PI - .12, 0, rnd(-.1, .2)); } chips(10, .5, .1, .16); }
  else if (kind === 'break') { // hands and feet: both ends of a bone, through the skin
    G.push(rag(rnd, { deep: .16, lip: .07, rips: 8, len: .45, sy: .75 }), shreds(rnd, 9, .8, .4, .12, SKIN)); meat(16, .6, .13, .02); stump(.13, .62, .06, .12, .1, .75, .1, .34); stump(.12, .5, -.08, -.2, .04, 2.3, .2, -.3); chips(9, .5, .13, .16); }
  else if (kind === 'bone') { G.push(rag(rnd, { deep: .12, lip: .1, rips: 7, len: .45 }), shreds(rnd, 8, .7, .4, .14, SKIN)); meat(9, .55, .12, .02); chips(7, .42, .13, .1); stump(.13, .55, .02, -.04, -.02, .9, .2, rnd(6)); }
  else if (kind === 'slash') { G.push(rag(rnd, { deep: .1, lip: .05, rips: 4, len: .1, sy: .2, fat: .9, lump: .02 })); for (let i = 0; i < 9; i++) k.ball(.05 * rnd(.7, 1.3), i % 3 ? '#6b0f0d' : '#c99a6a', (i / 8 - .5) * 1.3, rnd(-.04, .04), -.01, [1.4, .7, .4], 6); }
  else { G.push(rag(rnd, { deep: .1, lip: .08, rips: 7, len: .35, fat: 0, lump: .015, stops: [[0, '#050505'], [.45, '#0d0c0b'], [.62, '#8a8468'], [.8, '#4b4a40'], [1, '#2b2a25']] }), shreds(rnd, 7, .66, .3, .14, ['#8a8468', '#4b4a40', '#6a6552'])); }
  const rest = k.geo(); return (cache[kind + v] = merge(rest ? [...G, rest] : G));
}
// The skin round a wound as a curved sheet, z = a + bx + cy + dx² + ey² + fxy, found from the corners nearest to it, in the wound's own space
function sheet(geo, at, q, R) {
  const P = geo.attributes.position, N = geo.attributes.normal, inv = _q2.copy(q).invert(), A = Array.from({ length: 6 }, () => new Float64Array(7)); let n = 0; _n.set(0, 0, 1).applyQuaternion(q);
  for (let i = 0; i < P.count; i++) { _r.set(P.getX(i) - at.x, P.getY(i) - at.y, P.getZ(i) - at.z); const l = _r.lengthSq(); if (l > R * R || N.getX(i) * _n.x + N.getY(i) * _n.y + N.getZ(i) * _n.z < .15) continue; _r.applyQuaternion(inv).divideScalar(R); const f = [1, _r.x, _r.y, _r.x * _r.x, _r.y * _r.y, _r.x * _r.y], w = 1.05 - l / R / R; for (let j = 0; j < 6; j++) { for (let k = 0; k < 6; k++) A[j][k] += f[j] * f[k] * w; A[j][6] += f[j] * _r.z * w; } n++; }
  if (n < 9) return null; for (let j = 0; j < 6; j++) A[j][j] += .004 * n * (j > 2 ? 1 : .05);
  for (let j = 0; j < 6; j++) { let b = j; for (let k = j + 1; k < 6; k++) if (Math.abs(A[k][j]) > Math.abs(A[b][j])) b = k; [A[j], A[b]] = [A[b], A[j]]; if (Math.abs(A[j][j]) < 1e-9) return null; for (let k = 0; k < 6; k++) if (k !== j) { const m = A[k][j] / A[j][j]; for (let c = j; c < 7; c++) A[k][c] -= m * A[j][c]; } }
  const c = A.map((r, j) => r[6] / r[j]); return (x, y) => { x /= R; y /= R; const m = Math.max(1, Math.hypot(x, y)); x /= m; y /= m; return clamp(c[0] + c[1] * x + c[2] * y + c[3] * x * x + c[4] * y * y + c[5] * x * y, -.8, .8) * R; };
}
const _q2 = Q();
export function tear(kind, at, out, size, spin, stretch = 1, geo, v = Math.abs(spin * 3 | 0)) {
  let g = hole(kind, v % 3); const q = Q().setFromUnitVectors(Z, out).multiply(_q.setFromAxisAngle(Z, spin)), f = geo && size > .0095 && sheet(geo, at, q, Math.max(.034, size * 1.7));
  if (f) { g = g.clone(); const P = g.attributes.position; for (let i = 0; i < P.count; i++) P.setZ(i, P.getZ(i) + f(P.getX(i) * size * stretch, P.getY(i) * size) / size); g.boundingSphere = null; }
  const m = new THREE.Mesh(g, mat()); m.position.copy(at).addScaledVector(out, f ? .0006 : .0015); m.quaternion.copy(q); m.scale.set(size * stretch, size, size); m.receiveShadow = true; m.isTear = true; return m;
}
