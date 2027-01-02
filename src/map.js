// "Works No. 4": a shut-down machine shop, its yard and its ball court. Also builds the navigation grid.
import * as THREE from 'three';
import { RAPIER, V, Q, grp, STATIC, PROP, HULL, SMALL, rand, clamp } from './physics.js';
import { Kit, merge, paint, loft, PAINTED, METAL, POLY, GLOSS, PLAIN } from './mesh.js';
import { Item } from './items.js';
import { propShape } from './props.js';
import { surfaced, grain, BUMP } from './surface.js';
import { Vehicle, saloon, wheel, lamp } from './vehicles.js';

export const B = { x0: -15, x1: 15, z0: -16, z1: 4, h: 3.4 }; // building bounds
export const EXTRACT = V(-19.5, 0, 17.5);

// Cheap baked-looking light: indoor ambient drops, floors and corners darken a touch.
export function patchShaders() {
  const code = `
  { vec3 wp = (-vViewPosition) * mat3(viewMatrix) + cameraPosition;
    vec2 hd = abs(wp.xz - vec2(0., -6.)) - vec2(15., 10.);
    float inside = (1. - smoothstep(-1.6, .1, max(hd.x, hd.y))) * step(wp.y, 3.45), low = smoothstep(-.02, .5, wp.y);
    #ifdef USE_FOG
    if (fract(fogNear) > .25) { inside = 0.; low = 1.; } // out on the battlefield there is no works to be inside of
    #endif
    float occ = mix(1., .66, inside) * mix(.62, 1., low);
    occ *= mix(1., mix(1., .72, smoothstep(2.7, 3.4, wp.y)), inside);
    reflectedLight.indirectDiffuse *= occ; reflectedLight.indirectSpecular *= occ; }`;
  for (const k of ['standard', 'physical']) THREE.ShaderLib[k].fragmentShader = THREE.ShaderLib[k].fragmentShader.replace('#include <aomap_fragment>', '#include <aomap_fragment>' + code);
}

function tex(size, draw, srgb = true) { // drawn large, then halved, which takes the edge off the brush
  const big = document.createElement('canvas'); big.width = big.height = size; draw(big.getContext('2d'), size); const c = document.createElement('canvas'); c.width = c.height = Math.max(64, size / 2); const cg = c.getContext('2d'); cg.drawImage(big, 0, 0, c.width, c.height); const t = new THREE.CanvasTexture(c); t.wrapS = t.wrapT = THREE.RepeatWrapping; t.anisotropy = 8; if (srgb) t.colorSpace = THREE.SRGBColorSpace; return t; }
const speck = (g, S, n, cols, r0, r1, a) => { for (let i = 0; i < n; i++) { g.globalAlpha = rand(a * .3, a); g.fillStyle = cols[(Math.random() * cols.length) | 0]; const r = rand(r0, r1); g.beginPath(); g.ellipse(rand(S), rand(S), r, r * rand(.5, 1), rand(3), 0, 7); g.fill(); } g.globalAlpha = 1; };
const cracks = (g, S, n, col, w = 1) => { g.strokeStyle = col; for (let i = 0; i < n; i++) { let x = rand(S), y = rand(S), a = rand(6.3); g.lineWidth = rand(.4, w); g.beginPath(); g.moveTo(x, y); for (let k = 0; k < 9; k++) { a += rand(-.7, .7); x += Math.cos(a) * S * .035; y += Math.sin(a) * S * .035; g.lineTo(x, y); } g.stroke(); } };

