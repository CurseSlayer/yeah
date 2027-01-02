// Belts. A run of linked rounds hangs between the box and the gun as a small chain: it swings when the gun moves, climbs one place with every
// shot, and once the box is empty the loose end comes out of it and gets shorter until nothing is left.
import * as THREE from 'three';
import { V, Q, clamp, lerp, STATIC } from './physics.js';
import { Kit, METAL, GLOSS } from './mesh.js';

const _a = V(), _b = V(), _c = V(), _d = V(), _x = V(), _y = V(), _z = V(), _q = Q(), _i = Q(), _m = new THREE.Matrix4(), _s = V(1, 1, 1), DOWN = { x: 0, y: -1, z: 0 }, MAX = 34, GEO = {};
// One round in its link: r is the case, len the whole length, tip the colour of the bullet
export function round(k, r, len, tip = '#8a5a34', x = 0, y = 0, z = 0, roll = 0) {
  const g = new Kit(), body = len * .68; g.of(METAL).cyl(r, body, '#b58a3c', 0, 0, len / 2 - body / 2, r * .96, 12).cyl(r * 1.08, r * .35, '#9a7430', 0, 0, len / 2 - r * .18, r * 1.08, 12).cyl(r * .7, len * .08, '#b58a3c', 0, 0, len / 2 - body - len * .04, r * .62, 10).cyl(r * .6, len * .2, tip, 0, 0, len / 2 - body - len * .17, r * .14, 10);
  g.cyl(r * 1.13, len * .15, '#33363a', 0, 0, len * .2, r * 1.13, 12).cyl(r * 1.13, len * .1, '#33363a', 0, 0, -len * .06, r * 1.13, 12).box(r * 1.3, r * .5, len * .32, '#33363a', -r * 1.1, 0, len * .1).of();
  return k.add(g.geo(), null, x, y, z, 0, 0, roll);
}
const geo = b => GEO[b.r + b.tip] ||= round(new Kit(), b.r, b.len, b.tip).geo();
// The way it hangs when nobody touches it, for pictures and for starting the chain off. t runs from the feed (0) to the box (1)
function hang(b, t, out) { const o = b.out || _c.set(b.in.x - .03, b.in.y - .3, b.in.z); const bow = b.out ? .03 : .018; return out.set(lerp(b.in.x, o.x, t) - Math.sin(t * Math.PI * (b.out ? 1 : .6)) * bow, lerp(b.in.y, o.y, Math.pow(t, 1.25)) + Math.sin(t * Math.PI) * .01, lerp(b.in.z, o.z, t)); }
export function still(k, d) { // drawn into a picture of the gun
  const b = d.belt, n = Math.min(count(b), b.out ? 99 : 16); for (let i = 0; i < n; i++) { hang(b, (i + .2) / n, _a); hang(b, (i + 1.2) / n, _b).sub(_a); round(k, b.r, b.len, b.tip, _a.x, _a.y, _a.z, Math.atan2(_b.y, _b.x) + Math.PI); } return k;
}
// How many rounds fit between the feed and the box
const count = b => (b.n ||= Math.min(MAX - 2, Math.ceil(b.in.distanceTo(b.out) * 1.45 / b.pitch)));

