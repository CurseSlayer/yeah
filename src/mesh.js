// Small modelling kit: merges coloured primitives into a single vertex-coloured geometry.
import * as THREE from 'three';

// What a painted surface is made of. The shader in surface.js gives each one its own grain, shine and wear
export const PLAIN = 0, METAL = 1, POLY = 2, GRAIN = 3, CLOTH = 4, SKIN = 5, LEATHER = 6, PAINTED = 7, STONE = 8, GLOSS = 9, HAIR = 10, MUD = 11;
// The common colours say what they are, so most pieces need not
const KIND = {}; const is = (k, ...l) => l.forEach(c => { KIND[c] = k; });
is(METAL, '#26282b', '#17181a', '#4b4d50', '#2d2f32', '#33363a', '#303338', '#6a6d70', '#83868a', '#b58a3c', '#8d949b', '#3a3c38', '#50565a', '#57524a', '#2a2c2f', '#c9a227', '#77797c', '#9a9da1', '#1d1c1a', '#5c5a50', '#3a3d35', '#2c2f29', '#3b3e33', '#8d8f92', '#a2a5a8', '#6c6f72', '#5c5a55', '#6b6963', '#7f8286', '#8d9094', '#8e9195', '#8d8a7e', '#4a4c46', '#5a5c55', '#3b3e42', '#3a3d41', '#33373a', '#b9bdc0', '#6e7174', '#55585b', '#31342e', '#4d463c', '#34373b', '#2f3235', '#2a2c2e', '#3f4346', '#4a4d4f', '#4d4a42');
is(POLY, '#1f2223', '#7d6a4a', '#2b2e30', '#24282a', '#2c3032', '#23262a', '#3a3e42', '#1b1d20', '#1a1b1d', '#25282b', '#2c2e31', '#111214', '#202326', '#3b4230', '#4a4f38', '#5d6348', '#4d533b', '#6b5f45', '#5d533d', '#3e4a50', '#46535a', '#303436', '#2a2320', '#33382f', '#3a3e2c', '#c98a1b');
is(GRAIN, '#64452a', '#51301b', '#5b2f1b', '#4a3a28', '#5b4630', '#4b3a28', '#3a2d20', '#2f251c', '#4d3f30', '#5a4a35', '#4a3b2d', '#7a5a38', '#6b4a2c', '#8a6a42', '#5a341c', '#5a321a', '#8a5f35', '#3b2216', '#2a1c14');
is(GRAIN, '#8b6a40', '#6d5030', '#7a5230', '#9a7a4e', '#94744a', '#8f7348', '#6d5633', '#8a6b41', '#7c5a36', '#7f6238', '#6a5030', '#5f4527', '#94764a', '#6b4a2e', '#74532f');
is(PAINTED, '#2f5d74', '#6b6a5e', '#46602f', '#a3261b', '#7d1a12', '#e2c13a'); is(STONE, '#8f8b80', '#7d796e', '#77736a', '#7d776b'); is(GLOSS, '#0f1a1c', '#1d2a30', '#11171a', '#16211f');
export const kindOf = c => (typeof c === 'string' ? KIND[c] ?? PLAIN : PLAIN);

const _c = new THREE.Color(), _m = new THREE.Matrix4(), _e = new THREE.Euler(), _q = new THREE.Quaternion(), _v = new THREE.Vector3(), _s = new THREE.Vector3();