function materials() {
  const M = {}, std = (map, size, o = {}) => { const m = new THREE.MeshStandardMaterial({ map, roughness: .9, metalness: 0, ...o }); m.userData.size = size; return m; };
  M.brick = std(tex(512, (g, S) => { g.fillStyle = '#8f8a80'; g.fillRect(0, 0, S, S); const h = S / 16, w = S / 6; for (let r = 0; r < 16; r++) for (let c = -1; c < 7; c++) { const l = rand(28, 40); g.fillStyle = `hsl(${rand(8, 18)} ${rand(24, 38)}% ${l}%)`; g.fillRect(c * w + (r % 2 ? w / 2 : 0) + 2, r * h + 2, w - 4, h - 4); } speck(g, S, 900, ['#000', '#c9bfae', '#5a3b30'], 1, 5, .16); speck(g, S, 18, ['#2a2320', '#d8d0c2'], 20, 70, .1); }), 2);
  M.plaster = std(tex(1024, (g, S) => { const k = S * (1 - 1.45 / 3.4); g.fillStyle = '#c9c7b8'; g.fillRect(0, 0, S, k); g.fillStyle = '#527a6b'; g.fillRect(0, k, S, S - k); g.fillStyle = '#33534a'; g.fillRect(0, k - 5, S, 9); speck(g, S, 260, ['#8f8a78', '#e9e6da', '#6f7a70'], 4, 46, .1); g.fillStyle = 'rgba(30,26,20,.55)'; g.fillRect(0, S - 34, S, 34); for (let i = 0; i < 9; i++) { const x = rand(S), y = rand(k * .6, S * .95), r = rand(10, 42); g.fillStyle = '#a9a493'; g.beginPath(); for (let j = 0; j < 14; j++) { const a = j / 14 * 6.28; g.lineTo(x + Math.cos(a) * r * rand(.6, 1.2), y + Math.sin(a) * r * rand(.4, 1)); } g.fill(); } cracks(g, S, 9, 'rgba(50,45,38,.6)', 2); for (let i = 0; i < 6; i++) { const x = rand(S), gr = g.createLinearGradient(0, 0, 0, S * .5); gr.addColorStop(0, 'rgba(86,70,42,.35)'); gr.addColorStop(1, 'rgba(86,70,42,0)'); g.fillStyle = gr; g.fillRect(x, 0, rand(8, 40), S * .5); } }), 3.4);
  M.concrete = std(tex(512, (g, S) => { g.fillStyle = '#8c8a84'; g.fillRect(0, 0, S, S); speck(g, S, 1500, ['#6f6d68', '#a8a59d', '#5d5a55'], 1, 7, .3); speck(g, S, 24, ['#4e4a44', '#aaa69c'], 20, 80, .13); cracks(g, S, 7, 'rgba(40,38,35,.55)', 1.6); g.strokeStyle = 'rgba(40,38,35,.4)'; g.lineWidth = 2; g.strokeRect(0, 0, S, S); }), 3);
  M.floor = std(tex(512, (g, S) => { const n = 8, s = S / n; for (let y = 0; y < n; y++) for (let x = 0; x < n; x++) { const c = (x + y) % 2; g.fillStyle = c ? `hsl(24 22% ${rand(29, 34)}%)` : `hsl(44 18% ${rand(60, 67)}%)`; g.fillRect(x * s, y * s, s, s); } g.strokeStyle = 'rgba(30,24,20,.6)'; g.lineWidth = 1.5; for (let i = 0; i <= n; i++) { g.beginPath(); g.moveTo(i * s, 0); g.lineTo(i * s, S); g.moveTo(0, i * s); g.lineTo(S, i * s); g.stroke(); } speck(g, S, 500, ['#241e18', '#cfc5ae'], 1, 9, .18); }), 2.4, { roughness: .5 });
  M.asphalt = std(tex(1024, (g, S) => { g.fillStyle = '#4b4c4c'; g.fillRect(0, 0, S, S); speck(g, S, 9000, ['#333435', '#6d6c69', '#585858', '#2a2a2b'], .6, 2.6, .55); speck(g, S, 14, ['#343536', '#5d5b57'], 40, 140, .22); cracks(g, S, 14, 'rgba(24,24,24,.8)', 2.4); }), 7);
  M.clay = std(tex(512, (g, S) => { g.fillStyle = '#6b4d42'; g.fillRect(0, 0, S, S); speck(g, S, 2400, ['#5a4038', '#7d5d50', '#4a342c'], 1, 6, .4); cracks(g, S, 8, 'rgba(60,24,14,.7)', 2); }), 4);
  M.panel = std(tex(512, (g, S) => { for (let i = 0; i < 8; i++) { g.fillStyle = `hsl(26 ${rand(30, 42)}% ${rand(17, 24)}%)`; g.fillRect(i * S / 8, 0, S / 8 - 4, S); g.fillStyle = 'rgba(0,0,0,.5)'; g.fillRect((i + 1) * S / 8 - 4, 0, 4, S); } speck(g, S, 500, ['#120a05', '#5a3a1c'], 1, 6, .35); }), 1.1);
  M.dirt = std(tex(512, (g, S) => { g.fillStyle = '#6a604a'; g.fillRect(0, 0, S, S); speck(g, S, 2600, ['#4f4737', '#83775a', '#7d7a4c', '#5d6038'], 1, 7, .45); speck(g, S, 600, ['#9a8a4e', '#8c5e2c', '#b08a3a'], 1, 4, .7); }), 4);
  M.wood = std(tex(512, (g, S) => { for (let i = 0; i < 4; i++) { g.fillStyle = `hsl(30 ${rand(28, 38)}% ${rand(38, 47)}%)`; g.fillRect(0, i * S / 4, S, S / 4 - 3); for (let k = 0; k < 22; k++) { g.strokeStyle = `rgba(60,36,16,${rand(.1, .35)})`; g.lineWidth = rand(.6, 2); const y = i * S / 4 + rand(S / 4 - 6); g.beginPath(); g.moveTo(0, y); g.bezierCurveTo(S * .3, y + rand(-6, 6), S * .6, y + rand(-6, 6), S, y); g.stroke(); } } }), 1);
  M.metal = std(tex(256, (g, S) => { g.fillStyle = '#7f8785'; g.fillRect(0, 0, S, S); speck(g, S, 300, ['#5e6462', '#9da5a2', '#6a4a30'], 1, 8, .25); }), 1.5, { roughness: .55, metalness: .5 });
  M.corr = std(tex(256, (g, S) => { for (let i = 0; i < S; i++) { const l = 128 + 52 * Math.sin(i / S * 6.283 * 6); g.fillStyle = `rgb(${l},${l},${l})`; g.fillRect(i, 0, 1, S); } speck(g, S, 70, ['#7a4a2a', '#3a2a20'], 2, 9, .3); }), 1.4, { roughness: .6, metalness: .35, vertexColors: true });
  M.ceil = std(tex(256, (g, S) => { g.fillStyle = '#bdbbb0'; g.fillRect(0, 0, S, S); speck(g, S, 60, ['#8b7a55', '#d9d6ca'], 6, 34, .14); g.strokeStyle = 'rgba(60,58,50,.5)'; g.strokeRect(0, 0, S, S); }), 1.5);
  // Pantiles in rows, lime render that has come off in patches, and old upright boards
  M.tiles = std(tex(512, (g, S) => { const n = 8, m = 10, h = S / n, w = S / m; g.fillStyle = '#3a221a'; g.fillRect(0, 0, S, S); for (let r = 0; r < n; r++) for (let c = 0; c < m; c++) { const l = rand(24, 38), x = c * w, gr = g.createLinearGradient(x, 0, x + w, 0), H = rand(8, 18), a = rand(24, 42); gr.addColorStop(0, `hsl(${H} ${a}% ${l * .55}%)`); gr.addColorStop(.35, `hsl(${H} ${a}% ${l * 1.25}%)`); gr.addColorStop(.75, `hsl(${H} ${a}% ${l * .85}%)`); gr.addColorStop(1, `hsl(${H} ${a}% ${l * .4}%)`); g.fillStyle = gr; g.beginPath(); g.moveTo(x + 1, r * h); g.lineTo(x + w - 1, r * h); g.lineTo(x + w - 1, r * h + h * .82); g.quadraticCurveTo(x + w / 2, r * h + h * 1.04, x + 1, r * h + h * .82); g.fill(); g.fillStyle = 'rgba(0,0,0,.35)'; g.fillRect(x, r * h, w, h * .12); } speck(g, S, 420, ['#5c6a3c', '#8b9270', '#2a1a14'], 1, 9, .4); }), 2.2);
  M.stucco = std(tex(1024, (g, S) => { g.fillStyle = '#a9a08c'; g.fillRect(0, 0, S, S); speck(g, S, 420, ['#968c76', '#bcb39e', '#847c6a'], 8, 60, .2); for (let i = 0; i < 7; i++) { const x = rand(S), y = rand(S), r = rand(30, 95); g.save(); g.beginPath(); const ph = rand(6), p2 = rand(6); for (let j = 0; j < 70; j++) { const a = j / 70 * 6.283, d = r * (.85 + .2 * Math.sin(a * 2 + ph) + .13 * Math.sin(a * 5 + p2) + rand(-.03, .03)); g.lineTo(x + Math.cos(a) * d, y + Math.sin(a) * d * .8); } g.closePath(); g.strokeStyle = '#c6bda8'; g.lineWidth = 4; g.stroke(); g.clip(); g.fillStyle = '#77695a'; g.fillRect(x - r * 2, y - r * 2, r * 4, r * 4); for (let q = -8; q < 9; q++) for (let c = -5; c < 6; c++) { g.fillStyle = `hsl(${rand(8, 18)} ${rand(24, 38)}% ${rand(28, 40)}%)`; g.fillRect(x + c * 46 + (q & 1 ? 23 : 0), y + q * 17, 43, 14); } g.restore(); } cracks(g, S, 12, 'rgba(60,50,38,.7)', 2.4); for (let i = 0; i < 9; i++) { const x = rand(S), gr = g.createLinearGradient(0, 0, 0, S); gr.addColorStop(0, 'rgba(60,52,40,.3)'); gr.addColorStop(1, 'rgba(60,52,40,0)'); g.fillStyle = gr; g.fillRect(x, 0, rand(10, 60), S); } for (let i = 0; i < 9; i++) { const x = rand(S), y = rand(S), r = rand(2, 5); g.fillStyle = '#bdb5a2'; g.beginPath(); g.arc(x, y, r * 1.8, 0, 7); g.fill(); g.fillStyle = '#4d4438'; g.beginPath(); g.arc(x, y, r, 0, 7); g.fill(); } speck(g, S, 5000, ['#8d8570', '#d8cfb8', '#6f6653'], .6, 2, .5); }), 3.2);
  M.boards = std(tex(512, (g, S) => { const n = 7, w = S / n; for (let i = 0; i < n; i++) { const l = rand(24, 36); g.fillStyle = `hsl(30 ${rand(10, 22)}% ${l}%)`; g.fillRect(i * w, 0, w, S); for (let k = 0; k < 34; k++) { g.strokeStyle = `rgba(${Math.random() < .6 ? '20,14,8' : '190,175,150'},${rand(.08, .3)})`; g.lineWidth = rand(.6, 2.4); const x = i * w + rand(w); g.beginPath(); g.moveTo(x, 0); g.bezierCurveTo(x + rand(-5, 5), S * .3, x + rand(-5, 5), S * .6, x, S); g.stroke(); } g.fillStyle = '#0d0a07'; g.fillRect(i * w, 0, 4, S); for (const y of [40, S - 60]) { g.fillStyle = '#2a1a10'; g.beginPath(); g.arc(i * w + w / 2, y, 3, 0, 7); g.fill(); g.fillStyle = 'rgba(60,30,14,.35)'; g.fillRect(i * w + w / 2 - 2, y, 4, 40); } } }), 1.5);
  // The pictures stand out of the wall a little, and have finer grain when you are close
  for (const [k, h, s] of [['brick', -.006, 7], ['plaster', .003, 5], ['concrete', .005, 7], ['floor', .0015, 5], ['asphalt', .008, 14], ['clay', .004, 9], ['panel', .004, 5], ['dirt', .012, 9], ['wood', .003, 4], ['tiles', .02, 5], ['stucco', .007, 7], ['boards', .008, 5], ['ceil', .001, 4], ['corr', .012, 4]]) { const dt = { value: grain() }; M[k].onBeforeCompile = q => { q.uniforms.dtl = dt; q.fragmentShader = 'uniform sampler2D dtl; float rH=0.;\n' + q.fragmentShader.replace('varying vec3 vViewPosition;', BUMP).replace('#include <map_fragment>', `#include <map_fragment>\n { vec4 d=texture2D(dtl,vMapUv*${s.toFixed(1)}), e=texture2D(dtl,vMapUv*.37+.2); rH=(dot(diffuseColor.rgb,vec3(.33))${h < 0 ? '*-1.' : ''}+d.r*.25)*${Math.abs(h).toFixed(4)}; diffuseColor.rgb*=.8+.22*d.r+.24*e.a; }`).replace('#include <normal_fragment_maps>', '#include <normal_fragment_maps>\n normal=bumped(normal,rH,faceDirection);'); }; M[k].customProgramCacheKey = () => 'wall' + k; }
  M.paint = surfaced(new THREE.MeshStandardMaterial({ vertexColors: true })); M.paint.userData.size = 1;
  M.glow = new THREE.MeshBasicMaterial({ color: '#eafff2' });
  M.glass = new THREE.MeshStandardMaterial({ color: '#a9c4c0', transparent: true, opacity: .26, roughness: .08, metalness: .1, depthWrite: false });
  return M;
}

