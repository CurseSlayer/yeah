// Broken bone. It does not break off flat: it leaves long points on one side, short ones on the other, and loose splinters.
import * as THREE from 'three';
const TAU = Math.PI * 2, A = new THREE.Color(), B = new THREE.Color(), lerp = (a, b, t) => a + (b - a) * t;
const IVORY = '#d6c9a6', PALE = '#e6dcc0', RAW = '#8d3a2c', MARROW = '#6e1712';
function soup() { const P = [], C = [], v = (p, c) => { P.push(p[0], p[1], p[2]); C.push(c[0], c[1], c[2]); }; return { tri(a, b, c, x, y, z) { v(a, x); v(b, y); v(c, z); }, quad(a, b, c, d, w, x, y, z) { this.tri(a, b, c, w, x, y); this.tri(a, c, d, w, y, z); }, geo() { const g = new THREE.BufferGeometry(); g.setAttribute('position', new THREE.Float32BufferAttribute(P, 3)); g.setAttribute('color', new THREE.Float32BufferAttribute(C, 3)); g.setAttribute('uv', new THREE.Float32BufferAttribute(new Float32Array(P.length / 3 * 2), 2)); g.computeVertexNormals(); return g; } }; }
// t: 0 where it leaves the flesh, 1 at the broken tip
const tone = (t, stain) => { A.set(RAW).lerp(B.set(IVORY), Math.min(1, t * 1.9)).lerp(B.set(PALE), Math.max(0, t - .6)).lerp(B.set('#5a0b0a'), Math.max(0, stain) * (1 - t * .55)); return [A.r, A.g, A.b]; };
// A run of uneven teeth round a circle, 0 to 1, that meets itself. Straight between its points, so the points are sharp
export function teeth(rnd, n) { const h = Array.from({ length: n }, (_, i) => i % 2 ? rnd(.0, .4) : rnd(.25, 1) ** 1.5); return t => { const f = ((t / TAU) % 1 + 1) % 1 * n, i = f | 0; return lerp(h[i % n], h[(i + 1) % n], f - i); }; }
// The end of a hollow shaft, standing up along y from 0. jag: how much of its length is broken
export function shaft(rnd, r, len, jag = .6, wall = .36) {
  const s = soup(), n = 11 + rnd(4) | 0, N = n * 2, T = teeth(rnd, n), a0 = rnd(TAU), at = i => { const a = i % N / N * TAU, h = len * (1 - jag + jag * (T(a) * .62 + .38 * (.5 + .5 * Math.cos(a - a0)))), q = 1 + .06 * Math.sin(a * 3 + a0); return { x: Math.cos(a), z: Math.sin(a), h, q, st: .5 * Math.sin(a * 2 + a0) + .3 * Math.sin(a * 5) }; };
  for (let i = 0; i < N; i++) { const p = at(i), q = at(i + 1), o = (k, R, y) => [k.x * R * r * k.q, y, k.z * R * r * k.q], ca = [p, q].map(k => [tone(0, .7), tone(.45, k.st), tone(1, k.st - .3)]), m = [.32, .05, .04], w = 1 - wall;
    s.quad(o(p, 1, 0), o(p, .97, p.h * .5), o(q, .97, q.h * .5), o(q, 1, 0), ca[0][0], ca[0][1], ca[1][1], ca[1][0]); s.quad(o(p, .97, p.h * .5), o(p, .95, p.h), o(q, .95, q.h), o(q, .97, q.h * .5), ca[0][1], ca[0][2], ca[1][2], ca[1][1]);
    s.quad(o(p, .95, p.h), o(p, w, p.h * .82), o(q, w, q.h * .82), o(q, .95, q.h), ca[0][2], tone(.5, .4), tone(.5, .4), ca[1][2]); s.quad(o(p, w, p.h * .82), o(p, w * .92, len * .12), o(q, w * .92, len * .12), o(q, w, q.h * .82), tone(.4, .5), m, m, tone(.4, .5));
    s.tri(o(p, w * .92, len * .12), [0, len * .2, 0], o(q, w * .92, len * .12), m, [.2, .02, .02], m); }
  return s.geo();
}
// A flat piece of skull or a splinter: w wide where it stands, h high, bent a little, with a broken top
export function blade(rnd, w, h, th, bend = 0) {
  const s = soup(), k = 2 + rnd(2.4) | 0, top = []; let hi = rnd(k) | 0; for (let i = 0; i <= k; i++) top.push([(i / k - .5) * w * rnd(.35, .8) + rnd(-.1, .1) * w, h * (i === hi ? 1 : rnd(.35, .8))]); const base = Array.from({ length: k + 1 }, (_, i) => [(i / k - .5) * w, 0]), z = y => bend * (y / h) ** 2 * h, st = rnd(-.3, .7);
  const f = (p, e) => [p[0], p[1], z(p[1]) + e * (1 - .6 * p[1] / h)], c = p => tone(p[1] / h, st);
  for (let i = 0; i < k; i++) { const [a, b, d, e] = [base[i], base[i + 1], top[i + 1], top[i]]; s.quad(f(a, th), f(b, th), f(d, th), f(e, th), c(a), c(b), c(d), c(e)); s.quad(f(b, -th), f(a, -th), f(e, -th), f(d, -th), c(b).map(x => x * .7), c(a).map(x => x * .7), c(e).map(x => x * .75), c(d).map(x => x * .75)); s.quad(f(e, th), f(d, th), f(d, -th), f(e, -th), [.62, .5, .38], [.62, .5, .38], [.45, .2, .16], [.45, .2, .16]); }
  s.quad(f(base[0], -th), f(base[0], th), f(top[0], th), f(top[0], -th), c(base[0]), c(base[0]), c(top[0]), c(top[0])); s.quad(f(base[k], th), f(base[k], -th), f(top[k], -th), f(top[k], th), c(base[k]), c(base[k]), c(top[k]), c(top[k])); return s.geo();
}