export function merge(geos) {
  let nv = 0, ni = 0;
  for (const g of geos) { nv += g.attributes.position.count; ni += g.index ? g.index.count : g.attributes.position.count; }
  const has = n => geos.every(g => g.attributes[n]);
  const out = new THREE.BufferGeometry(), arr = {};
  for (const [n, s] of [['position', 3], ['normal', 3], ['uv', 2], ['color', 3], ['surf', 1]]) if (has(n) || n === 'surf' && geos.some(g => g.attributes.surf)) arr[n] = [new Float32Array(nv * s), s];
  const idx = new Uint32Array(ni);
  let vo = 0, io = 0;
  for (const g of geos) {
    const c = g.attributes.position.count;
    for (const n in arr) if (g.attributes[n]) arr[n][0].set(g.attributes[n].array.subarray(0, c * arr[n][1]), vo * arr[n][1]);
    if (g.index) for (let i = 0; i < g.index.count; i++) idx[io++] = g.index.array[i] + vo;
    else for (let i = 0; i < c; i++) idx[io++] = i + vo;
    vo += c;
  }
  for (const n in arr) out.setAttribute(n, new THREE.BufferAttribute(arr[n][0], arr[n][1]));
  out.setIndex(new THREE.BufferAttribute(idx, 1));
  return out;
}

export function made(g, kind) { const n = g.attributes.position.count; g.setAttribute('surf', new THREE.BufferAttribute(new Float32Array(n).fill(kind), 1)); return g; }
export function paint(g, color, kind) {
  _c.set(color); made(g, kind ?? kindOf(color));
  const n = g.attributes.position.count, a = new Float32Array(n * 3);
  for (let i = 0; i < n; i++) { a[i * 3] = _c.r; a[i * 3 + 1] = _c.g; a[i * 3 + 2] = _c.b; }
  g.setAttribute('color', new THREE.BufferAttribute(a, 3));
  return g;
}

// Stack of elliptical rings -> smooth closed solid. ring: [y, rx, rz, cx, cz, color]
// out(angle, height), if given, pushes the surface out by that much: folds in cloth, muscle, anything not round
export function loft(rings, seg = 12, square = 0, out) {
  const pos = [], col = [], uv = [], idx = [];
  const ringAt = (r, cap) => {
    _c.set(r[5]);
    for (let i = 0; i <= seg; i++) {
      const a = (i / seg) * Math.PI * 2, c = Math.cos(a), s = Math.sin(a);
      const k = 1 + square * (1 / Math.max(Math.abs(c), Math.abs(s)) - 1);
      const f = cap ? 0.001 : 1, e = out && !cap ? out(a, r[0]) : 0;
      pos.push((r[3] || 0) + c * (r[1] * k + e) * f, r[0], (r[4] || 0) + s * (r[2] * k + e) * f);
      col.push(_c.r, _c.g, _c.b); uv.push(i / seg * 2, r[0] * 4);
    }
  };
  const all = [rings[0], ...rings, rings[rings.length - 1]];
  all.forEach((r, i) => ringAt(r, i === 0 || i === all.length - 1));
  const w = seg + 1;
  for (let j = 0; j < all.length - 1; j++) for (let i = 0; i < seg; i++) {
    const a = j * w + i, b = a + 1, c = a + w, d = c + 1;
    idx.push(a, c, b, b, c, d);
  }
  const g = new THREE.BufferGeometry();
  g.setAttribute('position', new THREE.Float32BufferAttribute(pos, 3));
  g.setAttribute('uv', new THREE.Float32BufferAttribute(uv, 2));
  g.setAttribute('color', new THREE.Float32BufferAttribute(col, 3));
  g.setIndex(idx); g.computeVertexNormals();
  // weld the seam normals
  const n = g.attributes.normal;
  for (let j = 0; j < all.length; j++) {
    const a = j * w, b = a + seg;
    _v.set(n.getX(a) + n.getX(b), n.getY(a) + n.getY(b), n.getZ(a) + n.getZ(b)).normalize();
    n.setXYZ(a, _v.x, _v.y, _v.z); n.setXYZ(b, _v.x, _v.y, _v.z);
  }
  return g;
}

