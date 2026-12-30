// What bullets leave in things. Sixteen marks are worked out once as little height maps: a crater with a bore in it, splintered planks,
// a dent, petals of torn steel. The shader slides the picture about under the surface as you move, so a hole looks as deep as it is.
// How big each one is comes from pit() in ballistics.js. Marks on doors, crates and cars travel with them.
import * as THREE from 'three';
import { V, Q, clamp, rand } from './physics.js';

const _hq = Q(), S4 = 4, HIDE = new THREE.Matrix4().makeScale(0, 0, 0), Z = V(0, 0, 1), UP = V(0, 1, 0), m4 = new THREE.Matrix4(), q1 = Q(), q2 = Q(), s1 = V(), v1 = V(), v2 = V(), v3 = V(), col = new THREE.Color(), _ray = new THREE.Raycaster();
// Which mark for which surface: [goes in, comes out, only dented, skipped off], the colour of what is underneath, and how deep it looks
const LOOK = {
  concrete: [[0, 1], 2, 0, 3, '#c9c4b8', .5], brick: [[0, 1], 2, 0, 3, '#b5705a', .5], wood: [[4], 5, 4, 7, '#d0a468', .55], metal: [[8], 9, 10, 11, '#c6cacc', .4], dirt: [[12], 12, 12, 12, '#5a4a36', .4],
  cloth: [[13], 13, 13, 13, '#77705f', .4], rubber: [[13], 13, 13, 13, '#2b2b2b', .4], foam: [[13], 13, 13, 13, '#b9b29a', .4], glass: [[14], 14, 14, 14, '#ffffff', 0],
};
// How far the mark reaches past the hole that was measured, for each picture
const REACH = [1.25, 1.25, 1.2, 1.3, 2.9, 1.25, 1.25, 1.3, 1.9, 1.35, 1.5, 1.3, 1.2, 1.6, 1, 1];

