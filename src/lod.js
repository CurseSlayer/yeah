// Far things need fewer triangles. A mesh keeps all its corners, so wounds, blood and bending go on working, but from a distance it is
// drawn from a shorter list of them: corners that fall in one small cube, on the same side of the same material, become one. The
// cubes are about as big as a dot on the screen at the distance where each list takes over, so the change cannot be seen.
import * as THREE from 'three';

const STEP = [[15, .02], [40, .055], [100, .14]], _c = new THREE.Vector3(); // from how many metres, and the size of the cubes
let frame = -1, spent = 0; export const lod = { on: true, ms: 5, k: 1 }; // ms: how long one frame may spend making lists
export function thin(g, cell) {
  const P = g.attributes.position.array, S = g.attributes.surf.array, N = g.attributes.normal?.array, I = g.full.array, n = P.length / 3, rep = new Uint32Array(n), seen = new Map(), out = [];
  for (let i = 0; i < n; i++) { const j = i * 3, side = N ? (N[j] > .35 ? 1 : N[j] < -.35 ? 2 : 0) * 9 + (N[j + 1] > .35 ? 1 : N[j + 1] < -.35 ? 2 : 0) * 3 + (N[j + 2] > .35 ? 1 : N[j + 2] < -.35 ? 2 : 0) : 0, k = (((Math.round(P[j] / cell) + 8192) * 16384 + Math.round(P[j + 1] / cell) + 8192) * 16384 + Math.round(P[j + 2] / cell) + 8192) * 432 + S[i] * 27 + side, r = seen.get(k); if (r === undefined) { seen.set(k, i); rep[i] = i; } else rep[i] = r; }
  for (let i = 0; i < I.length; i += 3) { const a = rep[I[i]], b = rep[I[i + 1]], c = rep[I[i + 2]]; if (a !== b && b !== c && a !== c) out.push(a, b, c); }
  return new THREE.BufferAttribute(n > 65535 ? new Uint32Array(out) : new Uint16Array(out), 1);
}
function choose(mesh, g, cam, f) {
  const x = g.index; if (!x || !g.attributes.surf || mesh.isInstancedMesh) return; if (!g.full || x !== g.full && !g.lists.includes(x)) { if (x.count < 900) return; g.full = x; g.lists = []; } // a new shape, or one whose skin has been cut
  const s = mesh.boundingSphere || (g.boundingSphere || g.computeBoundingSphere(), g.boundingSphere), k = cam.isPerspectiveCamera ? Math.tan(cam.fov * Math.PI / 360) / .75 : 1, d = Math.max(0, _c.copy(s.center).applyMatrix4(mesh.matrixWorld).distanceTo(cam.position) - s.radius) * k * f * lod.k; let l = -1; while (l < 2 && d > STEP[l + 1][0]) l++;
  if (l < 0 || !lod.on) { g.index = g.full; return; }
  if (!g.lists[l]) { if (spent > lod.ms) { g.index = g.full; return; } const t = performance.now(); g.lists[l] = thin(g, STEP[l][1]); spent += performance.now() - t; } g.index = g.lists[l];
}
THREE.Mesh.prototype.onBeforeRender = function (r, scene, cam, g) { if (r.info.render.frame !== frame) { frame = r.info.render.frame; spent = 0; } choose(this, g, cam, 1); };
THREE.Mesh.prototype.onBeforeShadow = function (r, o, cam, sun, g) { choose(this, g, cam, 2.6); }; // a shadow is blurred anyway
