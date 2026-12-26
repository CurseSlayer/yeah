// "Hill 60": two trench lines with a shelled village between them, a wood to the north and a farm to the south.
// About 190 by 140 metres, on real ground with rises, craters and trenches.
import * as THREE from 'three';
import { RAPIER, V, Q, grp, STATIC, HULL, clamp, lerp, rand } from './physics.js';
import { GameMap, tex, speck } from './map.js';
import { Kit, merge, paint, loft } from './mesh.js';

export const HX = 95, HZ = 70, FLAGS = [{ k: 'A', name: 'the wood', x: 3, z: -47 }, { k: 'B', name: 'the village', x: 0, z: 0 }, { k: 'C', name: 'the farm', x: 2, z: 45 }];
const hash = (x, z) => { const s = Math.sin(x * 127.1 + z * 311.7) * 43758.5453; return s - Math.floor(s); }, S = t => t * t * (3 - 2 * t);
const noise = (x, z) => { const i = Math.floor(x), j = Math.floor(z), u = S(x - i), v = S(z - j); return lerp(lerp(hash(i, j), hash(i + 1, j), u), lerp(hash(i, j + 1), hash(i + 1, j + 1), u), v); };
const step = (a, b, x) => S(clamp((x - a) / (b - a), 0, 1));
// Everybody has to build the same place, so nothing here may use Math.random for anything solid
let seed = 7; const R = (a = 1, b) => { seed = (seed * 1664525 + 1013904223) >>> 0; const r = seed / 4294967296; return b === undefined ? r * a : a + r * (b - a); };
const zig = (z, s) => s * 47 + (Math.abs(((z + 300) % 18) - 9) < 4.5 ? 1.6 : -1.6);
const CRATERS = []; for (let i = 0; i < 46; i++) { const x = R(-43, 43), z = R(-38, 33); if (Math.abs(z) < 25 && Math.abs(x) < 31 || Math.abs(z) < 4) continue; CRATERS.push([x, z, R(1.4, 3.6)]); }
export function ground(x, z) {
  const flat = Math.max((1 - step(24, 34, Math.abs(x))) * (1 - step(21, 29, Math.abs(z))), (1 - step(24, 32, Math.abs(x))) * step(33, 38, z), step(66, 74, Math.abs(x)) * (1 - step(16, 24, Math.abs(z))), (1 - step(2.5, 7, Math.abs(z))));
  let y = (noise(x * .035 + 9, z * .035 + 4) * 3.4 - 1.5 + noise(x * .13, z * .13) * .4) * (1 - flat); if (z < -34) y += step(-34, -52, z) * .9 * (1 - flat);
  for (const s of [-1, 1]) if (Math.abs(z) < 50) { const d = Math.abs(x - zig(Math.round(z), s)), e = 1 - step(44, 50, Math.abs(z)), road = step(3, 7, Math.abs(z)); y = lerp(y, y - 1.05, (1 - step(1.1, 2.5, d)) * e * road); if (d > 2.4 && d < 4.6) y += .2 * Math.sin((d - 2.4) / 2.2 * Math.PI) * e * road; }
  for (const [cx, cz, r] of CRATERS) { const d = Math.hypot(x - cx, z - cz) / r; if (d < 1.5) y += d < 1 ? -r * .3 * (1 - d * d) : r * .07 * Math.sin((d - 1) * 2 * Math.PI); }
  const out = Math.max(Math.abs(x) - HX, Math.abs(z) - HZ); if (out > 0) y += Math.pow(out, 1.12) * .085 * (.35 + noise(x * .021, z * .021) * 1.3); return y;
}
const onRoad = (x, z) => Math.abs(z + Math.sin(x * .05) * 1.2) < 3 || Math.abs(x + Math.sin(z * .07) * 1.4) < 2.1 && z > -44 && z < 40;

