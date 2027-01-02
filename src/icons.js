// Little pictures for the menus, photographed from the real models the first time they are needed.
import * as THREE from 'three';
import { Kit } from './mesh.js';
import { GUNS, magGeo, itemMat, medLook, junkMat, ballGeo, BALLS } from './items.js';
import { propShape } from './props.js';
import { buildSegments, bodyMat, outfit, pressHair, camoTag, dice } from './charmesh.js';
import { REST, girth, shape, fatten } from './character.js';
import { ATT, SLOTS, fit, dress, bare } from './attach.js';
import { vestKit, helmKit, visor, HELMS } from './armor.js';
import { Face } from './face.js';
import { hatKit } from './uniforms.js';
import { still } from './feed.js';
import { engrave } from './gundetail.js';

const cache = {}; let rig;
function figure(o, lying, face) {
  const g = new THREE.Group(), s = buildSegments(o), { k, fat } = shape(o.cm, o.build), wide = 1 + fat * .06, coat = (geo, camo, c) => { camoTag(geo, camo, c); return new THREE.Mesh(geo, bodyMat()); };
  for (const [n, c] of REST) {
    const m = new THREE.Mesh(fatten(s[n], n, fat), bodyMat()), w = girth(n, fat); m.position.set(c[0] * k * wide, (c[1] - .9) * k, c[2] * k); m.scale.set(k * 1.05 * w, k, k * 1.05 * w); g.add(m);
    if (n === 'chest' && o.vest) m.add(coat(fatten(vestKit(o, o.vest).geo(), 'chest', fat), 0, '#000')); if (n === 'head' && !o.hood) { const f = new Face(o); f.update(9, { pain: 0, fear: 0, effort: 0, daze: 0, pale: 0, alive: true, awake: true, ...face }); m.add(f.mesh); if (o.helm) { pressHair(s[n], true, 1); m.add(coat(helmKit(o, o.helm).geo(), o.camo === 1 ? 0 : o.camo, o.pot || '#4c4f3a')); if (HELMS[o.helm].face) m.add(visor()); } else if (o.hat) { pressHair(s[n], true, 1); o.rnd = dice(o.seed + 5); m.add(coat(hatKit(o).geo(), o.camo, o.top)); } }
  } if (lying) g.rotation.z = 1.4; return g;
}
const DOLL = { dummy: [4, 7, 188, 40], enemy: [1, 21, 186, 40], friend: [0, 8, 188, 40], civilian: [3, 5, 178, 45], corpse: [3, 31, 180, 50], heavy: [1, 21, 200, 78, 3, 3], big: [4, 7, 206, 100], small: [4, 7, 162, 0] };
const dress1 = ([team, seed, cm, build, vest, helm, uni, job]) => { const o = outfit(team, seed, false, uni, job); Object.assign(o, { cm, build }); if (vest) o.vest = vest; if (helm) o.helm = helm; return o; };
function model(kind, type, opt) {
  if (kind === 'body') { const f = opt.fig, o = Object.assign(outfit(f.team, f.seed, f.war, f.uni), f); return figure(o); }
  if (kind === 'npc') return figure(dress1(DOLL[type]), type === 'corpse', type === 'corpse' ? { alive: false, pale: .8 } : {}); let k = new Kit(), mat = itemMat();
  if (kind === 'armor') { (type[0] === 'v' ? vestKit : helmKit)({ kit: '#3b4a38', pot: '#4c4f3a' }, +type[4]).g.forEach(g => k.g.push(g)); const m = new THREE.Mesh(k.geo(), mat); if (type === 'helm3') m.add(visor()); return m; }
  if (kind === 'att') { const [s, v] = type.split(':'), on = v === '4' && s === 'muzzle' ? 'shotgun' : 'rifle', a = bare(on); a[SLOTS.indexOf(s)] = +v; const d = fit(on, a); if (s === 'mag') return new THREE.Mesh(magGeo(d), mat); dress(k, d); return new THREE.Mesh(k.geo(), mat); }
  if (kind === 'gun') { const d = fit(type, opt?.att); d.build(k); engrave(k, type, d); dress(k, d); const b = new Kit(); d.boltMesh(b); k.add(b.geo(), null, d.bolt.x, d.bolt.y, d.bolt.z); if (d.cover) { const c = new Kit(); d.cover.build(c); k.add(c.geo(), null, d.cover.at.x, d.cover.at.y, d.cover.at.z); } if (d.belt) still(k, d); if (d.mag && !d.belt?.loose) { k.add(magGeo(d), null, d.magAt.x, d.magAt.y, d.magAt.z); } }
  else if (kind === 'junk') { k = propShape(type).k; mat = junkMat(); } else if (kind === 'med') { medLook(k, type); mat = junkMat(); } else if (kind === 'ball') return new THREE.Mesh(ballGeo(type, BALLS[type].r), junkMat());
  else k.ball(.032, '#3f4630', 0, 0, 0, [1, 1.3, 1]).ycyl(.012, .03, '#4b4d50', 0, .052, 0).box(.008, .06, .012, '#4b4d50', .02, .035, 0, 0, 0, .25);
  return new THREE.Mesh(k.geo(), mat);
}
export const icon = (game, kind, type) => (cache[kind + type] ||= shoot(game, kind, type));
export function shoot(game, kind, type, opt = {}) {
  const r = game.renderer, W = opt.w || 160, H = opt.h || 112;
  if (!rig) { const s = new THREE.Scene(), a = new THREE.DirectionalLight('#fff4e0', 3.2), b = new THREE.DirectionalLight('#bcd4ff', 1.2); a.position.set(-1, 2, 2); b.position.set(2, .5, -1); s.add(a, b, new THREE.HemisphereLight('#ffffff', '#8a8478', 1.6)); s.environment = game.scene.environment; s.environmentIntensity = .6; rig = { s, cam: new THREE.OrthographicCamera(-1, 1, 1, -1, -20, 20), rts: {}, cv: document.createElement('canvas') }; }
  const { s, cam, cv } = rig, rt = rig.rts[W + 'x' + H] ||= new THREE.WebGLRenderTarget(W * 2, H * 2, { colorSpace: THREE.SRGBColorSpace }), m = model(kind, type, opt), upright = kind === 'gun' && GUNS[type].melee; cv.width = W; cv.height = H; const hold = new THREE.Group(); hold.add(m); if (upright) m.rotation.z = -1.15; s.add(hold);
  const dir = kind === 'gun' && !upright ? new THREE.Vector3(1, .12, .16) : kind === 'npc' || kind === 'body' ? new THREE.Vector3(.35, .12, -1) : kind === 'armor' ? new THREE.Vector3(.55, .35, -1) : kind === 'att' ? new THREE.Vector3(1, .35, -.45) : upright ? new THREE.Vector3(.1, .1, 1) : new THREE.Vector3(.7, .6, kind === 'junk' ? -1 : 1); cam.position.copy(dir.multiplyScalar(4)); cam.lookAt(0, 0, 0); cam.updateMatrixWorld(true); hold.updateMatrixWorld(true);
  const box = new THREE.Box3().setFromObject(hold, true), c = new THREE.Vector3(), lo = [9, 9], hi = [-9, -9], inv = cam.matrixWorldInverse.copy(cam.matrixWorld).invert(); for (let i = 0; i < 8; i++) { c.set(i & 1 ? box.max.x : box.min.x, i & 2 ? box.max.y : box.min.y, i & 4 ? box.max.z : box.min.z).applyMatrix4(inv); lo[0] = Math.min(lo[0], c.x); hi[0] = Math.max(hi[0], c.x); lo[1] = Math.min(lo[1], c.y); hi[1] = Math.max(hi[1], c.y); }
  const cx = (lo[0] + hi[0]) / 2, cy = (lo[1] + hi[1]) / 2, h = Math.max((hi[1] - lo[1]) / 2, (hi[0] - lo[0]) / 2 * H / W) * 1.08; cam.left = cx - h * W / H; cam.right = cx + h * W / H; cam.top = cy + h; cam.bottom = cy - h; cam.updateProjectionMatrix();
  const old = [r.getRenderTarget(), r.toneMapping, r.shadowMap.enabled]; r.toneMapping = THREE.NoToneMapping; r.setRenderTarget(rt); r.setClearColor(0, 0); r.clear(); r.render(s, cam); const px = new Uint8Array(W * H * 16); r.readRenderTargetPixels(rt, 0, 0, W * 2, H * 2, px); r.setRenderTarget(old[0]); r.toneMapping = old[1]; s.remove(hold); hold.traverse(o => o.geometry?.dispose());
  const g = cv.getContext('2d'), im = g.createImageData(W, H); for (let y = 0; y < H; y++) for (let x = 0; x < W; x++) { let R = 0, G = 0, B = 0, A = 0; for (let j = 0; j < 2; j++) for (let i = 0; i < 2; i++) { const o = (((H - 1 - y) * 2 + j) * W * 2 + x * 2 + i) * 4, a = px[o + 3]; R += px[o] * a; G += px[o + 1] * a; B += px[o + 2] * a; A += a; } const o = (y * W + x) * 4; if (A) { im.data[o] = R / A; im.data[o + 1] = G / A; im.data[o + 2] = B / A; im.data[o + 3] = A / 4; } }
  g.putImageData(im, 0, 0); return cv.toDataURL();
}