// ---- drawing them ----
function noise(seed) {
  const h = (x, y) => { let n = Math.imul(x, 374761393) + Math.imul(y, 668265263) + Math.imul(seed, 2147483647 % 99991); n = Math.imul(n ^ n >>> 13, 1274126177); return ((n ^ n >>> 16) >>> 0) / 4294967296; };
  return (x, y) => { const i = Math.floor(x), j = Math.floor(y), a = x - i, b = y - j, s = a * a * (3 - 2 * a), t = b * b * (3 - 2 * b); return (h(i, j) * (1 - s) + h(i + 1, j) * s) * (1 - t) + (h(i, j + 1) * (1 - s) + h(i + 1, j + 1) * s) * t; };
}
const sm = (a, b, x) => { x = clamp((x - a) / (b - a), 0, 1); return x * x * (3 - 2 * x); }, mix = (a, b, t) => a + (b - a) * t;
// Each returns [height (0 is the surface, -1 the bottom), brightness, how much of it there is, and how far it keeps the bare colour (1) rather than soot (0)]
const crater = (N, bore, deep, cracks, k0) => (x, y, q, a) => {
  const edge = .72 + .2 * (N(Math.cos(a) * 2.1 + 9, Math.sin(a) * 2.1 + 9) - .5) * 2 + .1 * (N(Math.cos(a) * 6 + 3, Math.sin(a) * 6 + 3) - .5) * 2, in1 = clamp(q / edge, 0, 9), f = N(x * 5 + 20, y * 5 + 4), g = N(x * 17, y * 17 + 40), facet = (Math.floor(f * 5) / 5 - .4) * .3 + (g - .5) * .14; let h = in1 < 1 ? -deep * (1 - in1 ** 1.7) * (1 + facet) - .1 * sm(1, .93, in1) * (1 + facet * 2) : 0, b = .74 + .34 * g + facet * .6, c = in1 < 1 ? 1 : .34 * sm(1.32, 1, in1) * (.4 + g), bare = 1;
  if (in1 < 1) b *= mix(.62, 1.08, sm(0, .6, in1)); const w = bore * (1 + .25 * (N(Math.cos(a) * 3, Math.sin(a) * 3) - .5)); if (q < w * 1.5) { const t = sm(w * 1.5, w * .9, q); h = mix(h, -1, t); b = mix(b, .02, t); bare = 1 - t; c = 1; }
  for (let i = 0; i < cracks; i++) { const ca = k0 + i * 6.283 / cracks + Math.sin(i * 7.3 + k0) * .6, d = Math.abs(Math.sin(a - ca)) * q + (N(q * 6 + i * 9, k0) - .5) * .1 * q, along = Math.cos(a - ca) > 0; if (along && q > w && q < .97 && d < .014 * (1.25 - q)) { h = Math.min(h, -.35); b = .16; c = Math.max(c, .8 * sm(.97, .7, q)); bare = .3; } } return [h, b, c, bare];
};
const DRAW = [
  s => crater(noise(3), .13, .42, 5, .4), s => crater(noise(17), .14, .5, 3, 2.1), s => crater(noise(29), .1, .6, 6, 1.2),
  () => { const N = noise(41); return (x, y) => { const t = (y + .9) / 1.8, w = .3 * Math.sin(clamp(t, 0, 1) * 3.14) ** .7 * (.7 + .5 * t) * (.8 + .5 * N(x * 4, y * 5)), k = Math.abs(x) / Math.max(w, .001), g = N(x * 15, y * 15); if (t < 0 || t > 1 || k > 1.35) return [0, 0, 0, 1]; return k < 1 ? [-.42 * (1 - k * k) * (.7 + g * .5), (.62 + .5 * g) * mix(.75, 1.05, k), 1, 1] : [0, .8, .25 * (1.35 - k) / .35, 1]; }; },
  () => { const N = noise(53); return (x, y, q, a) => { const e = q / (1 + .12 * (N(Math.cos(a) * 4, Math.sin(a) * 4) - .5)), g = N(x * 30, y * 4), split = Math.abs(x + .03 * Math.sin(y * 9)) < .02 * (1.05 - Math.abs(y)) && Math.abs(y) < .86 || Math.abs(x - .13) < .014 && y > .1 && y < .62; if (e < .3) return [-1, .02, 1, 0]; if (e < .46) return [-.5 * (1 - (e - .3) / .16), .35 + .5 * g, 1, .8]; if (split) return [-.4, .1, .85, .3]; if (e < .66) return [.12 * (1 - Math.abs(e - .54) / .12), .75 + .4 * g, .9 * sm(.66, .55, e), 1]; return [0, .3, 0, 1]; }; },
  () => wood(61), () => wood(73),
  () => { const N = noise(79); return (x, y) => { const t = (y + .9) / 1.8, w = .2 * Math.sin(clamp(t, 0, 1) * 3.14) ** .6 * (.8 + .6 * N(x * 18, y * 1.5)), k = Math.abs(x) / Math.max(w, .001), g = N(x * 34, y * 3); return t < 0 || t > 1 || k > 1 ? [0, 0, 0, 1] : [-.36 * (1 - k * k), .55 + .6 * g, sm(1, .85, k), 1]; }; },
  () => { const N = noise(83); return (x, y, q, a) => { const e = q * (1 + .06 * (N(Math.cos(a) * 5, Math.sin(a) * 5) - .5)), g = N(x * 24, y * 24), flake = .74 + .3 * (N(Math.cos(a) * 3 + 7, Math.sin(a) * 3) - .5); if (e < .42) return [-1, .015, 1, 0]; if (e < .56) return [-.42 * (.56 - e) / .14, .55 + .35 * g, 1, 1]; if (e < flake) return [.03, .85 + .25 * g, 1, 1]; return [0, .35, .5 * sm(flake + .2, flake, e), .2]; }; },
  () => { const N = noise(89); return (x, y, q, a) => { const n = 6, u = (a / 6.283 * n % 1 + 1) % 1, m = Math.abs(u - .5) * 2, tip = .3 + .1 * m, len = .72 + .22 * (1 - m) * (.7 + .6 * N(Math.floor(a / 6.283 * n) + 20, 3)), g = N(x * 22, y * 22); if (q < tip) return [-1, .015, 1, 0]; if (q < len) { const t = (q - tip) / (len - tip); return m > .86 ? [-.3, .1, 1, 0] : [.75 * Math.sin(t * 3.14) + .2, (.55 + .5 * (1 - t)) * (.8 + .35 * g) * mix(1, .5, m * m), 1, 1]; } return [0, .3, .4 * sm(len + .16, len, q), .1]; }; },
  () => { const N = noise(97); return (x, y, q, a) => { const g = N(x * 26, y * 26), ray = N(Math.cos(a) * 9 + 4, Math.sin(a) * 9 + 4), r = .5 + .4 * ray; if (q < .52) return [-.62 * (1 - (q / .52) ** 2), .62 + .5 * g - .25 * sm(.3, 0, q), 1, 1]; return q < r ? [0, .75 + .3 * g, .8 * sm(r, .5, q), 1] : [0, 0, 0, 1]; }; },
  () => { const N = noise(101); return (x, y) => { const t = (y + .92) / 1.84, w = .15 * Math.sin(clamp(t, 0, 1) * 3.14) ** .5 * (.85 + .3 * N(3, y * 6)), k = Math.abs(x) / Math.max(w, .001), g = N(x * 40, y * 2.5); return t < 0 || t > 1 || k > 1.25 ? [0, 0, 0, 1] : k < 1 ? [-.34 * (1 - k * k), .6 + .65 * g, 1, 1] : [.1, .4, (1.25 - k) * 3, .3]; }; },
  () => { const N = noise(107); return (x, y, q, a) => { const e = q / (.74 + .3 * (N(Math.cos(a) * 2 + 5, Math.sin(a) * 2 + 5) - .5) * 2 * .6), g = N(x * 13, y * 13), f = N(x * 32, y * 32), c = f > .72 && e < 1.3 ? .25 : 0; return [e < 1 ? -.8 * (1 - e * e) + (g - .5) * .16 : c * .4, mix(.3, 1, sm(0, .9, e)) * (.66 + .5 * g) + c, e < 1 ? sm(1, .82, e) * .96 : (sm(1.4, 1, e) * .5 * g + c) * sm(1.35, 1.1, e), 1]; }; },
  () => { const N = noise(109); return (x, y, q, a) => { const e = Math.hypot(x * 1.5, y) * (1 + .4 * (N(Math.cos(a) * 7, Math.sin(a) * 7) - .5)), g = N(x * 40, y * 40); return e < .34 ? [-1, .02, 1, 0] : e < .6 ? [.1, .5 + .7 * g, (.6 - e) / .26 * (.5 + g), .8] : [0, 0, 0, 1]; }; },
  () => { const N = noise(113); const L = Array.from({ length: 13 }, (_, i) => [i / 13 * 6.283 + (N(i * 3.1, 2) - .5) * .5, .45 + .55 * N(i * 5.7, 8)]); return (x, y, q, a) => { let c = q < .035 ? 0 : q < .1 ? .75 + .25 * N(x * 60, y * 60) : .16 * sm(.3, .1, q); if (q >= .035) for (const [l, r] of L) { const d = Math.abs(Math.sin(a - l + (N(q * 5, l) - .5) * .14)) * q; if (Math.cos(a - l) > 0 && q < r && d < .0075 * (1.2 - q)) c = Math.max(c, .95 * sm(r, r * .7, q)); } for (const r of [.24, .43]) { const k = r + (N(Math.cos(a) * 4 + r * 30, Math.sin(a) * 4) - .5) * .05; if (Math.abs(q - k) < .006 && N(Math.floor(a * 2.4) + 9, r * 40) > .42) c = Math.max(c, .7); } return [0, 1, c, 1]; }; },
  () => { const N = noise(127); return (x, y, q, a) => { const r = .5 + .5 * N(Math.cos(a) * 5 + 8, Math.sin(a) * 5 + 8) + .16 * N(Math.cos(a) * 19, Math.sin(a) * 19), g = N(x * 9, y * 9); return [q < .3 ? -.3 * (1 - q / .3) : 0, .07 + .2 * g * sm(.1, .8, q), clamp(sm(r, .12, q) * (.75 + .4 * g), 0, .94), 1]; }; },
];
// The far side of a plank: long splinters standing out, bright where the wood has never seen the light
function wood(seed) { const N = noise(seed); return (x, y) => { const i = Math.floor((x + 1) * 11 + N(1, y * 1.5) * .8), len = .34 + .62 * N(i * 1.7, seed) * (1 - (x / .62) ** 2), k = Math.abs(y + (N(i, 40) - .5) * .2) / Math.max(len, .01), g = N(x * 34, y * 3.4), hole = Math.hypot(x * 1.05, y * .75); if (Math.abs(x) > .56 || k > 1) return [0, 0, 0, 1]; if (hole < .2 + .05 * g) return [-1, .02, 1, 0]; const gap = Math.abs(((x + 1) * 11 + N(1, y * 1.5) * .8) % 1 - .5) > .44; return gap ? [-.35, .22, 1, .4] : [.1 + .75 * sm(.15, .85, k) * (.4 + N(i, 9)), (.72 + .5 * g) * mix(.72, 1.12, k), 1, 1]; }; }