// Leaves and blades are lit from both sides
const soft = s => { s.fragmentShader = s.fragmentShader.replace('#include <normal_fragment_begin>', 'vec3 normal = normalize(vNormal); vec3 nonPerturbedNormal = normal;'); };
export class Field extends GameMap {
  y(x, z) { // the same flat triangles as the collider and the mesh
    const i = Math.floor(x + HX), j = Math.floor(z + HZ), w = HX * 2 + 1; if (i < 0 || j < 0 || i >= HX * 2 || j >= HZ * 2) return ground(x, z); const H = this.heights, u = x + HX - i, v = z + HZ - j, a = H[j * w + i], b = H[j * w + i + 1], c = H[(j + 1) * w + i], d = H[(j + 1) * w + i + 1]; return u + v < 1 ? a + (b - a) * u + (c - a) * v : d + (c - d) * (1 - u) + (b - d) * (1 - v);
  }
  build() {
    seed = 99; Object.assign(this, { C: .5, nx0: -HX + 2, nz0: -HZ + 2, nw: (HX * 2 - 4) * 2, nh: (HZ * 2 - 4) * 2, goals: [], hoop: null }); const w = HX * 2 + 1, h = HZ * 2 + 1; this.heights = new Float32Array(w * h); for (let j = 0; j < h; j++) for (let i = 0; i < w; i++) this.heights[j * w + i] = ground(i - HX, j - HZ);
    this.terrain(); this.trees = []; const k = this.kit, y = (x, z) => this.y(x, z), P = (t, x, z, ry = 0, up = .4) => this.prop(t, x, y(x, z) + up, z, ry);
    for (const [x, z, a, b] of [[0, -HZ, HX, .5], [0, HZ, HX, .5], [-HX, 0, .5, HZ], [HX, 0, .5, HZ]]) this.phys.staticBox(x, 20, z, a, 30, b, { surf: 'air' });

    // ---- the village ----
    const W = (at, o) => ({ at, w: 1.3, y0: .95, y1: 2.25, k: 'window', ...o }), gap = (at, w = 1.5) => ({ at, w, y1: 2.15, k: 'open' });
    this.H = 2.9;
    this.house(-22, -13, 9, 7, { n: [W(-2)], s: [gap(-1.5), W(2.4)], e: [gap(0, 1.4)], w: [W(0)] }, 1); this.house(-10, -14, 8, 7, { s: [gap(1), W(-2.2)], n: [gap(-1.6)], e: [W(0)], w: [W(1)] }, 0);
    this.house(12, -13, 9, 8, { s: [gap(-2), W(2)], n: [W(2), gap(-2)], e: [W(-1)], w: [gap(1)] }, 1); this.house(23, -12, 7, 8, { s: [gap(0)], n: [W(0)], w: [W(-1.4)], e: [gap(1.4)] }, 0);
    this.house(-21, 13, 8, 8, { n: [gap(1.4), W(-1.8)], s: [W(0)], e: [gap(-1)], w: [W(1.6)] }, 0); this.house(-9, 13, 7, 7, { n: [gap(-1)], s: [gap(1.4)], w: [W(0)], e: [W(-1)] }, 1);
    this.house(11, 13, 9, 7, { n: [W(-2.4), gap(1)], s: [W(1)], e: [gap(-.8)], w: [W(0)] }, 0); this.house(23, 14, 8, 8, { n: [gap(-1)], s: [W(-1.5), gap(1.8)], e: [W(1)], w: [W(-1.6)] }, 1);
    // A well, a stopped tram of rubble and walls in the square
    k.ycyl(1, .8, '#77736a', 0, .4, -5.6, 1, 16).ycyl(.8, .82, '#16181a', 0, .41, -5.6, .8, 16).box(.1, 1.9, .1, '#4b3a28', -.95, .95, -5.6).box(.1, 1.9, .1, '#4b3a28', .95, .95, -5.6).box(2.3, .1, .9, '#5b4630', 0, 1.95, -5.6); this.solid(0, 0, -5.6, 1.8, .82, 1.8, 'concrete');
    for (const [x, z, r] of [[-5, 4.6, 2.1], [6.4, -5, 1.8], [-14.5, -6, 1.5], [16.6, 6.4, 2.2], [-15, 7, 1.8], [18, -6.4, 1.4], [4.5, 8, 1.6]]) this.rubble(x, z, r);
    for (const [x, z, L, ry] of [[-4, -8.6, 4, 0], [5.6, 5.2, 3.6, 1.57], [-10, 6.2, 3, 0], [15.4, -5.2, 3, 1.57]]) this.ruin(x, z, L, ry);
    this.carHere(-7.6, -3, 1.4, '#3a2b24'); this.carHere(9, 2.4, .5, '#4b4a3f'); this.carHere(21, 1.5, 1.7, '#39464a');
    for (const [x, z] of [[-3, -10], [7, 9.5], [-17, 8.6], [17.2, -8.4]]) { P('crate', x, z, R(3), .35); P('barrel', x + .9, z + .3, 0, .47); } for (const [x, z] of [[-21, -12], [12, -12], [-9, 13], [23, 14]]) { this.prop('table', x, .4, z, R(3)); this.prop('chair', x + 1, .5, z + .4, R(3)); }

    // ---- trenches, wire and wrecks ----
    for (const s of [-1, 1]) {
      for (let z = -43; z <= 43; z += 4.4) { if (Math.abs(z) < 7) continue; const x = zig(Math.round(z), s) - s * 2.75; this.bags(x, z, 3.1, 1.5708 + R(-.08, .08), 1); if (R() < .4) P('crate', zig(Math.round(z), s) + s * .5, z, R(3), .35); }
      for (const z of [-7.5, 7.5]) this.bags(s * 43.6, z, 3.4, 1.4, 4); this.bags(s * 40, 3.6, 2.6, 1.5708, 4); this.bags(s * 40, -3.6, 2.6, 1.5708, 4);
      for (let z = -40; z <= 40; z += 8) if (Math.abs(z) > 6) this.wire(s * 38 + R(-1, 1), z + R(-1, 1), 5.6, 1.5708 + R(-.15, .15));
      // The camp behind the line
      this.tent(s * 79, -11, 0); this.tent(s * 79, 11, 0); this.truck(s * 72, -9, 1.5708 + s * .2, '#6c7550'); for (let i = 0; i < 6; i++) P('crate', s * (74 + (i % 3) * .75), 7.4 + (i / 3 | 0) * .8, 0, .35); this.bags(s * 67, 0, 5, 1.5708, 4); this.bags(s * 68, 9, 4, 1.5708, 4); this.bags(s * 68, -13, 4, 1.5708, 4);
      k.ycyl(.06, 7, '#50565a', s * 84, 3.5, 5, .04).box(2.4, .05, .05, '#50565a', s * 84, 6.6, 5).box(1.4, .04, .04, '#50565a', s * 84, 6.1, 5); this.solid(s * 84, 0, 5, .16, 7, .16);
    }
    this.tank(-32, 7.8, .5, '#6f7453'); this.tank(33, -9, 3.7, '#5e5145'); this.truck(27, 27, 2.2, '#5b524a'); this.truck(-34, -27, .7, '#6d6a4e');
    for (const [x, z] of [[-31, -5], [-30, 0], [-31, 5], [31, -2], [30, 3], [31.5, 7], [-12, -27], [12, -28], [-14, 28], [13, 28]]) this.hedgehog(x, z);

    // ---- the farm ----
    this.H = 3.4; this.house(-15, 47, 13, 9, { n: [gap(-3, 2.6), W(3)], s: [gap(2, 2.6)], e: [gap(-1.5)], w: [W(1)] }, 1, 'wood'); this.H = 2.9; this.house(17, 48, 9, 8, { n: [gap(1), W(-2.4)], w: [gap(0)], s: [W(0)], e: [W(1)] }, 1);
    for (const [x, z, ry] of [[-4, 40, .3], [-2.6, 41.2, 1.2], [7, 40.5, .1], [6, 50.6, .8], [-3.6, 51, 0], [27, 41, .5], [-27, 42, 1], [-27, 43.6, 1.2], [9, 58, .2], [-9, 59, .9]]) this.hay(x, z, ry);
    for (const [x, z, L, ry] of [[-26, 37, 9, 0], [-12, 36.6, 8, 0], [14, 36.8, 9, 0], [27, 36.4, 8, 0], [31, 50, 9, 1.5708], [-31, 52, 9, 1.5708], [-6, 62, 10, 0], [12, 62.4, 10, 0]]) this.stoneWall(x, z, L, ry);

    // ---- the wood ----
    this.bags(-3, -42.6, 3.4, 0, 4); this.bags(7.6, -46, 3.2, 1.4, 4); this.bags(-2.6, -51.6, 3.2, .3, 4); k.box(1.1, .8, .7, '#4a5136', 4.6, y(4.6, -49.6) + .4, -49.6).ycyl(.03, 4.6, '#50565a', 4.6, y(4.6, -49.6) + 2.7, -49.6, .015); this.solid(4.6, y(4.6, -49.6), -49.6, 1.1, .8, .7);
    for (const [x, z, L, ry] of [[-14, -44, 4.6, .4], [15, -53, 5, 1.1], [-22, -56, 4.4, 2.2], [26, -44, 4.8, .2], [-35, -50, 5, 1.7], [38, -55, 4.6, .8]]) this.log(x, z, L, ry);
    const spot = (x, z, r) => Math.abs(x) < HX - 2 && Math.abs(z) < HZ - 2 && !this.solids.some(s => Math.hypot(s.x - x, s.z - z) < Math.hypot(s.hx, s.hz) + r) && !FLAGS.some(f => Math.hypot(f.x - x, f.z - z) < 6) && !onRoad(x, z) && Math.min(Math.abs(x - zig(Math.round(z), 1)), Math.abs(x - zig(Math.round(z), -1))) > 4.5;
    for (let i = 0; i < 260 && this.trees.length < 118; i++) { const x = R(-88, 88), z = R(-67, -33); if (spot(x, z, 1.7)) this.pine(x, z); } for (let i = 0; i < 160 && this.trees.length < 160; i++) { const x = R(-92, 92), z = R(-34, 67); if (Math.abs(x) < 30 && z < 35 || Math.abs(x) > 64 && Math.abs(z) < 18) continue; if (spot(x, z, 3)) this.pine(x, z, R() < .45); }
    this.forest(); this.grass(); this.poles();
    this.flags = FLAGS.map(f => { const Y = y(f.x, f.z); k.ycyl(.05, 7, '#c9c6ba', f.x, Y + 3.5, f.z, .035).ycyl(.45, .16, '#77736a', f.x, Y + .08, f.z); this.phys.staticBox(f.x, Y + 3.5, f.z, .05, 3.5, .05, { surf: 'metal' }); const g = new THREE.PlaneGeometry(1.5, .95, 10, 5); g.translate(.75, 0, 0); const m = new THREE.Mesh(g, new THREE.MeshStandardMaterial({ color: '#d8d4c4', side: THREE.DoubleSide, roughness: .9 })); m.castShadow = true; m.position.set(f.x + .04, Y + 6.3, f.z); this.scene.add(m); return { ...f, y: Y, m, base: g.attributes.position.array.slice() }; });
    this.smokes = [[-32, 2.2, 7.8], [33, 2.2, -9], [12, 4, -13], [27, 2, 27]].map(p => ({ p: V(...p), t: 0 }));
  }

