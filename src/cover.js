// Where the rain can reach. A square of ground round the camera is measured from above, half a metre at a time, and kept as a small picture of
// heights: rain below a roof is not drawn, drops land on whatever is highest, and water runs off every edge that is over a drop.
import * as THREE from 'three';
import { V, rand, STATIC, HULL } from './physics.js';

const N = 56, CELL = .5, DOWN = { x: 0, y: -1, z: 0 }, _o = V(), _p = V(), _m = new THREE.Matrix4(), _q = new THREE.Quaternion(), _s = V();
export class Cover {
  constructor(game) {
    this.game = game; this.h = new Float32Array(N * N).fill(-99); this.ix = new Int32Array(N * N).fill(1e9); this.iz = new Int32Array(N * N).fill(1e9); this.scan = 0;
    this.tex = new THREE.DataTexture(this.h, N, N, THREE.RedFormat, THREE.FloatType); this.tex.wrapS = this.tex.wrapT = THREE.RepeatWrapping; this.tex.minFilter = this.tex.magFilter = THREE.NearestFilter; this.tex.needsUpdate = true; this.size = N * CELL;
    // rings where drops land
    const g = new THREE.RingGeometry(.55, 1, 14); g.rotateX(-Math.PI / 2); this.M = 90; this.hit = new THREE.InstancedMesh(g, new THREE.MeshBasicMaterial({ color: '#c6d2d8', transparent: true, opacity: .2, depthWrite: false }), this.M); this.hit.frustumCulled = false; this.hit.renderOrder = 3; this.hit.visible = false; this.L = Array.from({ length: this.M }, () => ({ t: 9, p: V(), d: 1 })); game.scene.add(this.hit); this.edges = []; this.drip = 0;
  }
  clear() { this.ix.fill(1e9); this.h.fill(-99); this.edges.length = 0; }
  key(x, z) { const a = Math.floor(x / CELL), b = Math.floor(z / CELL); return [((a % N) + N) % N + (((b % N) + N) % N) * N, a, b]; }
  // The highest thing over this spot, or under it if there is nothing over it
  top(x, z) { const [k, a, b] = this.key(x, z); return this.ix[k] === a && this.iz[k] === b ? this.h[k] : -99; }
  measure(cam, most) {
    const G = this.game, a0 = Math.floor(cam.x / CELL) - N / 2, b0 = Math.floor(cam.z / CELL) - N / 2; let left = most, any = false;
    for (let n = 0; n < N * N && left; n++) { const i = this.scan = (this.scan + 1) % (N * N), b = b0 + ((((i / N | 0) - b0) % N) + N) % N, a = a0 + (((i % N - a0) % N) + N) % N; if (this.ix[i] === a && this.iz[i] === b) continue; left--; any = true; this.ix[i] = a; this.iz[i] = b; _o.set((a + .5) * CELL, cam.y + 45, (b + .5) * CELL); const h = G.phys.cast(_o, DOWN, 90, STATIC); this.h[i] = h ? _o.y - h.t : -99; }
    if (any) this.tex.needsUpdate = true;
  }
  frame(dt, cam, on) {
    this.hit.visible = on; if (!on) return; if (this.far?.distanceTo(cam) > 9 || !this.far) this.edges.length = 0; (this.far ||= V()).copy(cam); this.measure(cam, this.ix[0] === 1e9 || Math.abs(this.ix[0] * CELL - cam.x) > 40 ? N * N : 160); if (!dt) return;
    const G = this.game; let c = 0; for (const o of this.L) {
      if ((o.t += dt / o.d) > 1) { const a = rand(6.283), r = 1 + Math.sqrt(Math.random()) * 9, x = cam.x + Math.cos(a) * r, z = cam.z + Math.sin(a) * r, y = this.top(x, z); if (y < -90 || y > cam.y + .6) { o.t = 1; continue; } o.p.set(x, y + .012, z); o.t = 0; o.d = rand(.18, .34); }
      const k = .01 + .05 * o.t; this.hit.setMatrixAt(c++, _m.compose(o.p, _q, _s.set(k, 1, k)));
    } this.hit.count = c; this.hit.instanceMatrix.needsUpdate = true;
    // water off the edges of roofs
    for (let i = 0; i < 24; i++) { const x = cam.x + rand(-11, 11), z = cam.z + rand(-11, 11), y = this.top(x, z), w = rand(6.283), nx = x + Math.cos(w) * CELL, nz = z + Math.sin(w) * CELL, l = this.top(nx, nz); if (y > -90 && l > -90 && y - l > 1.9 && y < cam.y + 9 && this.edges.length < 40) this.edges.push({ x: (x + nx) / 2 + Math.cos(w) * .2, z: (z + nz) / 2 + Math.sin(w) * .2, y: y - .05, l, t: 0, n: rand(.06, .4) }); }
    for (let i = this.edges.length - 1; i >= 0; i--) { const e = this.edges[i]; if (Math.hypot(e.x - cam.x, e.z - cam.z) > 13) { this.edges.splice(i, 1); continue; } if ((e.t -= dt) > 0) continue; e.t = e.n * rand(.6, 1.5); G.fx.particle(_p.set(e.x + rand(-.02, .02), e.y, e.z + rand(-.02, .02)), V(0, -.4, 0), .011, .009, Math.min(1.2, Math.sqrt(Math.max(.1, e.y - e.l) / 4.9)), '#b9c8d0', .5, 0, -9.8); }
  }
}