let _sheet;
export function sheet(C = 192) {
  if (_sheet) return _sheet; const W = C * S4, A = new Uint8Array(W * W * 4), B = new Uint8Array(W * W * 4), H = new Float32Array(C * C);
  for (let n = 0; n < 16; n++) {
    const f = DRAW[n](n), ox = n % S4 * C, oy = (n / S4 | 0) * C; for (let j = 0; j < C; j++) for (let i = 0; i < C; i++) { const x = (i + .5) / C * 2 - 1, y = (j + .5) / C * 2 - 1, [h, b, a, bare] = f(x, y, Math.hypot(x, y), Math.atan2(y, x)), k = ((oy + j) * W + ox + i) * 4, v = clamp(b, 0, 1.25) / 1.25 * 255; H[j * C + i] = h; A[k] = A[k + 1] = v; A[k + 2] = bare * 255; A[k + 3] = i < 2 || j < 2 || i > C - 3 || j > C - 3 ? 0 : clamp(a, 0, 1) * 255; }
    for (let j = 0; j < C; j++) for (let i = 0; i < C; i++) { const g = (p, q) => H[clamp(q, 0, C - 1) * C + clamp(p, 0, C - 1)], dx = (g(i + 1, j) - g(i - 1, j)) * C * .055, dy = (g(i, j + 1) - g(i, j - 1)) * C * .055, l = 1 / Math.hypot(dx, dy, 1), k = ((oy + j) * W + ox + i) * 4; B[k] = (-dx * l * .5 + .5) * 255; B[k + 1] = (-dy * l * .5 + .5) * 255; B[k + 2] = clamp(H[j * C + i] * .5 + .5, 0, 1) * 255; B[k + 3] = 255; }
  }
  return (_sheet = [A, B].map(d => { const t = new THREE.DataTexture(d, W, W); t.magFilter = THREE.LinearFilter; t.minFilter = THREE.LinearMipmapLinearFilter; t.generateMipmaps = true; t.anisotropy = 4; t.needsUpdate = true; return t; }));
}