function worldBox(x, y, z, w, h, d, size, ry = 0) {
  const g = new THREE.BoxGeometry(w, h, d), p = g.attributes.position, n = g.attributes.normal, u = g.attributes.uv; const local = !!ry;
  for (let i = 0; i < p.count; i++) { const X = p.getX(i) + (local ? 0 : x), Yy = p.getY(i) + (local ? h / 2 : y + h / 2), Z = p.getZ(i) + (local ? 0 : z), nx = Math.abs(n.getX(i)), ny = Math.abs(n.getY(i)); u.setXY(i, (nx > .5 ? Z : X) / size, (ny > .5 ? Z : Yy) / size); }
  if (ry) g.rotateY(ry); g.translate(x, y + h / 2, z); return g;
}

export { tex, speck, cracks };
export class GameMap {
  constructor(game) {
    this.game = game; this.phys = game.phys; this.scene = new THREE.Group(); game.scene.add(this.scene); this.M = game.mats ||= materials(); this.C = .4; this.nx0 = -32; this.nz0 = -22; this.nw = 160; this.nh = 135; this.lamps = []; this.phys.rec = this.cols = []; this.bins = {}; this.solids = []; this.doors = []; this.glasses = []; this.props = []; this.kit = new Kit();
    this.build(); this.dress = new GameMap.Dress(this); this.flush(); this.nav(); this.findCover(); this.phys.rec = null; this.on = true;
  }
  y() { return 0; } // height of the ground
  // Only one map is there at a time. The other keeps its models but nothing can touch them
  activate(on) {
    if (this.on === on) return; this.on = on; this.scene.visible = on; for (const c of this.cols) if (!c.parent()?.isDynamic()) c.setEnabled(on);
    for (const o of [...this.props, ...this.doors]) { this.phys.enable(o.body, on); const s = o.body.syncEntry; if (on) this.phys.synced.add(s); else this.phys.synced.delete(s); }
  }
  // Places to get behind: spots along the edges of everything solid, and which way the shelter lies
  findCover() {
    this.covers = []; for (const s of this.solids) {
      const y = this.y(s.x, s.z), h = s.y1 - y; if (h < .7 || s.y0 - y > .5 || Math.max(s.hx, s.hz) < .17) continue; const c = Math.cos(s.ry), n = Math.sin(s.ry);
      for (const [a, b, L] of [[0, 1, s.hx], [0, -1, s.hx], [1, 0, s.hz], [-1, 0, s.hz]]) { const k = L < .7 ? [0] : L < 1.7 ? [-L * .55, L * .55] : [-L + .35, 0, L - .35]; for (const u of k) {
        const lx = a * (s.hx + .52) + (a ? 0 : u), lz = b * (s.hz + .52) + (b ? 0 : u), x = s.x + lx * c + lz * n, z = s.z - lx * n + lz * c; if (!this.free(x, z)) continue;
        this.covers.push({ x, z, nx: -(a * c + b * n), nz: -(-a * n + b * c), low: h < 1.5, end: L < .7 || Math.abs(u) > .3 });
      } }
    }
  }
  // y is the bottom of the box
  box(mat, x, y, z, w, h, d, o = {}) {
    if (mat) { let g = worldBox(x, y, z, w, h, d, this.M[mat].userData.size, o.ry); if (this.M[mat].vertexColors) paint(g, o.color || '#fff'); (this.bins[mat] ||= []).push(g); }
    if (!o.ghost) { this.phys.staticBox(x, y + h / 2, z, w / 2, h / 2, d / 2, { surf: o.surf || (mat === 'wood' || mat === 'boards' ? 'wood' : mat === 'brick' || mat === 'plaster' || mat === 'stucco' ? 'brick' : mat === 'metal' || mat === 'corr' ? 'metal' : mat === 'dirt' ? 'dirt' : 'concrete') }, o.ry || 0); if (!o.nonav) this.solids.push({ x, z, y0: y, y1: y + h, hx: w / 2, hz: d / 2, ry: o.ry || 0 }); }
  }
  flush() {
    for (const k in this.bins) { const m = new THREE.Mesh(merge(this.bins[k]), this.M[k]); m.castShadow = k !== 'dirt' && k !== 'asphalt' && k !== 'clay'; m.receiveShadow = true; this.scene.add(m); }
    const m = new THREE.Mesh(this.kit.geo(), this.M.paint); m.castShadow = m.receiveShadow = true; this.scene.add(m);
  }
  solid(x, y, z, w, h, d, surf = 'metal', ry = 0) { this.box(null, x, y, z, w, h, d, { surf, ry }); }