// More rings between the given ones, eased so the outline stays round. Bodies need spare vertices to be dented and soaked.
export function dense(rings, n) {
  const N = rings.length - 1, y0 = rings[0][0], y1 = rings[N][0], out = [], at = (i, j) => rings[Math.max(0, Math.min(N, i))][j] || 0;
  for (let q = 0; q <= n; q++) {
    const y = y0 + (y1 - y0) * q / n; let i = 0; while (i < N - 1 && rings[i + 1][0] <= y) i++; const h = rings[i + 1][0] - rings[i][0], t = h ? (y - rings[i][0]) / h : 0, r = [y];
    for (let j = 1; j < 5; j++) { const a = at(i, j), b = at(i + 1, j), ma = (b - at(i - 1, j)) / Math.max(1e-4, rings[i + 1][0] - at(i - 1, 0)) * h * .8, mb = (at(i + 2, j) - a) / Math.max(1e-4, at(i + 2, 0) - rings[i][0]) * h * .8, t2 = t * t, t3 = t2 * t; r.push((2 * t3 - 3 * t2 + 1) * a + (t3 - 2 * t2 + t) * ma + (-2 * t3 + 3 * t2) * b + (t3 - t2) * mb); }
    r.push(rings[t > .5 ? i + 1 : i][5]); out.push(r);
  } return out;
}

// A box with its edges broken. The faces stay flat and the narrow strips between them carry the light round the corner, which is also
// how the shader finds edges to wear: only there is the blended normal shorter than one
export function slab(w, h, d, r = Math.min(.0022 + Math.min(w, h, d) * .06, Math.min(w, h, d) * .3, .03)) {
  const P = new Float32Array(72), N = new Float32Array(72), I = [], H = [w / 2, h / 2, d / 2], id = (ax, s, a, b) => ((ax * 2 + (s > 0 ? 1 : 0)) * 4 + (a > 0 ? 1 : 0) + (b > 0 ? 2 : 0));
  for (let ax = 0; ax < 3; ax++) for (const s of [-1, 1]) for (const a of [-1, 1]) for (const b of [-1, 1]) { const i = id(ax, s, a, b) * 3, u = (ax + 1) % 3, v = (ax + 2) % 3; P[i + ax] = s * H[ax]; P[i + u] = a * (H[u] - r); P[i + v] = b * (H[v] - r); N[i + ax] = s; }
  const tri = (a, b, c) => { const e = k => [P[k * 3], P[k * 3 + 1], P[k * 3 + 2]], A = e(a), B = e(b), C = e(c), x = [B[0] - A[0], B[1] - A[1], B[2] - A[2]], y = [C[0] - A[0], C[1] - A[1], C[2] - A[2]], n = [x[1] * y[2] - x[2] * y[1], x[2] * y[0] - x[0] * y[2], x[0] * y[1] - x[1] * y[0]]; if (n[0] * (A[0] + B[0] + C[0]) + n[1] * (A[1] + B[1] + C[1]) + n[2] * (A[2] + B[2] + C[2]) < 0) I.push(a, c, b); else I.push(a, b, c); };
  const quad = (a, b, c, e) => { tri(a, b, c); tri(b, e, c); };
  for (let ax = 0; ax < 3; ax++) for (const s of [-1, 1]) quad(id(ax, s, -1, -1), id(ax, s, 1, -1), id(ax, s, -1, 1), id(ax, s, 1, 1));
  for (let ax = 0; ax < 3; ax++) { const u = (ax + 1) % 3; for (const s of [-1, 1]) for (const a of [-1, 1]) quad(id(ax, s, a, -1), id(ax, s, a, 1), id(u, a, -1, s), id(u, a, 1, s)); } // on face u the axes in order are (ax + 2) and ax
  for (const x of [-1, 1]) for (const y of [-1, 1]) for (const z of [-1, 1]) tri(id(0, x, y, z), id(1, y, z, x), id(2, z, x, y));
  const g = new THREE.BufferGeometry(); g.setAttribute('position', new THREE.BufferAttribute(P, 3)); g.setAttribute('normal', new THREE.BufferAttribute(N, 3)); g.setAttribute('uv', new THREE.BufferAttribute(new Float32Array(48), 2)); g.setIndex(I); return g;
}
// The same for anything round: a drum from r1 at the bottom to r2 at the top, standing on Y
export function drum(r1, r2, len, seg = 14) {
  const P = [], N = [], I = [], b = Math.min(len * .25, Math.min(r1, r2) * .22, .012), sl = (r1 - r2) / len, nl = Math.hypot(1, sl), R = [[-len / 2, r1 - b, 0, -1], [-len / 2 + b, r1, 1 / nl, sl / nl], [len / 2 - b, r2, 1 / nl, sl / nl], [len / 2, r2 - b, 0, 1]];
  for (const [y, r, nr, ny] of R) for (let i = 0; i <= seg; i++) { const a = i / seg * Math.PI * 2, c = Math.sin(a), s = Math.cos(a); P.push(c * r, y, s * r); N.push(c * nr, ny, s * nr); }
  const w = seg + 1; for (let j = 0; j < 3; j++) for (let i = 0; i < seg; i++) { const a = j * w + i; I.push(a, a + 1, a + w, a + 1, a + w + 1, a + w); }
  for (const [j, y, up] of [[0, -len / 2, -1], [3, len / 2, 1]]) { const m = P.length / 3; P.push(0, y, 0); N.push(0, up, 0); for (let i = 0; i < seg; i++) { const a = j * w + i; if (up > 0) I.push(a, a + 1, m); else I.push(a + 1, a, m); } }
  const g = new THREE.BufferGeometry(); g.setAttribute('position', new THREE.Float32BufferAttribute(P, 3)); g.setAttribute('normal', new THREE.Float32BufferAttribute(N, 3)); g.setAttribute('uv', new THREE.Float32BufferAttribute(new Float32Array(P.length / 3 * 2), 2)); g.setIndex(I); return g;
}