export class Holes {
  constructor(game, n = 420) {
    this.game = game; this.n = n; this.i = -1; this.at = []; const g = new THREE.PlaneGeometry(1, 1); g.setAttribute('cell', this.cell = new THREE.InstancedBufferAttribute(new Float32Array(n * 2), 2)); const [a, b] = sheet();
    const m = new THREE.MeshStandardMaterial({ map: a, normalMap: b, transparent: true, depthWrite: false, roughness: .86, polygonOffset: true, polygonOffsetFactor: -4, polygonOffsetUnits: -4 });
    m.onBeforeCompile = s => {
      s.vertexShader = 'attribute vec2 cell; varying vec2 vCell; varying vec3 vEye;\n' + s.vertexShader.replace('#include <begin_vertex>', '#include <begin_vertex>\n vCell=cell; { mat4 M=modelMatrix*instanceMatrix; vec3 d=cameraPosition-(M*vec4(position,1.)).xyz; float sx=length(M[0].xyz), sy=length(M[1].xyz); vEye=vec3(dot(d,M[0].xyz)/(sx*sx), dot(d,M[1].xyz)/(sy*sy), dot(d,normalize(cross(M[0].xyz,M[1].xyz)))/sqrt(sx*sy)); }');
      s.fragmentShader = 'varying vec2 vCell; varying vec3 vEye; vec2 hUv; vec4 hN;\n' + s.fragmentShader.replace('#include <map_fragment>', `{ vec2 base=vec2(mod(vCell.x,4.),floor(vCell.x/4.)), dx=dFdx(vMapUv)*.25, dy=dFdy(vMapUv)*.25, st=vEye.xy/max(vEye.z,.25)*vCell.y*.5, p=vMapUv; vec4 t;
        for(int i=0;i<7;i++){ float d=float(i)/7.; p=vMapUv-st*d; if(max(abs(p.x-.5),abs(p.y-.5))>.49) discard; t=textureGrad(normalMap,(base+p)*.25,dx,dy); if(1.-t.b*2.<=d+.001) break; }
        hUv=(base+p)*.25; hN=textureGrad(normalMap,hUv,dx,dy); vec4 c=textureGrad(map,hUv,dx,dy); float b=c.r*1.25; b*=b; diffuseColor.rgb=mix(vec3(.03,.028,.026),diffuseColor.rgb,c.b)*b*1.25; diffuseColor.a*=c.a; if(diffuseColor.a<.02) discard; }`)
        .replace('#include <normal_fragment_maps>', '{ vec2 n=hN.xy*2.-1.; normal=normalize(tbn*vec3(n,sqrt(max(.05,1.-dot(n,n))))); }');
    }; m.customProgramCacheKey = () => 'holes';
    const M = this.m = new THREE.InstancedMesh(g, m, n); M.frustumCulled = false; M.receiveShadow = true; M.renderOrder = 1; M.instanceMatrix.setUsage(THREE.DynamicDrawUsage); for (let i = 0; i < n; i++) { M.setMatrixAt(i, HIDE); M.setColorAt(i, col.set('#fff')); } game.scene.add(M);
  }
  clear() { for (let i = 0; i < this.n; i++) this.m.setMatrixAt(i, HIDE); this.m.instanceMatrix.needsUpdate = true; this.at.length = 0; this.i = -1; }
  // p, n: where, and which way the surface faces. pic: which mark. w: metres across. dir: which way a scrape runs. host: a thing it is stuck to
  put(p, n, pic, w, color, depth, { dir, host, long = 1 } = {}) {
    const i = this.i = (this.i + 1) % this.n; if (dir) { v2.copy(dir).addScaledVector(n, -dir.dot(n)); if (v2.lengthSq() < 1e-6) v2.set(1, 0, 0); v2.normalize(); } else if (pic >= 4 && pic <= 7 && Math.abs(n.y) < .7) v2.copy(UP).addScaledVector(n, -n.y).normalize(); else { v2.set(n.y, n.z, n.x).cross(n).normalize().applyAxisAngle(n, rand(6.283)); }
    v1.crossVectors(v2, n); m4.makeBasis(v1, v2, n); q1.setFromRotationMatrix(m4); const r = this.at[i] = { p: V().copy(p).addScaledVector(n, .0022 + (i % 7) * .00025), q: q1.clone(), s: V(w, w * long, 1), host: null }; if (host) { r.host = host; r.lp = r.p.clone().sub(host.position).applyQuaternion(q2.copy(host.quaternion).invert()); r.lq = q2.multiply(r.q).clone(); r.hp = V(1e9, 0, 0); r.hq = Q(); }
    this.cell.setXY(i, pic, depth); this.cell.needsUpdate = true; this.m.setMatrixAt(i, m4.compose(r.p, r.q, r.s)); this.m.instanceMatrix.needsUpdate = true; this.m.setColorAt(i, col.set(color)); this.m.instanceColor.needsUpdate = true; return i;
  }
  // The hole a round leaves, in or out. size: from pit(). way: 0 in, 1 out, 2 it did not get through, 3 it skipped
  // On a bar or a post the mark may be no wider than the thing itself
  fit(col, p, n, w) {
    const h = col?.halfExtents?.(); if (!h) return [p, w]; const q = _hq.copy(col.rotation()).invert(), t = col.translation(), l = V(p.x - t.x, p.y - t.y, p.z - t.z).applyQuaternion(q), m = V(n.x, n.y, n.z).applyQuaternion(q), A = ['x', 'y', 'z'], a = A.reduce((b, k) => (Math.abs(m[k]) > Math.abs(m[b]) ? k : b)); let s = w; for (const k of A) if (k !== a) s = Math.min(s, h[k] * 1.9); for (const k of A) if (k !== a) l[k] = clamp(l[k], s / 2 - h[k], h[k] - s / 2);
    return [l.applyQuaternion(q.invert()).add({ x: t.x, y: t.y, z: t.z }), s];
  }
  mark(p, n, surf, size, way, dir, meta, col) {
    if (meta?.bars) p = meta.bars(p, dir) || p;
    if (p.distanceToSquared(this.game.cam.position) > 8100) return; const L = LOOK[surf] || LOOK.concrete, pic = way ? L[way] : L[0][this.i & 1 && L[0].length > 1 ? 1 : 0], w = Math.max(.009, (way === 1 ? size.far : size.face)) * REACH[pic] * rand(.9, 1.12), [q, room] = meta?.slim ? [p, Math.min(w, meta.slim)] : meta?.kind === 'static' ? this.fit(col, p, n, w) : [p, w]; let host = null, at = q, face = n;
    if (meta && meta.kind !== 'static' && meta.kind !== 'glass') { host = hostOf(meta); if (!host || meta.char) return; const h = this.find(host, p, way === 1 ? v3.copy(dir).negate() : dir); if (h) { at = h.p; face = h.n; } else if (meta.veh) return; }
    this.put(at, face, pic, room, L[4], L[5], { dir: way === 3 ? dir : null, host, long: way === 3 ? 2.6 : pic === 5 ? 1.7 : 1 }); return true;
  }
  // The boxes the engine knows about are simpler than what you see, so look for the real surface near by
  find(host, p, d) {
    _ray.ray.origin.copy(p).addScaledVector(d, -.25); _ray.ray.direction.copy(d); _ray.near = 0; _ray.far = .75; host.updateMatrixWorld(true); const h = _ray.intersectObject(host, true).find(h => h.object.isMesh && !h.object.isInstancedMesh && !h.object.material.transparent); if (!h || !h.face) return null; const n = h.face.normal.clone().transformDirection(h.object.matrixWorld); if (n.dot(d) > 0) n.negate(); return { p: h.point, n };
  }
  // A pane that shatters or a crate that is gone takes its marks with it
  drop(host) { let ch = false; this.at.forEach((r, i) => { if (r && r.host === host) { this.m.setMatrixAt(i, HIDE); this.at[i] = null; ch = true; } }); if (ch) this.m.instanceMatrix.needsUpdate = true; }
  frame() {
    let ch = false; for (let i = 0; i < this.at.length; i++) { const r = this.at[i], h = r?.host; if (!h) continue; if (!h.parent) { this.m.setMatrixAt(i, HIDE); this.at[i] = null; ch = true; continue; } if (r.hp.distanceToSquared(h.position) < 1e-8 && Math.abs(r.hq.dot(h.quaternion)) > .999999) continue; r.hp.copy(h.position); r.hq.copy(h.quaternion); this.m.setMatrixAt(i, m4.compose(v1.copy(r.lp).applyQuaternion(h.quaternion).add(h.position), q1.copy(h.quaternion).multiply(r.lq), r.s)); ch = true; }
    if (ch) this.m.instanceMatrix.needsUpdate = true;
  }
}
export const hostOf = m => m.host || m.veh?.obj || (m.item?.obj || m.item?.group) || m.body?.syncEntry?.obj || null;