  wall(axis, c, a, b, ops = [], outer = 0) {
    const T = .22, H = this.H || B.h, ext = outer ? T / 2 : 0, seg = (u0, u1, y0, y1) => {
      if (u1 - u0 < .01 || y1 - y0 < .01) return; const mid = (u0 + u1) / 2, len = u1 - u0, x = axis === 'x' ? mid : c, z = axis === 'x' ? c : mid, w = axis === 'x' ? len : T, d = axis === 'x' ? T : len;
      if (outer) { const o = outer * T / 4; for (const [m, s] of [[this.skin || 'brick', o], [this.inner || 'plaster', -o]]) this.box(m, axis === 'x' ? x : x + s, y0, axis === 'x' ? z + s : z, axis === 'x' ? w : T / 2, y1 - y0, axis === 'x' ? T / 2 : d, { ghost: true }); this.box(null, x, y0, z, w, y1 - y0, d, { surf: 'brick' }); } else this.box('plaster', x, y0, z, w, y1 - y0, d);
    };
    let u = a - ext;
    for (const o of ops.sort((p, q) => p.at - q.at)) {
      const y0 = o.y0 || 0, y1 = o.y1 || 2.12, l = o.at - o.w / 2, r = o.at + o.w / 2; seg(u, l, 0, H); seg(l, r, 0, y0); seg(l, r, y1, H); u = r;
      const X = axis === 'x' ? o.at : c, Z = axis === 'x' ? c : o.at;
      if (o.k === 'door') this.door(axis, X, Z, o.w, o.flip); else if (o.k === 'double') { this.door(axis, axis === 'x' ? X - o.w / 4 : X, axis === 'x' ? Z : Z - o.w / 4, o.w / 2, false, '#3d5a63'); this.door(axis, axis === 'x' ? X + o.w / 4 : X, axis === 'x' ? Z : Z + o.w / 4, o.w / 2, true, '#3d5a63'); } else if (o.k === 'window') this.window(axis, X, (y0 + y1) / 2, Z, o.w, y1 - y0);
      if (o.k) { const f = '#59605b', t = T + .05, put = (du, y, lu, h) => this.kit.box(axis === 'x' ? lu : t, h, axis === 'x' ? t : lu, f, axis === 'x' ? X + du : X, y, axis === 'x' ? Z : Z + du); put(-o.w / 2 + .02, (y0 + y1) / 2, .05, y1 - y0); put(o.w / 2 - .02, (y0 + y1) / 2, .05, y1 - y0); put(0, y1 - .02, o.w, .05); if (y0) put(0, y0 + .02, o.w + .1, .05); }
    }
    seg(u, b + ext, 0, H);
  }
  door(axis, x, z, w, flip, color) {
    const { phys } = this, W = w - .09, H = 2.05, s = flip ? -1 : 1, ry = axis === 'x' ? 0 : Math.PI / 2, col = color || ['#6b4a2e', '#7a7f78', '#5a6f66', '#74532f'][this.doors.length % 4], q = Q().setFromAxisAngle(V(0, 1, 0), ry);
    const h = V(-s * (W / 2), 0, 0).applyQuaternion(q).add({ x, y: H / 2 + .03, z });
    const post = phys.world.createRigidBody(RAPIER.RigidBodyDesc.fixed().setTranslation(h.x, h.y, h.z).setRotation(q)), body = phys.world.createRigidBody(RAPIER.RigidBodyDesc.dynamic().setTranslation(x, h.y, z).setRotation(q).setAngularDamping(2.6).setCcdEnabled(true));
    const meta = { kind: 'door', surf: 'wood', body };
    phys.tag(phys.world.createCollider(RAPIER.ColliderDesc.cuboid(W / 2, H / 2, .022).setMass(13).setFriction(.3).setCollisionGroups(grp(PROP, 0xffff & ~STATIC)), body), meta);
    const j = phys.world.createImpulseJoint(RAPIER.JointData.revolute({ x: 0, y: 0, z: 0 }, { x: -s * W / 2, y: 0, z: 0 }, { x: 0, y: 1, z: 0 }), post, body, true); j.setLimits(-1.75, 1.75);
    const k = new Kit(); k.box(W, H, .04, col, 0, 0, 0); for (const y of [-.48, .5]) for (const sd of [-1, 1]) k.box(W * .7, .72, .008, new THREE.Color(col).multiplyScalar(.82), 0, y, sd * .021); for (const sd of [-1, 1]) { k.box(.12, .02, .02, '#a49b86', s * (W / 2 - .1), -.02, sd * .055); k.box(.02, .02, .05, '#a49b86', s * (W / 2 - .05), -.02, sd * .035); k.box(.04, .16, .006, '#7f7867', s * (W / 2 - .05), -.02, sd * .024); } k.box(W, .16, .046, '#4b4b46', 0, -H / 2 + .1, 0);
    const m = new THREE.Mesh(k.geo(), this.M.paint); m.castShadow = m.receiveShadow = true; this.scene.add(m); phys.sync(body, m); this.doors.push({ body, p: V(x, h.y, z), q });
  }
  window(axis, x, y, z, w, h) {
    const n = axis === 'x' ? V(0, 0, 1) : V(1, 0, 0), m = new THREE.Mesh(new THREE.BoxGeometry(axis === 'x' ? w : .012, h, axis === 'x' ? .012 : w), this.M.glass); m.position.set(x, y, z); this.scene.add(m);
    const g = { broken: false, id: this.glasses.length }, col = this.phys.staticBox(x, y, z, axis === 'x' ? w / 2 : .02, h / 2, axis === 'x' ? .02 : w / 2, { kind: 'glass', surf: 'glass', host: m, crack: (p, d, J, ghost) => this.star(g, m, n, col, p, d, J, ghost), break: (p, d) => { if (g.broken) return; g.broken = true; this.game.fx.holes.drop(m); this.game.net?.glass(g.id, p, d); m.visible = false; col.setEnabled(false); const s = Math.sign(d.dot(n)) || 1; this.game.fx.glass(V(x, y, z), n.clone().multiplyScalar(s), w, h); this.game.audio.at('glass', p, 1); } });
    g.reset = () => { g.broken = false; g.hits = 0; m.visible = true; col.setEnabled(true); }; g.smash = (p, d) => col && this.phys.meta.get(col.handle).break(p || V(x, y, z), d || n); this.glasses.push(g);
    this.kit.box(axis === 'x' ? .04 : .05, h, axis === 'x' ? .05 : .04, '#59605b', x, y, z); this.solids.push({ x, z, y0: y - h / 2, y1: y + h / 2, hx: axis === 'x' ? w / 2 : .1, hz: axis === 'x' ? .1 : w / 2, ry: 0 });
  }
  // The first round through a pane usually leaves a hole with cracks running from it. The next one, or a big one, brings it down
  star(g, m, n, col, p, d, J, ghost) {
    if (g.broken) return; if (!ghost) { g.hits = (g.hits || 0) + (J > 2600 ? 1 : J > 400 ? .5 : .3); if (g.hits >= 1) return this.phys.meta.get(col.handle).break(p, d); }
    const H = this.game.fx.holes, w = clamp(.13 + Math.cbrt(J) * .012, .15, .42), at = V().copy(p); at.addScaledVector(n, m.position.clone().sub(at).dot(n)); for (const s of [-1, 1]) H.put(at.clone().addScaledVector(n, s * .007), n.clone().multiplyScalar(s), 14, w, '#eef6f4', 0, { host: m }); this.game.fx.bits(p, d, 'glass', 5, 2); this.game.audio.at('crack', p, .7);
  }
  prop(type, x, y, z, ry = 0) {
    const { k, cs, mass, surf, small } = propShape(type);
    const q = Q().setFromAxisAngle(V(0, 1, 0), ry), body = this.phys.world.createRigidBody(RAPIER.RigidBodyDesc.dynamic().setTranslation(x, y += .03, z).setRotation(q).setAngularDamping(.5).setLinearDamping(.05).setSleeping(true));
    for (const c of cs) this.phys.tag(this.phys.world.createCollider(c.setMass(mass / cs.length).setFriction(.6).setRestitution(.12).setCollisionGroups(grp(small ? SMALL : PROP, small ? 0xffff & ~HULL : 0xffff)), body), { kind: 'prop', surf, body });
    const m = new THREE.Mesh(k.geo(), this.M.paint); m.castShadow = m.receiveShadow = true; this.scene.add(m); this.phys.sync(body, m); this.props.push({ body, p: V(x, y, z), q });
  }
  reset() {
    for (const o of [...this.props, ...this.doors]) { o.body.setBodyType(RAPIER.RigidBodyType.Dynamic, true); o.body.setTranslation(o.p, true); o.body.setRotation(o.q, true); o.body.setLinvel({ x: 0, y: 0, z: 0 }, true); o.body.setAngvel({ x: 0, y: 0, z: 0 }, true); this.phys.snap(o.body); }
    for (const g of this.glasses) g.reset(); for (const v of this.vehicles || []) v.renew();
  }