export class Kit {
  constructor() { this.g = []; this.s = undefined; }
  // Everything after this is made of that; of() alone goes back to letting the colour decide
  of(kind) { this.s = kind; return this; }
  add(geo, color, x = 0, y = 0, z = 0, rx = 0, ry = 0, rz = 0, s = 1) {
    if (color !== null) paint(geo, color, this.s); else if (this.s !== undefined && !geo.attributes.surf) made(geo, this.s);
    _q.setFromEuler(_e.set(rx, ry, rz));
    geo.applyMatrix4(_m.compose(_v.set(x, y, z), _q, typeof s === 'number' ? _s.set(s, s, s) : _s.set(...s)));
    this.g.push(geo);
    return this;
  }
  box(w, h, d, color, x, y, z, rx, ry, rz) { // a board's grain runs along it
    const o = this.s, k = o ?? kindOf(color), g = this; if (k === GRAIN && color !== null) this.s = w > d * 1.2 && w >= h ? 12 : h > d * 1.2 ? 13 : GRAIN; this.add(slab(w, h, d), color, x, y, z, rx, ry, rz); this.s = o; return g;
  }
  // Cylinder along Z by default, which suits barrels.
  cyl(r, len, color, x, y, z, r2 = r, seg = 16) { return this.add(drum(r, r2, len, seg), color, x, y, z, -Math.PI / 2); }
  ycyl(r, len, color, x, y, z, r2 = r, seg = 16) { return this.add(drum(r, r2, len, seg), color, x, y, z); }
  // A cylinder lying across, for pins, wheels and hinges
  xcyl(r, len, color, x, y, z, r2 = r, seg = 16) { return this.add(drum(r, r2, len, seg), color, x, y, z, 0, 0, -Math.PI / 2); }
  ball(r, color, x, y, z, s = 1, seg = 14) { return this.add(new THREE.SphereGeometry(r, seg, Math.max(6, seg * .7 | 0)), color, x, y, z, 0, 0, 0, s); }
  // A padded panel facing forward and bent round the body: rows of [height, half width], how far out it stands, how sharply it bends
  panel(rows, z, bend, thick, color, x = 0, y = 0, cz = 0, rx = 0, ry = 0, rz = 0) { return this.add(panel(rows, z, bend, thick), color, x, y, cz, rx, ry, rz); }
  // A strap laid along a line of points. side: which way its width goes
  strap(pts, w, thick, color, side = [1, 0, 0]) { return this.add(strap(pts, w, thick, side), color); }
  // A flat outline [[a, b], …] in the side view (forward is -Z, up is Y) given some thickness: stocks, receivers, blades
  side(pts, w, color, x = 0, y = 0, z = 0, rx = 0, ry = 0, rz = 0) { return this.add(plate(pts, w), color, x, y, z, rx, ry, rz); }
  geo() { return merge(this.g); }
}
// An outline cut out of thick stock, edges broken like slab()'s
export function plate(pts, w, r = Math.min(.0028, w * .22)) {
  let area = 0; const n = pts.length; for (let i = 0; i < n; i++) { const [a, b] = pts[i], [c, d] = pts[(i + 1) % n]; area += a * d - c * b; } if (area < 0) pts = [...pts].reverse();
  const inset = pts.map((p, i) => { const a = pts[(i + n - 1) % n], b = pts[(i + 1) % n], u = [p[0] - a[0], p[1] - a[1]], v = [b[0] - p[0], b[1] - p[1]], lu = Math.hypot(...u) || 1, lv = Math.hypot(...v) || 1, m = [-(u[1] / lu + v[1] / lv), u[0] / lu + v[0] / lv], q = Math.max(.35, (m[0] * m[0] + m[1] * m[1]) / 2); return [p[0] + m[0] / q * r, p[1] + m[1] / q * r]; });
  const P = [], N = [], I = [], H = w / 2, put = (x, a, b, nx, na, nb) => { P.push(x, b, a); N.push(nx, nb, na); return P.length / 3 - 1; }, tri = (a, b, c, f) => (f ? I.push(a, c, b) : I.push(a, b, c));
  const caps = [-1, 1].map(s => inset.map(([a, b]) => put(s * H, a, b, s, 0, 0))), faces = THREE.ShapeUtils.triangulateShape(inset.map(p => new THREE.Vector2(...p)), []); for (const [a, b, c] of faces) { tri(caps[0][a], caps[0][b], caps[0][c], false); tri(caps[1][a], caps[1][b], caps[1][c], true); }
  for (let i = 0; i < n; i++) { const j = (i + 1) % n, p = pts[i], q = pts[j], l = Math.hypot(q[0] - p[0], q[1] - p[1]) || 1, na = (q[1] - p[1]) / l, nb = -(q[0] - p[0]) / l, a0 = put(-H + r, ...p, 0, na, nb), a1 = put(H - r, ...p, 0, na, nb), b0 = put(-H + r, ...q, 0, na, nb), b1 = put(H - r, ...q, 0, na, nb); I.push(a0, a1, b0, a1, b1, b0, caps[0][i], a0, caps[0][j], a0, b0, caps[0][j], a1, caps[1][i], b1, caps[1][i], caps[1][j], b1); }
  const g = new THREE.BufferGeometry(); g.setAttribute('position', new THREE.Float32BufferAttribute(P, 3)); g.setAttribute('normal', new THREE.Float32BufferAttribute(N, 3)); g.setAttribute('uv', new THREE.Float32BufferAttribute(new Float32Array(P.length / 3 * 2), 2)); g.setIndex(I); return g;
}
export function panel(rows, z, bend, thick, n = 10) {
  const P = [], I = [], w = n + 3, R = [rows[0], ...rows, rows[rows.length - 1]], m = R.length; // the outermost ring of corners lies at the back, the next one at the front
  R.forEach(([y, hw], j) => { const back = j === 0 || j === m - 1; for (let i = 0; i < w; i++) { const e = i === 0 || i === w - 1, u = Math.max(-1, Math.min(1, (i - 1) / n * 2 - 1)), x = u * hw * (e || back ? 1 : .985), t = e || back ? 0 : thick * (1 - .35 * Math.abs(u) ** 6) * (j === 1 || j === m - 2 ? .7 : 1); P.push(x, y + (back ? 0 : j === 1 ? .0035 : j === m - 2 ? -.0035 : 0), -(z - bend * x * x) + thick - t); } });
  for (let j = 0; j < m - 1; j++) for (let i = 0; i < w - 1; i++) { const a = j * w + i, b = a + 1, c = a + w, d = c + 1; I.push(a, c, b, b, c, d); }
  { const b0 = P.length / 3; for (const [y, hw] of rows) for (let i = 0; i < 5; i++) { const x = (i / 2 - 1) * hw; P.push(x, y, -(z - bend * x * x) + thick); } for (let j = 0; j < rows.length - 1; j++) for (let i = 0; i < 4; i++) { const a = b0 + j * 5 + i; I.push(a, a + 1, a + 5, a + 1, a + 6, a + 5); } } // and its back
  const g = new THREE.BufferGeometry(); g.setAttribute('position', new THREE.Float32BufferAttribute(P, 3)); g.setAttribute('uv', new THREE.Float32BufferAttribute(new Float32Array(P.length / 3 * 2), 2)); g.setIndex(I); g.computeVertexNormals(); return g;
}
export function strap(pts, w, thick, side) {
  const P = [], I = [], n = pts.length, S = new THREE.Vector3(...side).normalize(), A = pts.map(p => new THREE.Vector3(...p)), T = new THREE.Vector3(), U = new THREE.Vector3(), W = new THREE.Vector3(), col = []; const mid = new THREE.Vector3(); A.forEach(a => mid.addScaledVector(a, 1 / n));
  A.forEach((a, i) => { T.copy(A[Math.min(n - 1, i + 1)]).sub(A[Math.max(0, i - 1)]).normalize(); W.copy(S).addScaledVector(T, -S.dot(T)).normalize(); U.crossVectors(T, W); if (U.dot(_v.copy(a).sub(mid)) < 0) U.negate(); for (const [p, q] of [[-1, 1], [1, 1], [1, 0], [-1, 0]]) P.push(...a.clone().addScaledVector(W, p * w / 2).addScaledVector(U, q * thick).toArray()); });
  for (let i = 0; i < n - 1; i++) for (let j = 0; j < 4; j++) { const a = i * 4 + j, b = i * 4 + (j + 1) % 4; I.push(a, b, a + 4, b, b + 4, a + 4); }
  let g = new THREE.BufferGeometry(); g.setAttribute('position', new THREE.Float32BufferAttribute(P, 3)); g.setIndex(I); g = g.toNonIndexed(); // hard edges
  const p = g.attributes.position, a = new THREE.Vector3(), b = new THREE.Vector3(), c = new THREE.Vector3(), o = new THREE.Vector3(); let vol = 0; for (let i = 0; i < p.count; i += 3) { a.fromBufferAttribute(p, i); b.fromBufferAttribute(p, i + 1); c.fromBufferAttribute(p, i + 2); const q = (i / 24 | 0); o.copy(A[q]).add(A[q + 1]).multiplyScalar(.5); vol += a.clone().sub(o).dot(b.clone().sub(o).cross(c.clone().sub(o))); }
  if (vol < 0) for (let i = 0; i < p.count; i += 3) { a.fromBufferAttribute(p, i + 1); b.fromBufferAttribute(p, i + 2); p.setXYZ(i + 1, b.x, b.y, b.z); p.setXYZ(i + 2, a.x, a.y, a.z); } g.computeVertexNormals(); g.setAttribute('uv', new THREE.Float32BufferAttribute(new Float32Array(p.count * 2), 2)); return g;
}