  terrain() {
    const w = HX * 2 + 1, h = HZ * 2 + 1, H = this.heights, col = new Float32Array(w * h); for (let j = 0; j < h; j++) for (let i = 0; i < w; i++) col[i * h + j] = H[j * w + i];
    this.phys.tag(this.phys.world.createCollider(RAPIER.ColliderDesc.heightfield(h - 1, w - 1, col, { x: HX * 2, y: 1, z: HZ * 2 }).setCollisionGroups(grp(STATIC, 0xffff)).setFriction(.8).setRestitution(.1)), { kind: 'static', surf: 'dirt' });
    const mat = new THREE.MeshStandardMaterial({ vertexColors: true, roughness: .97, map: tex(1024, (g, S) => { g.fillStyle = '#b9b9b9'; g.fillRect(0, 0, S, S); speck(g, S, 9000, ['#8d8d8d', '#dedede', '#a2a2a2', '#777'], .8, 5, .5); speck(g, S, 500, ['#f0ead8', '#5d5a52'], 1, 6, .6); for (let i = 0; i < 5000; i++) { const x = rand(S), y = rand(S); g.strokeStyle = `rgba(${Math.random() < .5 ? '60,62,50' : '235,232,205'},${rand(.1, .4)})`; g.lineWidth = rand(.6, 1.8); g.beginPath(); g.moveTo(x, y); g.lineTo(x + rand(-7, 7), y + rand(-14, 14)); g.stroke(); } }) });
    const patch = (x0, z0, nx, nz, s) => {
      const n = (nx + 1) * (nz + 1), p = new Float32Array(n * 3), c = new Float32Array(n * 3), u = new Float32Array(n * 2), idx = []; let q = 0; const C = new THREE.Color(), D = new THREE.Color();
      for (let j = 0; j <= nz; j++) for (let i = 0; i <= nx; i++, q++) { const x = x0 + i * s, z = z0 + j * s, y = ground(x, z), sl = Math.hypot(ground(x + .5, z) - ground(x - .5, z), ground(x, z + .5) - ground(x, z - .5)), n1 = noise(x * .21, z * .21), n2 = noise(x * .06 + 40, z * .06);
        C.set('#6f7448').lerp(D.set('#8a8052'), n1 * .8).lerp(D.set('#56603a'), n2 * .7); if (z < -33) C.lerp(D.set('#5c4f38'), step(-33, -41, z) * .75); if (Math.abs(x) < 33 && Math.abs(z) < 26) C.lerp(D.set('#7d7362'), .75); C.lerp(D.set('#5b4732'), clamp(sl * 1.5 - .25, 0, 1)); if (onRoad(x, z)) C.lerp(D.set(noise(x * .9, z * .9) > .5 ? '#76695a' : '#655847'), .85); for (const [cx, cz, r] of CRATERS) { const d = Math.hypot(x - cx, z - cz) / r; if (d < 1.7) C.lerp(D.set('#3b3026'), clamp(1.6 - d, 0, 1) * .85); } for (const e of [-1, 1]) if (Math.abs(z) < 50 && Math.abs(x - zig(Math.round(z), e)) < 1.9) C.lerp(D.set('#4c3b2a'), .8); C.multiplyScalar(1.25);
        p.set([x, y, z], q * 3); c.set([C.r, C.g, C.b], q * 3); u.set([x / 3.2, z / 3.2], q * 2); }
      for (let j = 0; j < nz; j++) for (let i = 0; i < nx; i++) { const a = j * (nx + 1) + i, b = a + 1, d = a + nx + 1, e = d + 1; idx.push(a, d, b, b, d, e); }
      const g = new THREE.BufferGeometry(); g.setAttribute('position', new THREE.BufferAttribute(p, 3)); g.setAttribute('color', new THREE.BufferAttribute(c, 3)); g.setAttribute('uv', new THREE.BufferAttribute(u, 2)); g.setIndex(idx); g.computeVertexNormals(); const m = new THREE.Mesh(g, mat); m.receiveShadow = true; this.scene.add(m); return m;
    };
    for (let i = 0; i < 5; i++) patch(-HX + i * 38, -HZ, 38, HZ * 2, 1); // in strips, so what is behind you is not drawn
    for (const [x, z, a, b] of [[-255, -230.5, 85, 27], [-255, 69.5, 85, 27]]) patch(x, z, a, b, 6).receiveShadow = false; for (const x of [-256.5, HX - .5]) patch(x, -HZ - 1, 27, 24, 6).receiveShadow = false;
  }