  build() {
    const k = this.kit, W = (at, w = 1.6) => ({ at, w, y0: .95, y1: 2.35, k: 'window' }), D = (at, flip) => ({ at, w: 1.12, k: 'door', flip });
    // Ground
    this.box('dirt', 0, -1, 4, 90, 1, 76, { ghost: true }); this.phys.staticBox(0, -.47, 4, 45, .5, 38, { surf: 'dirt' }); // walkable surface at 3 cm, level with the paving
    this.box('asphalt', -4, -.973, 17, 56, 1, 26, { ghost: true }); this.box('asphalt', -22, -.976, -6, 13, 1, 24, { ghost: true });
    this.box('floor', 0, -.97, -.0, 30, 1, 8, { ghost: true }); this.box('floor', 9, -.97, -10, 12, 1, 12, { ghost: true }); this.box('concrete', -6, -.97, -10, 18, 1, 12, { ghost: true });
    // Building shell
    this.wall('x', 4, -15, 15, [W(-12), W(-8), { at: 0, w: 2.1, k: 'double' }, W(8), W(12)], 1);
    this.wall('x', -16, -15, 15, [W(-12, 2.4), W(-5, 2.4), W(6), W(12)], -1);
    this.wall('z', 15, -16, 4, [W(-13), W(-7), D(-2.75), W(1.4)], 1);
    this.wall('z', -15, -16, 4, [{ at: -10, w: 3.2, y1: 2.8, k: 'open' }, W(1.4)], -1);
    this.wall('x', -4, -15, 15, [D(-10), { at: -1.5, w: 1.9, k: 'double' }, D(5.8), D(12, true)]);
    this.wall('x', -1.5, -15, -5, [D(-8, true)]); this.wall('x', -1.5, 5, 15, [D(8)]);
    this.wall('z', -5, -1.5, 4, [D(2.6, true)]); this.wall('z', 5, -1.5, 4, [{ at: 1.3, w: 2.2, y0: 1.05, y1: 2.2, k: 'window' }]);
    this.wall('z', 3, -16, -4, [D(-13)]); this.wall('z', 9, -16, -4, [D(-9, true)]);
    // Roof with two skylights over the workshop
    const roof = (x0, x1, z0, z1) => { const x = (x0 + x1) / 2, z = (z0 + z1) / 2; this.box('ceil', x, B.h, z, x1 - x0, .06, z1 - z0, { ghost: true }); this.box('concrete', x, B.h + .06, z, x1 - x0, .2, z1 - z0, { nonav: true }); };
    roof(-15.3, -11, -16.3, 4.3); roof(-11, -9, -16.3, -14); roof(-11, -9, -7, 4.3); roof(-9, -3, -16.3, 4.3); roof(-3, -1, -16.3, -14); roof(-3, -1, -7, 4.3); roof(-1, 15.3, -16.3, 4.3);
    for (const x of [-10, -2]) { for (let z = -14; z <= -7; z += 1.17) k.box(2, .06, .05, '#4a504c', x, 3.6, z); k.box(.06, .16, 7, '#4a504c', x - 1, 3.72, -10.5).box(.06, .16, 7, '#4a504c', x + 1, 3.72, -10.5).box(.05, .06, 7, '#4a504c', x, 3.6, -10.5); this.solids.push(); this.phys.staticBox(x, 3.62, -10.5, 1, .03, 3.5, { surf: 'metal' }); }
    k.box(31, .25, .12, '#7d776b', 0, 3.75, 4.25).box(31, .25, .12, '#7d776b', 0, 3.75, -16.25); // parapet
    for (const [x, z] of [[-10, -7.5], [-3.5, -7.5]]) this.box('concrete', x, 0, z, .42, B.h, .42);
    // Works sign over the entrance
    this.sign('WORKS No. 4', 0, 2.95, 4.18, 4.4, .55); k.box(2.8, .1, 1.4, '#7d776b', 0, 2.5, 4.75); this.phys.staticBox(0, 2.5, 4.75, 1.4, .05, .7, {});

    // Workshop machines
    const lathe = (x, z, ry) => { const c = Math.cos(ry), s = Math.sin(ry), P = (w, h, d, col, ox, y, oz) => k.box(w, h, d, col, x + ox * c + oz * s, y, z - ox * s + oz * c, 0, ry); P(2.1, .5, .62, '#49695e', 0, .3, 0); P(2.2, .1, .7, '#39534a', 0, .06, 0); P(2, .16, .4, '#8f9492', 0, .68, 0); P(.6, .5, .5, '#52776a', -.7, .95, 0); P(.34, .3, .36, '#52776a', .75, .88, 0); P(.3, .18, .5, '#a8a392', .1, .82, 0); P(.12, .2, .2, '#c0beb4', -.34, .95, 0); P(.12, .12, .02, '#a52a1e', -.75, 1.02, .26); this.solid(x, 0, z, 2.2, 1.1, .7, 'metal', ry); };
    lathe(-12.4, -13.6, 0); lathe(-7, -13.4, 0); lathe(-6.6, -9.6, Math.PI / 2);
    k.box(.7, 1.7, .6, '#5a6a7c', -.2, .85, -14.9).box(.5, .3, .5, '#8f9492', -.2, 1.1, -14.4).ycyl(.05, .5, '#b9bab4', -.2, 1.45, -14.45); this.solid(-.2, 0, -14.8, .8, 2, .9);
    k.box(3.4, .06, .8, '#7c5a36', -12.9, .86, -5).box(3.3, .8, .06, '#3f4a4d', -12.9, .44, -4.7).box(.08, .84, .7, '#3f4a4d', -14.4, .42, -5).box(.08, .84, .7, '#3f4a4d', -11.4, .42, -5).box(.24, .16, .3, '#2f5d74', -12.2, .97, -5).box(.5, .1, .2, '#8a3b22', -13.5, .94, -5.05); this.solid(-12.9, 0, -5, 3.4, .89, .8, 'wood');
    const shelf = (x, z, ry, n = 4) => { const c = Math.cos(ry), s = Math.sin(ry); for (let i = 0; i < n; i++) k.box(1.8, .03, .45, '#6d7471', x, .15 + i * .55, z, 0, ry); for (const a of [-.88, .88]) for (const b of [-.2, .2]) k.box(.04, 1.95, .04, '#4d5351', x + a * c + b * s, .97, z - a * s + b * c); for (let i = 0; i < 9; i++) { const a = rand(-.75, .75), l = (Math.random() * (n - 1)) | 0, h = rand(.12, .36), w = rand(.14, .34); k.box(w, h, .3, ['#8a7650', '#53636c', '#9c5b38', '#a7a18c', '#3f5148'][i % 5], x + a * c, .17 + l * .55 + h / 2, z - a * s, 0, ry); } this.solid(x, 0, z, 1.8, 1.95, .46, 'metal', ry); };
    shelf(2.6, -7.4, Math.PI / 2); shelf(2.6, -9.6, Math.PI / 2); shelf(-14.6, -14.2, Math.PI / 2);
    // Overhead crane rail and pipes
    k.box(17.8, .26, .16, '#b8862c', -6, 3.1, -12).box(.5, .3, .4, '#8a3b22', -5, 2.9, -12).ycyl(.012, .7, '#333', -5, 2.45, -12).box(.1, .14, .06, '#c9a12f', -5, 2.05, -12);
    for (const [r, y, c] of [[.06, 3.12, '#8d4f33'], [.045, 2.96, '#6f7d86']]) k.add(new THREE.CylinderGeometry(r, r, 29.6, 10), c, 0, y, -3.78, 0, 0, Math.PI / 2);
    // Offices
    const desk = (x, z, ry = 0) => { k.box(1.5, .05, .75, '#7f6238', x, .74, z, 0, ry); const c = Math.cos(ry), s = Math.sin(ry); for (const a of [-.55, .55]) k.box(.36, .7, .65, '#6a5030', x + a * c, .36, z - a * s, 0, ry); this.solid(x, 0, z, 1.5, .77, .75, 'wood', ry); };
    desk(6, -14.6); this.prop('monitor', 5.7, .97, -14.65, Math.PI); this.prop('chair', 6, .48, -13.7, Math.PI); desk(12.6, -13.6, Math.PI / 2); this.prop('monitor', 12.7, .97, -13.4, -Math.PI / 2); this.prop('chair', 11.7, .48, -13.6, -Math.PI / 2 + .3); desk(4.6, -8, Math.PI / 2);
    shelf(8.4, -11.6 - 2.6, Math.PI / 2); shelf(14.5, -10, Math.PI / 2);
    k.box(.9, 1.5, .5, '#66706c', 4, .75, -15.5); this.solid(4, 0, -15.5, .9, 1.5, .5); k.box(.7, .9, .7, '#3b4b45', 14.3, .45, -15.2).box(.02, .5, .5, '#53665e', 13.94, .5, -15.2).add(new THREE.CylinderGeometry(.07, .07, .04, 14), '#b9b39d', 13.92, .5, -15.2, 0, 0, Math.PI / 2); this.solid(14.3, 0, -15.2, .7, .9, .7);
    // Filing cabinets and wood panelling in the offices
    for (const [x, z, n] of [[3.45, -5.2, 3], [9.45, -15.4, 2], [9.45, -5.6, 2]]) for (let i = 0; i < n; i++) { const Z = z - i * .52 * (z < -10 ? -1 : 1); k.box(.6, 1.3, .5, '#5d7a68', x, .65, Z); for (let j = 0; j < 4; j++) k.box(.012, .27, .43, '#6b8a77', x + .305, .2 + j * .31, Z).box(.03, .02, .14, '#20261f', x + .32, .16 + j * .31, Z).box(.012, .06, .1, '#d8d4b8', x + .313, .26 + j * .31, Z); this.solid(x, 0, Z, .62, 1.3, .52); }
    for (const [x, z, w, d] of [[6, -4.125, 5.6, .03], [12, -4.125, 5.6, .03], [6, -15.875, 5.6, .03], [12, -15.875, 5.6, .03], [3.125, -8.6, .03, 7.4], [14.875, -10, .03, 11.6], [8.875, -12.8, .03, 6]]) { const door = z === -4.125 ? (x === 6 ? 5.8 : 12) : null; if (door) { for (const [a, b] of [[x - w / 2, door - .62], [door + .62, x + w / 2]]) this.box('panel', (a + b) / 2, 0, z, b - a, 1.05, d, { ghost: true }); } else this.box('panel', x, 0, z, w, .93, d, { ghost: true }); }
    // Corridor bench, radiators, notice boards
    k.box(1.8, .06, .36, '#7c5a36', 1.5, .45, -1.05 - 2.55 + .2); for (const x of [.8, 2.2]) k.box(.05, .44, .3, '#444a48', x, .22, -3.4); this.solid(1.5, 0, -3.4, 1.8, .48, .36, 'wood');
    for (const [x, z, ry] of [[-12, 3.75, 0], [-8, 3.75, 0], [8, 3.75, 0], [12, 3.75, 0], [6, -15.75, 0], [12, -15.75, 0], [14.75, -7, 1.571], [14.75, 1.4, 1.571]]) for (let i = 0; i < 9; i++) k.box(.09, .55, .1, '#c9c7ba', x + (ry ? 0 : (i - 4) * .11), .48, z + (ry ? (i - 4) * .11 : 0), 0, ry);
    k.box(1.4, .9, .03, '#6b4a2e', -3.2, 1.65, -1.6 - 2.27); for (let i = 0; i < 7; i++) k.box(.2, .27, .01, ['#e4dfcf', '#d9c98c', '#c9d6cf'][i % 3], -3.7 + (i % 4) * .32, 1.85 - (i > 3 ? .36 : 0), -3.845, 0, 0, rand(-.08, .08));
    // Locker room
    for (let i = 0; i < 7; i++) { k.box(.48, 1.8, .5, i % 3 ? '#4f6d7c' : '#5d7b89', -14 + i * .5, .92, -1.12).box(.02, .1, .02, '#c5c1b2', -13.85 + i * .5, 1, -.86); for (let j = 0; j < 3; j++) k.box(.24, .012, .01, '#2c3d46', -14 + i * .5, 1.5 + j * .05, -.865); } this.solid(-12.5, 0, -1.12, 3.5, 1.82, .5); k.box(2.6, .06, .4, '#7c5a36', -11, .45, 1.6).box(.06, .44, .34, '#444a48', -12, .22, 1.6).box(.06, .44, .34, '#444a48', -10, .22, 1.6); this.solid(-11, 0, 1.6, 2.6, .48, .4, 'wood');
    // Lobby counter, break room table
    k.box(.7, 1.02, 2.4, '#5f4527', 5.7, .51, 1.3).box(.8, .05, 2.5, '#94764a', 5.7, 1.04, 1.3); this.solid(5.7, 0, 1.3, .8, 1.07, 2.5, 'wood');
    this.prop('table', 11.2, .37, 1.4, .1); for (const [x, z, r] of [[10.6, .7, .1], [11.8, .75, -.2], [11.1, 2.2, 3.2]]) this.prop('chair', x, .48, z, r); for (let i = 0; i < 4; i++) this.prop('bottle', 10.9 + i * .22, .9, 1.35 + rand(-.3, .3));
    this.prop('table', -6.5, .37, .2, 1.5); this.prop('chair', -3.6, .48, 3, .8); this.prop('chair', -3.6, .48, 1.9, -1.6);

    // Fluorescent tubes
    for (const [x, z, on] of [[-9, -2.75, 1], [0, -2.75, 0], [9, -2.75, 1], [0, 1.4, 1], [-12.5, -10, 1], [-6, -9.5, 1], [6, -11, 1], [12, -10, 1], [-10, 1.4, 1], [10, 1.4, 1]]) {
      k.box(1.3, .06, .16, '#dcdacd', x, 3.33, z); const t = new THREE.Mesh(new THREE.BoxGeometry(1.2, .03, .08), on ? this.M.glow : this.M.metal); t.position.set(x, 3.285, z); this.scene.add(t);
      if (on) { const l = new THREE.PointLight('#dff2e2', 15, 11, 1.7); l.position.set(x, 3, z); this.scene.add(l); this.lamps.push({ l, t, base: 15, flick: x === -6 || x === 9 && z < 0 }); }
    }

    // ---- Yard ----
    for (const [x, z, w, d] of [[0, 32, 64.5, .3], [0, -22, 64.5, .3], [-32, 5, .3, 54], [32, 5, .3, 54]]) { this.box('concrete', x, 0, z, w, 2.7, d); k.box(w + .1, .1, d + .1, '#77736a', x, 2.75, z); this.phys.staticBox(x, 6, z, w / 2, 4, d / 2, { surf: 'air' }); }
    const cont = (x, z, ry, c) => { this.box('corr', x, .1, z, 6, 2.45, 2.4, { ry, color: c }); const a = Math.cos(ry), b = Math.sin(ry); for (const e of [-2.98, 2.98]) for (const f of [-1.18, 1.18]) k.box(.1, 2.6, .1, new THREE.Color(c).multiplyScalar(.6), x + e * a + f * b, 1.3, z - e * b + f * a, 0, ry); };
    cont(-9.5, 12.5, .08, '#a4492c'); cont(-25.5, 3, Math.PI / 2, '#3f6a86'); cont(-24, -13, .1, '#6f7f4a'); cont(3, 24.5, 0, '#c08a2e');
    this.box('concrete', 1.5, 0, 11, 2.6, .85, .45, { ry: .3 }); this.box('concrete', -2.5, 0, 16.5, 2.6, .85, .45, { ry: -.2 }); this.box('concrete', -15.5, 0, 9.5, 2.6, .85, .45, { ry: 1.2 }); this.box('concrete', 9, 0, 8.6, 2.6, .85, .45, { ry: 1.45 });
    for (const [x, z] of [[-5.4, 9.5], [-5.4, 10.2], [-13.6, 14.5], [-4.7, 20], [7.6, 13], [-21, -4], [-12.9, -8.2], [1.6, -5.2], [-28, 12]]) this.prop('crate', x, .32, z, rand(.6)); this.prop('crate', -5.4, .96, 9.85, .2); this.prop('crate', 1.6, .96, -5.2, .4);
    for (const [x, z] of [[-13, 6.4], [-12.3, 6.1], [-12.7, 5.6], [6.9, 5.4], [-20, -10], [-14.2, -7.4], [6.5, 23.2]]) this.prop('barrel', x, .45, z);
    for (const [x, z] of [[-17.5, 12], [-16.9, 12.3], [4.5, 6.6]]) this.prop('tyre', x, .12, z); this.prop('tyre', -17.4, .34, 12.1);
    for (const [x, z] of [[-14.5, 20], [-14.5, 23], [-17, 14.2]]) this.prop('cone', x, .23, z);
    this.van(-23, 20.5, .12); this.court(20, 17);
    for (let i = 0; i < 11; i++) this.tree([-30, -29, 29.5, 30, 10, -12, 30, -30, -4, 21, 28][i], [28, -18, -19, -4, -20, -19.6, 2, 14, -20, -19, -12][i]);
    for (let i = 0; i < 9; i++) this.block(-58 + i * 15 + rand(-3, 3), (i % 2 ? -62 : -52), rand(11, 15), rand(15, 29)); for (let i = 0; i < 6; i++) this.block(-60 + i * 24, 72, 14, rand(14, 26)); this.block(66, -8, 12, 24, 1.571); this.block(66, 22, 14, 18, 1.571); this.block(-68, 2, 15, 26, 1.571);
    k.ycyl(1.5, 24, '#8d5744', 40, 12, -34, 1.05, 18); for (const y of [20, 22.4]) k.ycyl(1.2, .9, '#ddd8ca', 40, y, -34, 1.15, 18);
    new Vehicle(this, 'saloon', -2, 21.2, 1.45); new Vehicle(this, 'jeep', -20.5, 26.5, -1.3); this.car(11.2, 24.6, .12, '#4d6b52'); this.car(-28.6, 9, .05, '#7b2a22');
    // Railings round the court
    for (const [x0, z0, x1, z1] of [[27.6, 6.4, 27.6, 27.6], [12.6, 28, 27.6, 28]]) { const L = Math.hypot(x1 - x0, z1 - z0), n = Math.round(L / .22), a = x0 === x1; for (let i = 0; i <= n; i++) k.box(.025, 2.2, .025, '#1d2422', x0 + (x1 - x0) * i / n, 1.1, z0 + (z1 - z0) * i / n); for (const y of [.25, 1.1, 2.1]) k.box(a ? .04 : L, .05, a ? L : .04, '#1d2422', (x0 + x1) / 2, y, (z0 + z1) / 2); this.solid((x0 + x1) / 2, 0, (z0 + z1) / 2, a ? .08 : L, 2.2, a ? L : .08); const S = L / n, c = a ? x0 : z0, u0 = a ? z0 : x0, m = this.phys.last;
      // For people and balls a fence is a wall. A bullet only meets it where there is a bar or a rail
      m.mm = 1.5; m.slim = .024; m.bars = (p, d) => { const t = (c - (a ? p.x : p.z)) / ((a ? d.x : d.z) || 1e-6), u = (a ? p.z + d.z * t : p.x + d.x * t), y = p.y + d.y * t, b = u0 + Math.round((u - u0) / S) * S, r = [.25, 1.1, 2.1].find(r => Math.abs(y - r) < .029), at = Math.abs(u - b) < .0165 ? [b, y] : r ? [u, r] : null; return at && (s => V(a ? c + s : at[0], at[1], a ? at[0] : c + s))((a ? p.x > c : p.z > c) ? .0128 : -.0128); }; }
    // Lamp posts
    for (const [x, z] of [[-14, 27], [9, 27.5], [-28, -2]]) { k.ycyl(.07, 6, '#6c6f6c', x, 3, z, .05).box(.9, .07, .07, '#6c6f6c', x + .4, 6, z).box(.4, .09, .2, '#d9d4b8', x + .8, 5.95, z); this.solid(x, 0, z, .16, 6, .16); }
  }

