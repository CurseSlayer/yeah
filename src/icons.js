// Little pictures for the menus, photographed from the real models the first time they are needed.
import * as THREE from 'three';
import { Kit } from './mesh.js';
import { GUNS, itemMat, medLook, junkMat, ballGeo, BALLS } from './items.js';
import { propShape } from './props.js';
import { buildSegments, bodyMat, outfit } from './charmesh.js';
import { REST } from './character.js';

const W = 160, H = 112, cache = {}; let rig;
function figure(team, lying) { const g = new THREE.Group(), s = buildSegments(outfit(team)); for (const [n, c] of REST) { const m = new THREE.Mesh(s[n], bodyMat()); m.position.set(c[0], c[1] - .9, c[2]); g.add(m); } if (lying) g.rotation.z = 1.4; return g; }
function model(kind, type) {
  if (kind === 'npc') return figure({ dummy: 4, enemy: 1, friend: 0, civilian: 3, corpse: 1 }[type], type === 'corpse'); let k = new Kit(), mat = itemMat();
  if (kind === 'gun') { const d = GUNS[type]; d.build(k); const b = new Kit(); d.boltMesh(b); k.add(b.geo(), null, d.bolt.x, d.bolt.y, d.bolt.z); if (d.mag) { const m = new Kit(); d.mag(m); k.add(m.geo(), null, d.magAt.x, d.magAt.y, d.magAt.z); } }
  else if (kind === 'junk') { k = propShape(type).k; mat = junkMat(); } else if (kind === 'med') { medLook(k, type); mat = junkMat(); } else if (kind === 'ball') return new THREE.Mesh(ballGeo(type, BALLS[type].r), junkMat());
  else k.ball(.032, '#3f4630', 0, 0, 0, [1, 1.3, 1]).ycyl(.012, .03, '#4b4d50', 0, .052, 0).box(.008, .06, .012, '#4b4d50', .02, .035, 0, 0, 0, .25);
  return new THREE.Mesh(k.geo(), mat);
}
export function icon(game, kind, type) {
  const key = kind + type; if (cache[key]) return cache[key]; const r = game.renderer;
  if (!rig) { const s = new THREE.Scene(), a = new THREE.DirectionalLight('#fff4e0', 3.2), b = new THREE.DirectionalLight('#bcd4ff', 1.2); a.position.set(-1, 2, 2); b.position.set(2, .5, -1); s.add(a, b, new THREE.HemisphereLight('#ffffff', '#8a8478', 1.6)); s.environment = game.scene.environment; s.environmentIntensity = .6; rig = { s, cam: new THREE.OrthographicCamera(-1, 1, 1, -1, -20, 20), rt: new THREE.WebGLRenderTarget(W * 2, H * 2, { colorSpace: THREE.SRGBColorSpace }), cv: document.createElement('canvas') }; rig.cv.width = W; rig.cv.height = H; }
  const { s, cam, rt, cv } = rig, m = model(kind, type), upright = kind === 'gun' && GUNS[type].melee; const hold = new THREE.Group(); hold.add(m); if (upright) m.rotation.z = -1.15; s.add(hold);
  const dir = kind === 'gun' && !upright ? new THREE.Vector3(1, .12, .16) : kind === 'npc' ? new THREE.Vector3(.35, .12, -1) : upright ? new THREE.Vector3(.1, .1, 1) : new THREE.Vector3(.7, .6, kind === 'junk' ? -1 : 1); cam.position.copy(dir.multiplyScalar(4)); cam.lookAt(0, 0, 0); cam.updateMatrixWorld(true); hold.updateMatrixWorld(true);
  const box = new THREE.Box3().setFromObject(hold, true), c = new THREE.Vector3(), lo = [9, 9], hi = [-9, -9], inv = cam.matrixWorldInverse.copy(cam.matrixWorld).invert(); for (let i = 0; i < 8; i++) { c.set(i & 1 ? box.max.x : box.min.x, i & 2 ? box.max.y : box.min.y, i & 4 ? box.max.z : box.min.z).applyMatrix4(inv); lo[0] = Math.min(lo[0], c.x); hi[0] = Math.max(hi[0], c.x); lo[1] = Math.min(lo[1], c.y); hi[1] = Math.max(hi[1], c.y); }
  const cx = (lo[0] + hi[0]) / 2, cy = (lo[1] + hi[1]) / 2, h = Math.max((hi[1] - lo[1]) / 2, (hi[0] - lo[0]) / 2 * H / W) * 1.08; cam.left = cx - h * W / H; cam.right = cx + h * W / H; cam.top = cy + h; cam.bottom = cy - h; cam.updateProjectionMatrix();
  const old = [r.getRenderTarget(), r.toneMapping, r.shadowMap.enabled]; r.toneMapping = THREE.NoToneMapping; r.setRenderTarget(rt); r.setClearColor(0, 0); r.clear(); r.render(s, cam); const px = new Uint8Array(W * H * 16); r.readRenderTargetPixels(rt, 0, 0, W * 2, H * 2, px); r.setRenderTarget(old[0]); r.toneMapping = old[1]; s.remove(hold); hold.traverse(o => o.geometry?.dispose());
  const g = cv.getContext('2d'), im = g.createImageData(W, H); for (let y = 0; y < H; y++) for (let x = 0; x < W; x++) { let R = 0, G = 0, B = 0, A = 0; for (let j = 0; j < 2; j++) for (let i = 0; i < 2; i++) { const o = (((H - 1 - y) * 2 + j) * W * 2 + x * 2 + i) * 4, a = px[o + 3]; R += px[o] * a; G += px[o + 1] * a; B += px[o + 2] * a; A += a; } const o = (y * W + x) * 4; if (A) { im.data[o] = R / A; im.data[o + 1] = G / A; im.data[o + 2] = B / A; im.data[o + 3] = A / 4; } }
  g.putImageData(im, 0, 0); return (cache[key] = cv.toDataURL());
}
