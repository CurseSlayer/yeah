// Small modelling kit: merges coloured primitives into a single vertex-coloured geometry.
import * as THREE from 'three';

const _c = new THREE.Color(), _m = new THREE.Matrix4(), _e = new THREE.Euler(), _q = new THREE.Quaternion(), _v = new THREE.Vector3(), _s = new THREE.Vector3();

export function merge(geos) {
  let nv = 0, ni = 0;
  for (const g of geos) { nv += g.attributes.position.count; ni += g.index ? g.index.count : g.attributes.position.count; }
  const has = n => geos.every(g => g.attributes[n]);
  const out = new THREE.BufferGeometry(), arr = {};
  for (const [n, s] of [['position', 3], ['normal', 3], ['uv', 2], ['color', 3]]) if (has(n)) arr[n] = [new Float32Array(nv * s), s];
  const idx = new Uint32Array(ni);
  let vo = 0, io = 0;
  for (const g of geos) {
    const c = g.attributes.position.count;
    for (const n in arr) arr[n][0].set(g.attributes[n].array.subarray(0, c * arr[n][1]), vo * arr[n][1]);
    if (g.index) for (let i = 0; i < g.index.count; i++) idx[io++] = g.index.array[i] + vo;
    else for (let i = 0; i < c; i++) idx[io++] = i + vo;
    vo += c;
  }
  for (const n in arr) out.setAttribute(n, new THREE.BufferAttribute(arr[n][0], arr[n][1]));
  out.setIndex(new THREE.BufferAttribute(idx, 1));
  return out;
}

export function paint(g, color) {
  _c.set(color);
  const n = g.attributes.position.count, a = new Float32Array(n * 3);
  for (let i = 0; i < n; i++) { a[i * 3] = _c.r; a[i * 3 + 1] = _c.g; a[i * 3 + 2] = _c.b; }
  g.setAttribute('color', new THREE.BufferAttribute(a, 3));
  return g;
}

// Stack of elliptical rings -> smooth closed solid. ring: [y, rx, rz, cx, cz, color]
export function loft(rings, seg = 12, square = 0) {
  const pos = [], col = [], uv = [], idx = [];
  const ringAt = (r, cap) => {
    _c.set(r[5]);
    for (let i = 0; i <= seg; i++) {
      const a = (i / seg) * Math.PI * 2, c = Math.cos(a), s = Math.sin(a);
      const k = 1 + square * (1 / Math.max(Math.abs(c), Math.abs(s)) - 1);
      const f = cap ? 0.001 : 1;
      pos.push((r[3] || 0) + c * r[1] * k * f, r[0], (r[4] || 0) + s * r[2] * k * f);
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

export class Kit {
  constructor() { this.g = []; }
  add(geo, color, x = 0, y = 0, z = 0, rx = 0, ry = 0, rz = 0, s = 1) {
    if (color !== null) paint(geo, color);
    _q.setFromEuler(_e.set(rx, ry, rz));
    geo.applyMatrix4(_m.compose(_v.set(x, y, z), _q, typeof s === 'number' ? _s.set(s, s, s) : _s.set(...s)));
    this.g.push(geo);
    return this;
  }
  box(w, h, d, color, x, y, z, rx, ry, rz) { return this.add(new THREE.BoxGeometry(w, h, d), color, x, y, z, rx, ry, rz); }
  // Cylinder along Z by default, which suits barrels.
  cyl(r, len, color, x, y, z, r2 = r, seg = 10) { return this.add(new THREE.CylinderGeometry(r2, r, len, seg), color, x, y, z, -Math.PI / 2); }
  ycyl(r, len, color, x, y, z, r2 = r, seg = 12) { return this.add(new THREE.CylinderGeometry(r2, r, len, seg), color, x, y, z); }
  ball(r, color, x, y, z, s = 1, seg = 12) { return this.add(new THREE.SphereGeometry(r, seg, Math.max(6, seg * .7 | 0)), color, x, y, z, 0, 0, 0, s); }
  geo() { return merge(this.g); }
}