  sign(text, x, y, z, w, h, ry = 0) { const c = document.createElement('canvas'); c.width = 1024; c.height = Math.round(1024 * h / w); const g = c.getContext('2d'); g.fillStyle = '#2b4d57'; g.fillRect(0, 0, c.width, c.height); g.fillStyle = '#e4ded0'; g.font = `700 ${c.height * .66}px "PT Sans Narrow","Arial Narrow",sans-serif`; g.textAlign = 'center'; g.textBaseline = 'middle'; g.fillText(text, c.width / 2, c.height * .54); g.globalAlpha = .25; speck(g, c.width, 60, ['#6b4a30', '#20343b'], 3, 16, .5); const t = new THREE.CanvasTexture(c); t.colorSpace = THREE.SRGBColorSpace; const m = new THREE.Mesh(new THREE.PlaneGeometry(w, h), new THREE.MeshStandardMaterial({ map: t, roughness: .7 })); m.position.set(x, y, z); m.rotation.y = ry; this.scene.add(m); }
  van(x, z, ry) {
    const k = new Kit(), g = new Kit(), c = '#33424d', st = '#d5d6d2', dk = '#15181b', A = [[-1.5, .43], [1.5, .43]], arch = []; for (const [w, r] of [...A].reverse()) for (let i = 0; i <= 12; i++) { const a = i / 12 * Math.PI; arch.push([w + Math.cos(a) * r, .36 + Math.sin(a) * r]); }
    for (const s of [-1, 1]) { k.of(PAINTED).side([[-2.45, .62], [-2.42, 1.0], [-1.95, 1.28], [-1.35, 1.36], [2.42, 1.36], [2.46, .5], ...arch.map(p => p)], .06, c, s * .94).side([[1.0, 1.42], [1.0, 2.28], [2.36, 2.24], [2.42, 1.42]], .05, c, s * .925, 0, 0, 0, 0, s * .06).box(.05, .16, 4.4, st, s * .96, 1.36, .2).box(.05, .85, .09, c, s * .92, 1.84, .02, 0, 0, s * .1).box(.05, .85, .09, c, s * .92, 1.84, -.86, -.0, 0, s * .1).box(.05, .98, .07, c, s * .86, 1.8, -1.38, .5, 0, s * .1).of(PLAIN); for (const w of [-1.02, -.02, .98]) k.box(.006, 1.0, .008, dk, s * .972, .9, w); k.of(METAL).box(.02, .03, .13, '#8d9094', s * .985, 1.12, -.14).box(.02, .03, .13, '#8d9094', s * .985, 1.12, .14).of(GLOSS).box(.1, .22, .03, dk, s * 1.1, 1.6, -1.16).box(.05, .3, .13, '#7a1410', s * .93, 1.02, 2.44); g.of(GLOSS).box(.012, .72, .84, dk, s * .905, 1.84, -.42, 0, 0, s * .1).box(.012, .72, .9, dk, s * .905, 1.84, .5, 0, 0, s * .1); lamp(k, s * .68, .86, -2.46, .1); for (const [w] of A) k.of(POLY).add(new THREE.CylinderGeometry(.42, .42, .3, 18, 1, true, -Math.PI / 2, Math.PI), dk, s * .77, .36, w, 0, 0, Math.PI / 2); }
    k.of(PAINTED).side([[-2.44, .62], [-2.42, .98], [-1.95, 1.27], [-1.4, 1.36], [-1.4, .62]], 1.84, c).add(loft([[2.24, .86, 1.72, 0, .62, st], [2.3, .84, 1.7, 0, .62, st], [2.36, .7, 1.55, 0, .62, st]], 28, .8), null).box(1.84, .84, .06, c, 0, .98, 2.44).box(1.78, .9, .05, c, 0, 1.85, 2.4, .04); g.box(1.62, .02, .92, dk, 0, 1.82, -1.42, 1.06).box(.66, .5, .02, dk, -.42, 1.9, 2.43, .04).box(.66, .5, .02, dk, .42, 1.9, 2.43, .04); k.of(PLAIN).box(.012, 1.6, .02, dk, 0, 1.5, 2.475).box(1.7, .1, 4.4, '#1b1d20', 0, .42, 0).of(METAL).box(1.96, .2, .16, '#33363a', 0, .52, -2.5).box(1.96, .18, .14, '#33363a', 0, .5, 2.52); for (let i = 0; i < 6; i++) k.box(1.1, .02, .03, dk, 0, .78 + i * .035, -2.455); for (const s of [-1, 1]) k.box(.5, .012, .012, dk, s * .36, 1.44, -1.7, 0, s * .15); k.of(PAINTED).box(1.36, .06, .3, dk, 0, 2.4, -.5).of(GLOSS).box(.6, .13, .24, '#2b4fa8', -.35, 2.49, -.5).box(.6, .13, .24, '#a8261d', .35, 2.49, -.5).of(); const all = new Kit(); all.g = [k.geo(), g.of().geo()]; for (const [w] of A) for (const s of [-1, 1]) all.g.push(wheel(.36, .22, '#8b8f90').translate(s * .84, .36, w));
    const m = new THREE.Mesh(all.geo(), this.M.paint); m.position.set(x, 0, z); m.rotation.y = ry; m.castShadow = m.receiveShadow = true; this.scene.add(m); this.solid(x, .3, z, 1.95, 2.05, 4.9, 'metal', ry);
    const ring = new THREE.Mesh(new THREE.RingGeometry(3.3, 3.5, 48), new THREE.MeshBasicMaterial({ color: '#e6e2d2', transparent: true, opacity: .6, depthWrite: false })); ring.rotation.x = -Math.PI / 2; ring.position.copy(EXTRACT).setY(.045); this.scene.add(ring); this.ring = ring;
  }
  // A parked saloon; dead ones sit on their rims with the glass gone
  car(x, z, ry, c, dead) {
    const [b, gl] = saloon(c), y = this.y(x, z), k = new Kit(), G = new THREE.Group(); k.g.push(b); for (const w of [-1.28, 1.3]) for (const s of [-1, 1]) k.g.push(wheel(dead ? .24 : .31, .19, dead ? '#4d463c' : '#8d9094').translate(s * .7, dead ? .22 : .31, w)); const m = new THREE.Mesh(k.geo(), this.M.paint); m.castShadow = m.receiveShadow = true; G.add(m); if (!dead) G.add(new THREE.Mesh(gl, this.M.glass)); G.position.set(x, y - (dead ? .07 : 0), z); G.rotation.set(0, ry, dead ? .03 : 0, 'YXZ'); this.scene.add(G);
    this.solid(x, y + .1, z, 1.66, .84, 4.1, 'metal', ry); const cz = .22; this.solid(x + Math.sin(ry) * cz, y + .94, z + Math.cos(ry) * cz, 1.25, .47, 1.6, 'metal', ry);
  }
  court(cx, cz) {
    const line = (x, z, w, d) => this.kit.box(w, .012, d, '#d8d4c4', x, .034, z), L = 20, Wd = 13; this.box('clay', cx, -.9685, cz, Wd + 2, 1, L + 2, { ghost: true });
    line(cx, cz - L / 2, Wd, .09); line(cx, cz + L / 2, Wd, .09); line(cx - Wd / 2, cz, .09, L); line(cx + Wd / 2, cz, .09, L); line(cx, cz, Wd, .09); for (let i = 0; i < 32; i++) { const a = i / 32 * 6.283; this.kit.box(  .36, .012, .08, '#d8d4c4', cx + Math.cos(a) * 1.8, .034, cz + Math.sin(a) * 1.8, 0, -a + Math.PI / 2); }
    this.goals = [];
    for (const s of [-1, 1]) {
      const z = cz + s * (L / 2 - .2), gw = 3; for (const e of [-1, 1]) { this.kit.ycyl(.045, 2, '#dedacb', cx + e * gw / 2, 1, z); this.phys.tag(this.phys.world.createCollider(RAPIER.ColliderDesc.cylinder(1, .045).setTranslation(cx + e * gw / 2, 1, z).setRestitution(.6).setCollisionGroups(grp(STATIC, 0xffff))), { kind: 'static', surf: 'metal' }); this.solids.push({ x: cx + e * gw / 2, z, y0: 0, y1: 2, hx: .06, hz: .06, ry: 0 }); }
      this.kit.add(new THREE.CylinderGeometry(.045, .045, gw + .09, 10), '#dedacb', cx, 2, z, 0, 0, Math.PI / 2); this.phys.staticBox(cx, 2, z, gw / 2, .045, .045, { surf: 'metal' });
      const nz = z + s * .9; for (let i = 0; i <= 15; i++) this.kit.box(.008, 1.9, .008, '#bfbbae', cx - gw / 2 + i * .2, .95, nz); for (let i = 0; i <= 9; i++) this.kit.box(gw, .008, .008, '#bfbbae', cx, i * .21, nz); for (const e of [-1, 1]) for (let i = 0; i <= 9; i++) this.kit.box(.008, .008, .9, '#bfbbae', cx + e * gw / 2, i * .21, z + s * .45);
      const net = this.phys.staticBox(cx, 1, nz, gw / 2, 1, .04, { surf: 'net' }); net.setRestitution(0); for (const e of [-1, 1]) this.phys.staticBox(cx + e * gw / 2, 1, z + s * .45, .02, 1, .45, { surf: 'net' }).setRestitution(0); this.solids.push({ x: cx, z: z + s * .45, y0: 0, y1: 2, hx: gw / 2, hz: .5, ry: 0 });
      this.goals.push({ x: cx, z, s, w: gw });
    }
    // Hoop on the west side of the court
    const hx = cx - Wd / 2 - .6, hy = 2.9, k = this.kit; k.ycyl(.08, 3.6, '#5b625f', hx, 1.8, cz).box(.9, .08, .08, '#5b625f', hx + .4, 3.3, cz).box(.05, 1.05, 1.7, '#e5e1d4', hx + .85, 3.35, cz).box(.012, .45, .6, '#a5281e', hx + .88, 3.2, cz).box(.014, .39, .54, '#e5e1d4', hx + .882, 3.2, cz); this.solid(hx, 0, cz, .16, 3.6, .16); this.phys.staticBox(hx + .85, 3.35, cz, .025, .525, .85, { surf: 'wood' }).setRestitution(.6);
    const rx = hx + .87 + .3, R = .235; k.add(new THREE.TorusGeometry(R, .012, 8, 28), '#c8491d', rx, hy, cz, Math.PI / 2); for (let i = 0; i < 14; i++) { const a = i / 14 * 6.283, x = rx + Math.cos(a) * R, z = cz + Math.sin(a) * R; this.phys.tag(this.phys.world.createCollider(RAPIER.ColliderDesc.ball(.02).setTranslation(x, hy, z).setRestitution(.4).setCollisionGroups(grp(STATIC, 0xffff))), { kind: 'static', surf: 'metal' }); k.add(new THREE.CylinderGeometry(.004, .004, .38, 4), '#d9d5c8', x - Math.cos(a) * .04, hy - .19, z - Math.sin(a) * .04, Math.sin(a) * .2, 0, -Math.cos(a) * .2); }
    this.hoop = { x: rx, y: hy, z: cz, r: R }; this.sign('NO BALL GAMES', hx - .02, 1.7, cz - 1.4, 1.5, .34, Math.PI / 2); k.ycyl(.035, 1.9, '#5b625f', hx - .06, .95, cz - 1.4);
  }
  tree(x, z) { const k = this.kit, h = rand(6, 9), seg = 9; k.ycyl(.13, h, '#cfcbbf', x, h / 2, z, .05, 7); for (let i = 0; i < 8; i++) k.box(.15, .05, .27, '#2f2c28', x, rand(.4, h * .8), z, 0, rand(3), rand(-.1, .1)); for (let i = 0; i < 22; i++) { const y = rand(h * .3, h * .97), a = rand(6.283), l = (h - y) * .5 + .5; const g = new THREE.CylinderGeometry(.006, .026, l, 4); g.translate(0, l / 2, 0); k.add(g, '#55493f', x, y, z, .9 * Math.cos(a), 0, .9 * Math.sin(a)); for (let j = 0; j < seg; j++) { const t = rand(.4, 1) * l, r = rand(.1, .24); k.box(r, .004, r * 1.3, ['#b8641c', '#9c4714', '#d08a2a', '#7c3410'][(Math.random() * 4) | 0], x - Math.sin(.9 * Math.sin(a)) * t + rand(-.3, .3), y + t * .62 + rand(-.1, .1), z + Math.sin(.9 * Math.cos(a)) * t + rand(-.3, .3), rand(3), rand(3), rand(3)); } } this.solid(x, 0, z, .24, h, .24, 'wood'); }
  block(x, z, w, h, ry = 0) { const t = this._bt ||= (() => { const m = new THREE.MeshLambertMaterial({ map: tex(256, (g, S) => { g.fillStyle = '#a7a498'; g.fillRect(0, 0, S, S); g.strokeStyle = '#827f75'; g.lineWidth = 2; g.strokeRect(0, 0, S, S); g.fillStyle = Math.random() < .5 ? '#3a464c' : '#46525a'; g.fillRect(S * .18, S * .22, S * .3, S * .42); g.fillRect(S * .58, S * .22, S * .24, S * .42); g.fillStyle = '#d8d4c5'; g.fillRect(S * .32, S * .22, S * .02, S * .42); g.fillStyle = '#8d8a80'; g.fillRect(S * .54, S * .62, S * .34, S * .16); }) }); return m; })(); const g = new THREE.BoxGeometry(w, h, 9), u = g.attributes.uv; for (let i = 0; i < u.count; i++) u.setXY(i, u.getX(i) * Math.round(w / 3), u.getY(i) * Math.round(h / 2.8)); const m = new THREE.Mesh(g, t); m.position.set(x, h / 2, z); m.rotation.y = ry; this.scene.add(m); }