export class Belt {
  constructor(item) { this.it = item; this.p = []; this.o = []; this.ph = 0; this.seen = -1; this.m = new THREE.InstancedMesh(geo(item.def.belt), item.gunMesh.material, MAX); this.m.instanceMatrix.setUsage(THREE.DynamicDrawUsage); this.m.frustumCulled = false; this.m.castShadow = this.m.receiveShadow = true; this.m.count = 0; item.game.scene.add(this.m); }
  dispose() { this.it.game.scene.remove(this.m); this.m.dispose(); }
  update(dt) {
    const it = this.it, d = it.def, b = d.belt, G = it.game, M = this.m, g = it.group, N = count(b); M.visible = it.hasMag && !it.hideBelt; const left = it.hasMag ? it.mag : 0; if (!M.visible || !left) { M.count = 0; this.seen = left; this.p.length = 0; return; }
    g.updateWorldMatrix(true, false); g.matrixWorld.decompose(_d, _q, _c); if (_d.distanceTo(G.cam.position) > 30) { M.count = 0; this.p.length = 0; this.seen = left; return; }
    const at = (v, o) => o.copy(v).applyQuaternion(_q).add(_d), lay = it.lid ? it.lay || 0 : 1, all = left >= N && !!b.out, n = Math.min(left, N), P = this.p, O = this.o;
    if (this.seen > left && this.seen - left < 4) this.ph = Math.min(1.6, this.ph + this.seen - left); else if (this.seen !== left) this.ph = 0; this.seen = left; this.ph *= Math.exp(-dt * 34); if (this.ph < .01) this.ph = 0;
    if (!P.length || P[0].distanceTo(_d) > 1.5) for (let i = 0; i <= MAX; i++) { hang(b, i / N, _a); P[i] = at(_a, V()); O[i] = P[i].clone(); }
    // where the two ends are held: the near one is in the gun, or on its way there in somebody's hand
    const head = _a.copy(b.in); if (lay < 1) { head.lerp(b.out || _b.set(b.in.x, b.in.y - .12, b.in.z), 1 - lay); head.x -= Math.sin(lay * Math.PI) * .05 + .01; head.y += .03 * (1 - lay) + Math.sin(lay * Math.PI) * .05; } const H = at(head, V()), E = b.out && all ? at(b.out, V()) : null, end = all ? N : n + 1, h = dt ? clamp(dt, .004, .034) / 3 : 0;
    if ((this.ft = (this.ft || 0) - dt) < 0) { this.ft = .15; const f = it.holder ? null : G.phys.cast({ x: _d.x, y: _d.y + .1, z: _d.z }, DOWN, .6, STATIC); this.floor = f ? _d.y + .1 - f.t + b.r : -99; }
    const hw = b.hw || .027, lo = b.lo ?? .006; _i.copy(_q).invert(); for (let s = 0; s < 3 && h; s++) {
      for (let i = 1; i <= end; i++) { const p = P[i], o = O[i], vx = p.x - o.x, vy = p.y - o.y, vz = p.z - o.z; o.copy(p); p.x += vx * .985; p.y += vy * .985 - 9.81 * h * h; p.z += vz * .985; }
      for (let k = 0; k < 10; k++) { P[0].copy(H); if (E) P[end].copy(E); for (let i = 0; i < end; i++) { const p = P[i], q = P[i + 1]; _b.subVectors(q, p); const l = _b.length() || 1e-6, e = (l - b.pitch) / l, fix0 = i === 0, fix1 = E && i + 1 === end; if (fix0 && fix1) continue; if (E && l < b.pitch && l > b.pitch * .72) continue; _b.multiplyScalar(e * (fix0 || fix1 ? 1 : .5)); if (!fix0) p.add(_b); if (!fix1) q.sub(_b); } }
      for (let i = 1; i <= end; i++) { const p = P[i]; if (p.y < this.floor) { p.y = this.floor; O[i].lerp(p, .5); } _b.subVectors(p, _d).applyQuaternion(_i); const z0 = _b.z; _b.z = lerp(_b.z, b.in.z + (E ? (b.out.z - b.in.z) * i / end : 0), .25); /* links bend one way, hardly the other */ if (_b.y > lo && _b.y < .1 && _b.x > -hw && lay === 1) _b.x = -hw; if (b.out && _b.y <= lo && _b.y > b.out.y + .004 && _b.x > b.out.x - .002 && E) _b.x = lerp(_b.x, b.out.x - .002, .5); if (_b.z !== z0 || _b.x === -hw) p.copy(_b).applyQuaternion(_q).add(_d); }
    } P[0].copy(H); if (E) P[end].copy(E);
    _z.set(0, 0, 1).applyQuaternion(_q); let c = 0; for (let i = 0; i < n; i++) { const s = i + this.ph, j = Math.min(end - 1, s | 0), f = Math.min(1, s - j); _a.lerpVectors(P[j], P[j + 1], f); _x.subVectors(P[j], P[j + 1]).normalize(); _b.copy(_z).addScaledVector(_x, -_z.dot(_x)).normalize(); _y.crossVectors(_b, _x); _m.makeBasis(_x, _y, _b).setPosition(_a); M.setMatrixAt(c++, _m); } M.count = c; M.instanceMatrix.needsUpdate = true;
  }
}