  // ---- pieces ----
  house(x, z, w, d, ops, roof, mat) {
    const H = this.H, mv = (l = [], o) => l.map(p => ({ ...p, at: p.at + o })), k = this.kit; this.skin = mat; this.wall('x', z - d / 2, x - w / 2, x + w / 2, mv(ops.n, x), -1); this.wall('x', z + d / 2, x - w / 2, x + w / 2, mv(ops.s, x), 1); this.wall('z', x - w / 2, z - d / 2, z + d / 2, mv(ops.w, z), -1); this.wall('z', x + w / 2, z - d / 2, z + d / 2, mv(ops.e, z), 1); this.skin = null;
    this.box('wood', x, -.96, z, w, 1, d, { ghost: true });
    if (roof) { // two slopes, a few tiles short
      this.box('wood', x, H, z, w, .1, d, { nonav: true }); const a = .62, L = d / 2 / Math.cos(a) + .3, y = H + .1 + Math.tan(a) * d / 4; for (const s of [-1, 1]) { const q = Q().setFromAxisAngle(V(1, 0, 0), s * a), g = new THREE.BoxGeometry(w + .5, .1, L); k.add(g, s > 0 ? '#5b4a42' : '#64524a', x, y, z + s * d / 4, s * a); this.phys.staticBox(x, y, z + s * d / 4, w / 2 + .25, .05, L / 2, { surf: 'wood' }, 0, q); for (let i = 0; i < 14; i++) k.box(R(.3, 1.1), .03, R(.2, .5), ['#4c3d37', '#77635a', '#40332e'][i % 3], x + R(-w / 2, w / 2), y + .07 + (z - (z + s * d / 4)) * 0, z + s * d / 4, s * a); }
      for (const s of [-1, 1]) { const g = new THREE.BufferGeometry(), e = x + s * (w / 2 - .02), t = Math.tan(a) * d / 2; g.setAttribute('position', new THREE.Float32BufferAttribute([e, H, z - d / 2, e, H + t, z, e, H, z + d / 2, e, H, z - d / 2, e, H, z + d / 2, e, H + t, z], 3)); g.setAttribute('uv', new THREE.Float32BufferAttribute(new Array(12).fill(0), 2)); g.computeVertexNormals(); k.add(g, mat ? '#5a4330' : '#93887a'); this.phys.staticBox(e, H + t * .4, z, .06, t * .4, d * .28, {}); }
      if (!mat) { k.box(.6, 1.6, .6, '#6b4438', x + w * .28, y + 1, z + .5); }
    } else { // the roof has come down
      for (let i = 0; i < 5; i++) { const bx = x + R(-w / 2, w / 2) * .8; k.box(.14, .16, d * .96, '#2f251c', bx, H + R(-.1, .1), z, 0, R(-.12, .12), 0); } for (const [u, v] of [[-.3, .25], [.3, -.28]]) this.rubble(x + u * w, z + v * d, 1);
      for (let u = -w / 2; u < w / 2; u += 1) for (const s of [-1, 1]) { const hh = R(-.1, .75); if (hh > .1) this.box('brick', x + u + .5, H, z + s * d / 2, 1, hh, .22, { nonav: true }); }
    }
  }
  ruin(x, z, L, ry) { for (let u = -L / 2; u < L / 2; u += .8) { const h = R(.7, 1.9), a = Math.cos(ry), b = Math.sin(ry); this.box('brick', x + (u + .4) * a, 0, z - (u + .4) * b, .8, h, .3, { ry }); } }
  rubble(x, z, r) { const y = this.y(x, z), k = this.kit; for (let i = 0; i < 26 * r; i++) { const a = R(6.28), d = Math.sqrt(R()) * r, s = R(.12, .42), h = Math.max(0, 1 - d / r) * .55 * r; k.box(s, s * .6, s * .8, ['#7d4a3a', '#8f887b', '#6b665c', '#93553f', '#57534b'][i % 5], x + Math.cos(a) * d, y + h * R(.6, 1), z + Math.sin(a) * d, R(3), R(3), R(3)); } for (let i = 0; i < 3; i++) k.box(.12, .12, R(1.2, 2.4), '#3a2d20', x + R(-r, r) * .5, y + .35 * r, z + R(-r, r) * .5, R(-.4, .4), R(3), 0); this.solid(x, y - .1, z, r * 1.15, .45 * r + .25, r * 1.15, 'concrete', R(1.5)); }
  bags(x, z, L, ry, rows) { // laid like bricks, each one slumped a little differently
    const y = this.y(x, z), k = this.kit, c = Math.cos(ry), n = Math.sin(ry), W = .5; for (let j = 0; j < rows; j++) for (let u = -L / 2 + (j % 2 ? W * .5 : W * .25); u < L / 2; u += W) for (const o of rows > 2 ? [-.13, .13] : [0]) { const g = new THREE.SphereGeometry(.5, 8, 6), p = g.attributes.position; for (let i = 0; i < p.count; i++) p.setXYZ(i, Math.sign(p.getX(i)) * Math.pow(Math.abs(p.getX(i) * 2), .6) * .5, Math.sign(p.getY(i)) * Math.pow(Math.abs(p.getY(i) * 2), .7) * .5, p.getZ(i)); g.scale(W * 1.04, .25, .32); g.computeVertexNormals(); k.add(g, ['#9b8c68', '#8a7c5a', '#a59673', '#7d7052'][(R() * 4) | 0], x + u * c + o * n, y + .1 + j * .22, z - u * n + o * c, R(-.08, .08), ry + R(-.1, .1), R(-.06, .06)); }
    this.solid(x, y - .3, z, L, rows * .22 + .32, rows > 2 ? .58 : .34, 'dirt', ry);
  }
  wire(x, z, L, ry) { const y = this.y(x, z), k = this.kit, c = Math.cos(ry), n = Math.sin(ry); for (const e of [-1, 0, 1]) for (const t of [-1, 1]) k.box(.05, 1.25, .05, '#4a3a28', x + e * L / 2 * c, y + .5, z - e * L / 2 * n, 0, ry, t * .5); for (const o of [-.25, .05, .28]) { const pts = [], turns = L * 2.4; for (let i = 0; i <= turns * 9; i++) { const a = i / 9 * 6.283, u = (i / (turns * 9) - .5) * L; pts.push(V(x + u * c + Math.sin(a) * .34 * n, y + .45 + o * .5 + Math.cos(a) * .36, z - u * n + Math.sin(a) * .34 * c + o)); } k.add(new THREE.TubeGeometry(new THREE.CatmullRomCurve3(pts), turns * 9 | 0, .008, 3), '#6d6760'); }
    const col = this.phys.staticBox(x, y + .45, z, L / 2, .5, .4, { surf: 'metal' }, ry); col.setCollisionGroups(grp(HULL, HULL)); this.solids.push({ x, z, y0: y, y1: y + .6, hx: L / 2, hz: .4, ry }); } // stops people, not bullets
  hedgehog(x, z) { const y = this.y(x, z); for (const [a, b, c] of [[.75, .4, .6], [-.7, 1.6, .5], [.2, 2.7, -.8]]) this.kit.box(.12, .12, 2, '#4d4238', x, y + .6, z, a, b, c); this.solid(x, y, z, 1.05, .95, 1.05, 'metal', R(1.5)); }
  tent(x, z, ry) { const y = this.y(x, z), k = this.kit; for (const s of [-1, 1]) { k.box(6, .05, 2.9, s > 0 ? '#5d6244' : '#545a3e', x, y + 1.15, z + s * 1.15, s * .82); this.phys.staticBox(x, y + 1.15, z + s * 1.15, 3, .03, 1.45, { surf: 'cloth' }, 0, Q().setFromAxisAngle(V(1, 0, 0), s * .82)); this.solids.push({ x, z: z + s * 1.5, y0: y, y1: y + 1.4, hx: 3, hz: .65, ry: 0 }); } for (const e of [-2.8, 2.8]) k.box(.07, 2.2, .07, '#4a3a28', x + e, y + 1.1, z); }
  hay(x, z, ry) { const y = this.y(x, z), k = this.kit; k.add(new THREE.CylinderGeometry(.72, .72, 1.25, 20), '#b39a55', x, y + .7, z, Math.PI / 2, 0, ry); for (let i = 0; i < 24; i++) { const a = R(6.28); k.box(.02, .02, R(.2, .5), ['#cdb36a', '#8f7a3e'][i % 2], x + Math.cos(a) * .7, y + .7 + Math.sin(a) * .7, z + R(-.5, .5), R(3), R(3)); } this.solid(x, y, z, 1.35, 1.4, 1.3, 'dirt', ry); }
  stoneWall(x, z, L, ry) { const y = this.y(x, z), c = Math.cos(ry), n = Math.sin(ry); for (let u = -L / 2; u < L / 2; u += .38) for (let j = 0; j < 4; j++) this.kit.box(R(.34, .46), R(.24, .31), R(.38, .5), ['#8b867a', '#767167', '#9a9486', '#686358'][(R() * 4) | 0], x + (u + (j % 2) * .19) * c, y + .1 + j * .26, z - (u + (j % 2) * .19) * n, R(-.05, .05), ry + R(-.08, .08), R(-.05, .05)); this.solid(x, y - .2, z, L, 1.22, .46, 'concrete', ry); }
  log(x, z, L, ry) { const y = this.y(x, z), g = new THREE.CylinderGeometry(.3, .36, L, 11); g.rotateZ(Math.PI / 2); this.kit.add(g, '#4d3f30', x, y + .3, z, 0, ry); for (let i = 0; i < 6; i++) this.kit.ycyl(.03, R(.4, .9), '#43372a', x + R(-L / 2, L / 2) * Math.cos(ry), y + .75, z - R(-L / 2, L / 2) * Math.sin(ry) * .2, .015, 5); this.solid(x, y - .1, z, L, .85, .62, 'wood', ry); }
  carHere(x, z, ry, c) { this.car(x, z, ry, c); }
  truck(x, z, ry, c) {
    const y = this.y(x, z), k = new Kit(), dk = '#17181a'; k.box(2.1, .25, 6, '#26272a', 0, .85, 0).box(2.1, 1.35, 1.7, c, 0, 1.6, -2.05).box(1.9, .55, .06, '#11171a', 0, 1.95, -2.92, .12).box(1.8, .7, .5, c, 0, 1.25, -3.05).box(1.3, .5, .06, dk, 0, 1.2, -3.32).box(2.2, .1, 3.9, '#5a4a35', 0, 1.02, 1.05); for (const s of [-1, 1]) { k.box(.07, .7, 3.9, c, s * 1.08, 1.4, 1.05); for (const w of [-2.1, .9, 2.1]) k.add(new THREE.CylinderGeometry(.5, .5, .3, 18), dk, s * .95, .5, w, 0, 0, Math.PI / 2).add(new THREE.CylinderGeometry(.22, .22, .32, 10), '#5c5a50', s * .95, .5, w, 0, 0, Math.PI / 2); for (let i = 0; i < 4; i++) k.box(.05, 1.3, .05, '#3a3c38', s * 1.05, 2.3, -.7 + i * 1.2); } for (let i = 0; i < 4; i++) k.box(2.1, .05, .05, '#3a3c38', 0, 2.95, -.7 + i * 1.2); k.box(2.2, .7, .07, c, 0, 1.4, 3); this.wreck(k, x, y, z, ry); this.solid(x, y, z, 2.2, 1.75, 6.2, 'metal', ry); const s = Math.sin(ry), q = Math.cos(ry); this.solid(x - s * 2.05, y + 1.7, z - q * 2.05, 2.1, .65, 1.7, 'metal', ry);
  }
  tank(x, z, ry, c) {
    const y = this.y(x, z), k = new Kit(), d = new THREE.Color(c).multiplyScalar(.7), t = '#1d1c1a', hull = loft([[.5, 1.05, 2.9, 0, 0, c], [.95, 1.55, 3.3, 0, 0, c], [1.35, 1.6, 3.1, 0, .1, c], [1.5, 1.5, 2.7, 0, .2, c]], 4 * 4, 1), tur = loft([[1.5, 1, 1.35, 0, .1, c], [1.8, 1.12, 1.5, 0, .1, c], [2.15, .85, 1.15, 0, .25, c], [2.2, .6, .8, 0, .3, c]], 18, .25); k.add(hull, null); k.add(tur, null, 0, 0, 0, 0, .35); const a = .35; const gun = (r0, r1, L, u) => { const g = new THREE.CylinderGeometry(r0, r1, L, 12); g.rotateX(-Math.PI / 2 + .05); k.add(g, d, -Math.sin(a) * u, 1.8 + (u - 1.2) * .05, -Math.cos(a) * u + .1, 0, a); }; gun(.075, .09, 3.7, 2.9); gun(.12, .12, .5, 4.7); k.ycyl(.32, .12, d, .35, 2.25, .5, .32, 16);
    for (const s of [-1, 1]) { k.box(.5, .1, 6.3, d, s * 1.45, 1.02, 0); for (let i = 0; i < 6; i++) k.add(new THREE.CylinderGeometry(.36, .36, .38, 16), '#33302a', s * 1.45, .45, -2.3 + i * .92, 0, 0, Math.PI / 2).add(new THREE.CylinderGeometry(.13, .13, .4, 10), '#57524a', s * 1.45, .45, -2.3 + i * .92, 0, 0, Math.PI / 2); for (let i = 0; i < 32; i++) { k.box(.46, .05, .16, t, s * 1.45, .03, -2.9 + i * .187).box(.46, .05, .16, t, s * 1.45, .86, -2.9 + i * .187); } k.box(.46, .62, .06, t, s * 1.45, .46, -3.02, .5).box(.46, .62, .06, t, s * 1.45, .46, 3.02, -.5); }
    for (let i = 0; i < 9; i++) k.box(R(.2, .7), .012, R(.2, .7), '#100e0d', R(-1.2, 1.2), 1.52, R(-2.4, 2.4), 0, R(3)); this.wreck(k, x, y, z, ry); this.solid(x, y, z, 3.4, 1.5, 6.3, 'metal', ry); this.solid(x, y + 1.5, z, 2, .7, 2.6, 'metal', ry);
  }
  wreck(k, x, y, z, ry) { const m = new THREE.Mesh(k.geo(), this.M.paint); m.position.set(x, y, z); m.rotation.y = ry; m.castShadow = m.receiveShadow = true; this.scene.add(m); }
  pine(x, z, dead) { this.trees.push({ x, z, y: this.y(x, z) - .15, h: dead ? R(3, 6.5) : R(7.5, 13), r: R(6.28), dead, s: R(.85, 1.2) }); this.solid(x, this.y(x, z) - .3, z, .36, dead ? 3 : 6, .36, 'wood'); }
  forest() {
    const make = seg => { // boughs drooping off a trunk, ragged at the ends
      const k = new Kit(); k.ycyl(.019, 1, '#4a3b2d', 0, .5, 0, .004, 7); for (let i = 0; i < seg; i++) { const t = i / seg, y = .24 + t * .74, L = (1 - t) * .2 + .025, n = 7; for (let j = 0; j < n; j++) { const a = j / n * 6.283 + i * 1.1 + hash(i, j), l = L * (.7 + hash(j, i) * .5), g = new THREE.BufferGeometry(), w = l * .34, d = -l * .42; const P = (u, v, o) => [Math.cos(a) * u - Math.sin(a) * v, y + o, Math.sin(a) * u + Math.cos(a) * v]; const c = P(0, 0, .02), e = P(l, 0, d), f = P(l * .55, w, d * .75), h = P(l * .55, -w, d * .75), m = P(l * .55, 0, d * .32); g.setAttribute('position', new THREE.Float32BufferAttribute([...c, ...m, ...f, ...m, ...e, ...f, ...c, ...h, ...m, ...m, ...h, ...e], 3)); g.setAttribute('uv', new THREE.Float32BufferAttribute(new Array(24).fill(0), 2)); const N = []; for (let v = 0; v < 12; v++) { const o = v < 6 ? .35 : -.35; N.push(Math.cos(a) * .45 - Math.sin(a) * o, .8, Math.sin(a) * .45 + Math.cos(a) * o); } g.setAttribute('normal', new THREE.Float32BufferAttribute(N, 3)); k.add(g, ['#4a5f3c', '#566f45', '#3f5233', '#647c50'][(i + j) % 4]); } } return k.geo(); };
    const stump = () => { const k = new Kit(); k.ycyl(.035, .8, '#40362b', 0, .4, 0, .022, 7); for (let i = 0; i < 6; i++) k.box(.012, .24, .008, '#8a7355', Math.cos(i) * .013, .86 + hash(i, 1) * .1, Math.sin(i) * .013, hash(i, 2) * .3, i, 0); for (let i = 0; i < 5; i++) { const a = i * 1.9; k.add(new THREE.CylinderGeometry(.002, .008, .2, 4), '#3a3128', Math.cos(a) * .07, .4 + i * .08, Math.sin(a) * .07, Math.sin(a) * 1.1, 0, -Math.cos(a) * 1.1); } return k.geo(); };
    const mat = new THREE.MeshStandardMaterial({ vertexColors: true, roughness: .95, side: THREE.DoubleSide, onBeforeCompile: soft }), M = new THREE.Matrix4(), q = Q(); for (const [g, l] of [[make(9), this.trees.filter(t => !t.dead)], [stump(), this.trees.filter(t => t.dead)]]) { const zones = {}; for (const t of l) (zones[(t.x > 30) - (t.x < -30)] ||= []).push(t); for (const L of Object.values(zones)) { const m = new THREE.InstancedMesh(g, mat, L.length); L.forEach((t, i) => m.setMatrixAt(i, M.compose(V(t.x, t.y, t.z), q.setFromAxisAngle(V(0, 1, 0), t.r), V(t.h * t.s, t.h, t.h * t.s)))); m.castShadow = m.receiveShadow = true; m.computeBoundingSphere(); this.scene.add(m); } }
  }
  grass() { // tufts, thick by the wood and in the farm's field, trodden away on the roads
    const map = tex(256, (g, S) => { g.clearRect(0, 0, S, S); for (let i = 0; i < 46; i++) { const x = rand(S * .08, S * .92), h = rand(S * .35, S * .95), b = rand(-26, 26); g.fillStyle = `hsl(${rand(48, 78)} ${rand(22, 40)}% ${rand(34, 62)}%)`; g.beginPath(); g.moveTo(x - 4, S); g.quadraticCurveTo(x + b * .3, S - h * .6, x + b, S - h); g.quadraticCurveTo(x + b * .3 + 4, S - h * .6, x + 4, S); g.fill(); } }); map.wrapS = map.wrapT = THREE.ClampToEdgeWrapping;
    const mat = new THREE.MeshStandardMaterial({ map, alphaTest: .4, side: THREE.DoubleSide, roughness: 1, onBeforeCompile: soft }), geo = (() => { const l = [0, 1.05, 2.1].map(a => { const g = new THREE.PlaneGeometry(1, 1); g.translate(0, .5, 0); g.rotateY(a); const n = g.attributes.normal; for (let i = 0; i < n.count; i++) n.setXYZ(i, 0, 1, 0); return g; }); return merge(l); })(), M = new THREE.Matrix4(), q = Q(), C = new THREE.Color(), zones = {};
    for (let i = 0; i < 9000; i++) { const wheat = i > 6400, x = wheat ? R(-62, -34) + (i % 2 ? 0 : 97) : R(-HX, HX), z = wheat ? R(37, 66) : R(-HZ, HZ); if (onRoad(x, z) || Math.abs(x) < 32 && Math.abs(z) < 25 && R() < .93 || !wheat && noise(x * .1, z * .1) < .35 || CRATERS.some(([a, b, r]) => Math.hypot(a - x, b - z) < r)) continue; if ([-1, 1].some(s => Math.abs(x - zig(Math.round(z), s)) < 2.6 && Math.abs(z) < 50)) continue; if (this.solids.some(s => Math.abs(s.x - x) < s.hx && Math.abs(s.z - z) < s.hz + .1)) continue; (zones[Math.floor((x + HX) / 48) + ',' + Math.floor((z + HZ) / 47)] ||= []).push([x, z, wheat]); }
    for (const L of Object.values(zones)) { const m = new THREE.InstancedMesh(geo, mat, L.length); L.forEach(([x, z, w], i) => { const h = w ? R(.75, 1) : R(.22, .55); m.setMatrixAt(i, M.compose(V(x, this.y(x, z) - .04, z), q.setFromAxisAngle(V(0, 1, 0), R(3)), V(w ? .8 : R(.5, 1.1), h, w ? .8 : R(.5, 1.1)))); m.setColorAt(i, w ? C.set('#e0c27c') : C.set('#b9bd8c').lerp(new THREE.Color('#8f9a62'), R())); }); m.receiveShadow = true; m.computeBoundingSphere(); this.scene.add(m); }
  }
  poles() { const k = this.kit; let last = null; for (let x = -90; x <= 90; x += 20) { const z = 4.6, y = this.y(x, z); if (Math.abs(Math.abs(x) - 47) < 5) { last = null; continue; } k.ycyl(.11, 7, '#4d3f30', x, y + 3.5, z, .08, 9).box(1.5, .1, .1, '#4d3f30', x, y + 6.6, z, 0, 1.57); for (const o of [-.6, .6]) k.ycyl(.035, .12, '#c9c6ba', x, y + 6.72, z + o); this.solid(x, y - .2, z, .22, 7.2, .22, 'wood'); if (last) for (const o of [-.6, .6]) { const a = V(last[0], last[1] + 6.76, z + o), b = V(x, y + 6.76, z + o), m = a.clone().lerp(b, .5); m.y -= .7; k.add(new THREE.TubeGeometry(new THREE.QuadraticBezierCurve3(a, m, b), 10, .012, 3), '#1a1a1a'); } last = [x, y]; } }
  car(x, z, ry, c) { super.car(x, z, ry, c); }

  // ---- alive ----
  setFlag(i, own, up) { const f = this.flags[i]; if (f.shown !== own) { f.shown = own; f.m.material.color.set(own === 0 ? '#5f8fbf' : own === 1 ? '#b5483a' : '#d8d4c4'); } f.m.position.y = f.y + 1.6 + 4.8 * clamp(up, 0, 1); }
  frame(dt, t) {
    for (const f of this.flags) { const p = f.m.geometry.attributes.position; for (let i = 0; i < p.count; i++) { const x = f.base[i * 3]; p.setZ(i, Math.sin(x * 4 - t * 5 + f.x) * .13 * x); p.setY(i, f.base[i * 3 + 1] - x * .12 + Math.sin(x * 3 - t * 4) * .03 * x); } p.needsUpdate = true; }
    const cam = this.game.cam.position; for (const s of this.smokes) { s.t -= dt; if (s.t > 0) continue; s.t = .45; if (cam.distanceTo(s.p) > 5) this.game.fx.particle(s.p, V(rand(.3, .9), rand(1.2, 1.9), rand(-.2, .3)), .7, rand(3.5, 6), rand(5, 8), '#26231f', .38, .12, .08); }
  }
}