  // ---- navigation: a 0.4 m grid with A* and string pulling ----
  nav() {
    const C = this.C, x0 = this.nx0, z0 = this.nz0, w = this.nw, h = this.nh, g = this.grid = new Uint8Array(w * h), pad = .3;
    for (const s of this.solids) { const y = this.y(s.x, s.z); if (s.y1 - y < .35 || s.y0 - y > 1.7) continue; const c = Math.cos(s.ry), n = Math.sin(s.ry), R = Math.hypot(s.hx, s.hz) + pad; for (let j = Math.max(0, ((s.z - R - z0) / C) | 0); j <= Math.min(h - 1, (s.z + R - z0) / C); j++) for (let i = Math.max(0, ((s.x - R - x0) / C) | 0); i <= Math.min(w - 1, (s.x + R - x0) / C); i++) { const dx = x0 + (i + .5) * C - s.x, dz = z0 + (j + .5) * C - s.z, u = Math.abs(dx * c - dz * n), v = Math.abs(dx * n + dz * c); if (u < s.hx + pad && v < s.hz + pad) g[j * w + i] = 1; } }
  }
  cell(x, z) { return [clamp(((x - this.nx0) / this.C) | 0, 0, this.nw - 1), clamp(((z - this.nz0) / this.C) | 0, 0, this.nh - 1)]; }
  free(x, z) { const [i, j] = this.cell(x, z); return !this.grid[j * this.nw + i]; }
  nearestFree(x, z) { let [i, j] = this.cell(x, z); for (let r = 0; r < 14; r++) for (let a = -r; a <= r; a++) for (let b = -r; b <= r; b++) { if (Math.max(Math.abs(a), Math.abs(b)) !== r) continue; const p = i + a, q = j + b; if (p >= 0 && q >= 0 && p < this.nw && q < this.nh && !this.grid[q * this.nw + p]) return [p, q]; } return [i, j]; }
  clear(ax, az, bx, bz) { const n = Math.ceil(Math.hypot(bx - ax, bz - az) / (this.C * .5)); for (let i = 1; i < n; i++) if (!this.free(ax + (bx - ax) * i / n, az + (bz - az) * i / n)) return false; return true; }
  path(ax, az, bx, bz) {
    const w = this.nw, h = this.nh, g = this.grid, [si, sj] = this.nearestFree(ax, az), [ei, ej] = this.nearestFree(bx, bz), S = sj * w + si, E = ej * w + ei, cost = (this._cost ||= new Float32Array(w * h)).fill(1e9), from = (this._from ||= new Int32Array(w * h)).fill(-1), heap = [[0, S]], greed = w > 200 ? 1.25 : 1; cost[S] = 0;
    const H = n => Math.hypot(n % w - ei, ((n / w) | 0) - ej) * greed; let guard = 0;
    const push = e => { heap.push(e); let i = heap.length - 1; while (i) { const p = (i - 1) >> 1; if (heap[p][0] <= heap[i][0]) break; [heap[p], heap[i]] = [heap[i], heap[p]]; i = p; } }, pop = () => { const t = heap[0], e = heap.pop(); if (heap.length) { heap[0] = e; let i = 0; for (;;) { let l = i * 2 + 1; if (l >= heap.length) break; if (l + 1 < heap.length && heap[l + 1][0] < heap[l][0]) l++; if (heap[i][0] <= heap[l][0]) break; [heap[i], heap[l]] = [heap[l], heap[i]]; i = l; } } return t; };
    while (heap.length && guard++ < 60000) { const [, n] = pop(); if (n === E) break; const x = n % w, y = (n / w) | 0; for (let a = -1; a < 2; a++) for (let b = -1; b < 2; b++) { if (!a && !b) continue; const p = x + a, q = y + b; if (p < 0 || q < 0 || p >= w || q >= h) continue; const m = q * w + p; if (g[m] || (a && b && (g[y * w + p] || g[q * w + x]))) continue; const c = cost[n] + (a && b ? 1.414 : 1); if (c < cost[m] - 1e-4) { cost[m] = c; from[m] = n; push([c + H(m), m]); } } }
    if (from[E] < 0 && E !== S) return null; const raw = []; for (let n = E; n >= 0; n = from[n]) { raw.push([this.nx0 + (n % w + .5) * this.C, this.nz0 + (((n / w) | 0) + .5) * this.C]); if (n === S) break; } raw.reverse();
    const out = [raw[0]]; let i = 0; while (i < raw.length - 1) { let j = Math.min(raw.length - 1, i + 48); while (j > i + 1 && !this.clear(...raw[i], ...raw[j])) j--; out.push(raw[j]); i = j; } return out;
  }
  frame(dt, t) { this.dress.frame(dt); for (const l of this.lamps) if (l.flick && !l.dead) { const on = Math.sin(t * 13 + l.base) + Math.sin(t * 7.3) > -1.25 || Math.random() < .3; l.l.intensity = on ? l.base : .6; l.t.visible = on; } }
}
