// Blood, holes, smoke, brass. All pooled instanced meshes so a messy round stays cheap.
import * as THREE from 'three';
import { V, Q, STATIC, PROP, rand, clamp, lerp } from './physics.js';
import { Kit } from './mesh.js';
import { Holes } from './holes.js';

const UP = V(0, 1, 0), Z = V(0, 0, 1), m4 = new THREE.Matrix4(), q1 = Q(), q2 = Q(), s1 = V(), v1 = V(), v2 = V(), v3 = V(), col = new THREE.Color();
const HIDE = new THREE.Matrix4().makeScale(0, 0, 0);

function canvasTex(size, draw) {
  const c = document.createElement('canvas'); c.width = c.height = size; const g = c.getContext('2d'); draw(g, size);
  const t = new THREE.CanvasTexture(c); t.colorSpace = THREE.SRGBColorSpace; t.magFilter = THREE.NearestFilter; return t;
}
const splatTex = seed => canvasTex(96, (g, S) => {
  const c = S / 2; g.fillStyle = '#fff'; 
  const blob = (x, y, r) => { g.beginPath(); for (let i = 0; i <= 22; i++) { const a = i / 22 * 6.283, k = r * (1 + Math.sin(a * 3 + seed * x) * .1 + Math.sin(a * 5 + y) * .1); g.lineTo(x + Math.cos(a) * k, y + Math.sin(a) * k); } g.fill(); };
  if (seed === 0) { blob(c, c, S * .4); for (let i = 0; i < 12; i++) { const a = rand(6.28); blob(c + Math.cos(a) * S * .3, c + Math.sin(a) * S * .3, S * rand(.06, .14)); } } // pool
  else {
    blob(c, c, S * .15);
    for (let i = 0; i < 26; i++) { const a = rand(6.28), d = S * rand(.12, .46), r = S * rand(.006, .035) * (1.3 - d / S); blob(c + Math.cos(a) * d, c + Math.sin(a) * d, r); if (Math.random() < .4) { g.lineWidth = r * 1.1; g.strokeStyle = '#fff'; g.beginPath(); g.moveTo(c, c); g.lineTo(c + Math.cos(a) * d, c + Math.sin(a) * d); g.stroke(); } }
  }
});
// Blood running down a wall: a thin wet line with the drop still hanging at the end of it
const runTex = () => canvasTex(64, (g, S) => { g.fillStyle = '#fff'; g.beginPath(); g.moveTo(S * .42, 0); g.bezierCurveTo(S * .5, S * .3, S * .4, S * .6, S * .36, S * .84); g.arc(S * .5, S * .86, S * .14, Math.PI, 0, true); g.bezierCurveTo(S * .58, S * .6, S * .54, S * .3, S * .6, 0); g.fill(); });
// What breaks off things and lies about: [colours, size, how stretched, how it bounces]
const BITS = { bone: [['#e6dcc0', '#cdb994', '#b98d7c'], .0055, 1.9, .3], concrete: [['#aaa59b', '#8f8b81', '#c0bbb0'], .009, 1.2, .35], brick: [['#9c5a41', '#7d4433', '#a9694f'], .009, 1.2, .35], wood: [['#cda169', '#a87c48', '#8b6437'], .006, 5, .25], metal: [['#b9bec2', '#7f8488'], .004, 1.6, .5], dirt: [['#4f4230', '#3a3023', '#66573f'], .008, 1.1, .1], glass: [['#d5ebe7', '#b9d6d1'], .007, 1.4, .3], cloth: [['#8a8069'], .006, 1.8, .1], meat: [['#6d100e', '#4d0808', '#8b2a22'], .008, 1.4, .05] };

export class FX {
  constructor(game) {
    this.game = game; const sc = game.scene;
    const inst = (geo, mat, n, cols) => { const m = new THREE.InstancedMesh(geo, mat, n); m.frustumCulled = false; m.instanceMatrix.setUsage(THREE.DynamicDrawUsage); for (let i = 0; i < n; i++) { m.setMatrixAt(i, HIDE); if (cols) m.setColorAt(i, col.set('#fff')); } sc.add(m); return m; };
    const plane = new THREE.PlaneGeometry(1, 1);
    const wet = t => new THREE.MeshStandardMaterial({ map: t, alphaTest: .35, roughness: .22, metalness: 0, transparent: true, depthWrite: false, polygonOffset: true, polygonOffsetFactor: -2, polygonOffsetUnits: -2 });
    this.splats = [splatTex(1), splatTex(2)].map(t => ({ m: inst(plane, wet(t), 520, true), i: 0, n: 520 })); this.splats.forEach(s => (s.m.receiveShadow = true));
    this.pools = { m: inst(plane, wet(splatTex(0)), 60, true), i: 0, n: 60, list: [] }; this.pools.m.receiveShadow = true;
    this.holes = new Holes(game); this.runs = { m: inst(plane, wet(runTex()), 150, true), i: 0, n: 150, list: [] };
    this.bitM = inst(new THREE.TetrahedronGeometry(1), new THREE.MeshStandardMaterial({ roughness: .8, flatShading: true }), 260, true); this.bitM.castShadow = false; this.chips = []; this.plates = []; this.bitI = 0;
    this.dropM = inst(new THREE.IcosahedronGeometry(1, 1), new THREE.MeshStandardMaterial({ color: '#560405', roughness: .32 }), 900); this.drops = []; this.dropM.castShadow = false;
    const cs = new Kit(); cs.cyl(.0055, .036, '#c39a45', 0, 0, 0).cyl(.0062, .003, '#a07a30', 0, 0, .017);
    const cg = cs.geo(); this.caseM = inst(cg, new THREE.MeshStandardMaterial({ vertexColors: true, metalness: .8, roughness: .3 }), 90); this.cases = []; this.caseI = 0;
    this.wetSpots = [];
    // soft particles
    const N = this.N = 760, g = new THREE.BufferGeometry(); this.pt = { p: new Float32Array(N * 3), c: new Float32Array(N * 4), s: new Float32Array(N), list: [] };
    g.setAttribute('position', new THREE.BufferAttribute(this.pt.p, 3)); g.setAttribute('col', new THREE.BufferAttribute(this.pt.c, 4)); g.setAttribute('size', new THREE.BufferAttribute(this.pt.s, 1));
    this.points = new THREE.Points(g, new THREE.ShaderMaterial({ transparent: true, depthWrite: false, uniforms: { h: { value: 700 } },
      vertexShader: 'attribute vec4 col;attribute float size;varying vec4 vC;varying float vR,vS;uniform float h;void main(){vC=col;vS=smoothstep(.01,.035,size);vR=col.r*37.+col.g*91.+float(gl_VertexID)*1.7;vec4 m=modelViewMatrix*vec4(position,1.);gl_PointSize=min(size*h/-m.z,size<.035?h*.012:h*.9);gl_Position=projectionMatrix*m;}',
      fragmentShader: 'varying vec4 vC;varying float vR,vS;float h2(vec2 p){return fract(sin(dot(floor(p),vec2(12.9,78.2)))*43758.5);}float n2(vec2 p){vec2 f=fract(p);f=f*f*(3.-2.*f);return mix(mix(h2(p),h2(p+vec2(1,0)),f.x),mix(h2(p+vec2(0,1)),h2(p+1.),f.x),f.y);}void main(){vec2 q=gl_PointCoord-.5;float s=sin(vR),c=cos(vR);q=mat2(c,-s,s,c)*q;float r=length(q)*2.;if(r>1.)discard;float w=n2(q*5.+vR)*.65+n2(q*11.+vR)*.35;float a=vC.a*mix(1.,smoothstep(1.,.2,r+(w-.5)*.9)*1.15,vS);if(a<.004)discard;gl_FragColor=vec4(vC.rgb,a);\n#include <tonemapping_fragment>\n#include <colorspace_fragment>\n}' }));
    this.points.frustumCulled = false; this.points.renderOrder = 5; sc.add(this.points);
    this.flashL = new THREE.PointLight('#ffb765', 0, 11, 1.6); sc.add(this.flashL);
    const ft = canvasTex(128, (x, S) => { const c = S / 2; for (let i = 0; i < 9; i++) { const a = i / 9 * 6.283 + rand(.4), l = c * rand(.55, 1); x.save(); x.translate(c, c); x.rotate(a); const gr = x.createLinearGradient(0, 0, l, 0); gr.addColorStop(0, 'rgba(255,244,205,1)'); gr.addColorStop(1, 'rgba(255,120,20,0)'); x.fillStyle = gr; x.beginPath(); x.moveTo(0, -8); x.lineTo(l, 0); x.lineTo(0, 8); x.fill(); x.restore(); } });
    this.flashes = [0, 1, 2, 3].map(() => { const m = new THREE.Group(), mat = new THREE.MeshBasicMaterial({ map: ft, transparent: true, blending: THREE.AdditiveBlending, depthWrite: false, side: THREE.DoubleSide }); const a = new THREE.Mesh(plane, mat), b = new THREE.Mesh(plane, mat); b.rotation.y = Math.PI / 2; b.scale.x = 1.7; m.add(a, b); m.visible = false; sc.add(m); return m; }); this.fi = 0;
  }

  clear() {
    for (const s of this.plates) { s.m.removeFromParent(); s.m.geometry.dispose(); } this.plates.length = 0; this.holes.clear(); this.runs.list.length = this.chips.length = 0; for (let i = 0; i < 260; i++) this.bitM.setMatrixAt(i, HIDE); this.bitM.instanceMatrix.needsUpdate = true; for (const s of [...this.splats, this.pools, this.runs]) { for (let i = 0; i < s.n; i++) s.m.setMatrixAt(i, HIDE); s.m.instanceMatrix.needsUpdate = true; }
    this.pools.list.length = 0; this.drops.length = 0; this.cases.length = 0; this.pt.list.length = 0; this.wetSpots.length = 0;
    for (let i = 0; i < 90; i++) this.caseM.setMatrixAt(i, HIDE); this.caseM.instanceMatrix.needsUpdate = true;
  }

  decal(set, p, n, sx, sy, color, along) {
    const i = set.i = (set.i + 1) % set.n; q1.setFromUnitVectors(Z, n); if (along) { v1.copy(along).addScaledVector(n, -along.dot(n)).normalize(); q1.setFromRotationMatrix(m4.makeBasis(v2.crossVectors(v1, n), v1, n)); } else if (n.y < .5) { v1.copy(UP).addScaledVector(n, -n.y).normalize(); m4.lookAt(n, v2.set(0, 0, 0), v1); q1.setFromRotationMatrix(m4); } else q1.multiply(q2.setFromAxisAngle(Z, rand(6.28)));
    m4.compose(v1.copy(p).addScaledVector(n, .011 + Math.random() * .004), q1, s1.set(sx, sy, 1)); set.m.setMatrixAt(i, m4); set.m.instanceMatrix.needsUpdate = true;
    if (color) { set.m.setColorAt(i, color); set.m.instanceColor.needsUpdate = true; } return i;
  }
  // dir, if known, draws the drops out the way they were flying: the flatter they land, the longer they are
  splat(at, n, size, dir) {
    const p = V().copy(at);
    const wall = Math.abs(n.y) < .5, set = this.splats[Math.random() * 2 | 0], flat = dir ? 1 / Math.max(.34, Math.abs(dir.dot(n))) : 1, lean = flat > 1.15;
    this.decal(set, p, n, size * rand(.8, 1.2), size * (lean ? flat * rand(.8, 1.1) : wall ? rand(1.1, 1.9) : rand(.8, 1.2)), col.set('#5e0406').multiplyScalar(rand(.55, 1)), lean ? dir : null);
    if (wall && size > .16 && n.y > -.3) for (let i = 0, k = Math.min(4, size * 9 * Math.random()); i < k; i++) this.run(v1.copy(p).add(v2.set(n.z, 0, -n.x).multiplyScalar(rand(-.3, .3) * size)), n, rand(.1, .2) + size * rand(.4, 1.6), rand(.006, .013));
    if (!wall && size > .12) { this.wetSpots.push({ x: p.x, z: p.z, r: size * .4, t: this.game.time }); if (this.wetSpots.length > 60) this.wetSpots.shift(); }
  }
  run(p, n, len, w) { if (this.game.gore < 2) return; const R = this.runs, i = R.i = (R.i + 1) % R.n; R.list = R.list.filter(r => r.i !== i); v2.copy(UP).addScaledVector(n, -n.y).normalize(); R.list.push({ i, p: V().copy(p).addScaledVector(n, .013), down: v2.clone().negate(), q: Q().setFromRotationMatrix(m4.makeBasis(v3.crossVectors(v2, n), v2, n)), len, l: .01, w, v: rand(.05, .16), wait: rand(.6) }); R.m.setColorAt(i, col.set('#4c0304').multiplyScalar(rand(.7, 1.1))); R.m.instanceColor.needsUpdate = true; }
  // Splinters of whatever was hit. They bounce, and then they stay for a while
  bits(at, dir, kind, n, v) {
    const B = BITS[kind]; if (!B || !this.game.gore && (kind === 'bone' || kind === 'meat')) return; if (at.distanceToSquared(this.game.cam.position) > 2500) return; for (let k = 0; k < n; k++) { const i = this.bitI = (this.bitI + 1) % 260, s = B[1] * rand(.45, 1.35); this.chips = this.chips.filter(c => c.i !== i); this.chips.push({ i, p: V(at.x, at.y, at.z), v: V(dir.x, dir.y, dir.z).multiplyScalar(v * rand(.25, 1.1)).add({ x: rand(-.45, .45) * v, y: rand(-.15, .6) * v, z: rand(-.45, .45) * v }), q: Q().setFromEuler(new THREE.Euler(rand(6), rand(6), rand(6))), w: V(rand(-22, 22), rand(-22, 22), rand(-22, 22)), s: V(s, s * B[2], s * .6), b: B[3], n: 0 }); this.bitM.setColorAt(i, col.set(B[0][Math.random() * B[0].length | 0])); } this.bitM.instanceColor.needsUpdate = true;
  }
  // A whole piece of somebody, with its own shape. It tumbles, bounces a little, leaves a smear and lies there
  shard(m, at, q, v) { m.position.copy(at); m.quaternion.copy(q); this.game.scene.add(m); this.plates.push({ m, v, w: V(rand(-13, 13), rand(-13, 13), rand(-13, 13)), n: 0, life: 6 }); if (this.plates.length > 26) { const s = this.plates.shift(); s.m.removeFromParent(); s.m.geometry.dispose(); } }
  pool(at, size, w) {
    if (this.game.gore === 0) return; let e = w.poolRef;
    if (!e || e.p.distanceTo(at) > .7) {
      const h = this.game.phys.cast(at, { x: 0, y: -1, z: 0 }, 1.2, STATIC); if (!h || h.n.y < .7) return;
      e = w.poolRef = { p: V(at.x, at.y - h.t, at.z), n: h.n, s: .08, t: .1, rot: rand(6.28), ar: rand(.8, 1.25), born: this.game.time, i: (this.pools.i = (this.pools.i + 1) % 60) };
      this.pools.list = this.pools.list.filter(o => o.i !== e.i); this.pools.list.push(e); this.pools.m.setColorAt(e.i, col.set('#4c0304')); this.pools.m.instanceColor.needsUpdate = true;
    }
    e.t = Math.max(e.t, size * 1.9); this.wetSpots.push({ x: e.p.x, z: e.p.z, r: e.t * .4, t: this.game.time }); if (this.wetSpots.length > 60) this.wetSpots.shift();
  }
  // Where something that bled was dragged along the ground
  smear(at, n, dir, w) { this.decal(this.splats[0], at, n, w * rand(.8, 1.2), .56, col.set('#4a0305').multiplyScalar(rand(.6, .95)), dir); }
  // Blood dries in a minute and a half. After that it no longer slips or comes away on a boot
  isWet(p) { return this.wetSpots.some(w => this.game.time - w.t < 90 && (w.x - p.x) ** 2 + (w.z - p.z) ** 2 < w.r * w.r); }
  footprint(p, yaw, k) { q1.setFromAxisAngle(UP, yaw).multiply(q2.setFromAxisAngle(V(1, 0, 0), -Math.PI / 2)); const set = this.splats[0], i = set.i = (set.i + 1) % set.n; m4.compose(v1.set(p.x, p.y - .032, p.z), q1, s1.set(.17, .42, 1)); set.m.setMatrixAt(i, m4); set.m.setColorAt(i, col.set('#4a0405').lerp(new THREE.Color('#6b5a50'), 1 - k)); set.m.instanceMatrix.needsUpdate = set.m.instanceColor.needsUpdate = true; }

  // One bead of a stream under pressure. src is the wound, so what lands gathers into its own puddle
  jet(at, n, v0, base, wob, fat, src) {
    const q = this.game.time * .9; if (this.drops.length > 840) return; const v = V(n.x + Math.sin(wob) * .07 + rand(-.035, .035), n.y + .1 + Math.sin(wob * 1.7) * .06 + rand(-.035, .035), n.z + Math.cos(wob * .8) * .07 + rand(-.035, .035)).multiplyScalar(v0 * rand(.86, 1.06)); v.add(base);
    this.drops.push({ p: V(at.x, at.y, at.z).addScaledVector(v, rand(.008)), v, s: rand(.0026, .0056) * fat, life: 2.4, long: 2.1, src }); if (Math.random() < .035) this.particle(at, V(v.x, v.y, v.z).multiplyScalar(.6), .03, rand(.08, .16), rand(.25, .4), '#6e0a0a', .5, 2, -5);
  }
  addDrop(p, v, s) { if (this.drops.length < 800) this.drops.push({ p: p.clone(), v, s, life: 2.4 }); }
  blood(at, dir, n, sp = 2) {
    if (this.game.gore === 0) return this.puff(at, dir, 3, '#b8b2a6'); n *= this.game.gore === 1 ? .5 : 1;
    for (let i = 0; i < n; i++) this.addDrop(at, V(dir.x, dir.y, dir.z).multiplyScalar(sp * rand(.2, 1.2)).add({ x: rand(-1, 1) * sp * .35, y: rand(-.2, 1) * sp * .45, z: rand(-1, 1) * sp * .35 }), rand(.0016, .0058) * (Math.random() < .12 ? 1.6 : 1));
    const slow = this.game.cine.fine; if (slow) { const N = Math.min(260, 24 + n * 11); for (let i = 0; i < N; i++) { const f = Math.random(), a = rand(6.283), r = Math.sqrt(Math.random()) * (.5 - .3 * f) * sp, u = V(-dir.z, 0, dir.x); if (u.lengthSq() < .01) u.set(1, 0, 0); u.normalize(); const v = V(dir.x, dir.y, dir.z).cross(u); this.addDrop(at, V(dir.x, dir.y, dir.z).multiplyScalar(sp * (.12 + 1.9 * f * f)).addScaledVector(u, Math.cos(a) * r).addScaledVector(v, Math.sin(a) * r), rand(.0006, .0017) + (1 - f) * (1 - f) * rand(0, .0026)); } for (let i = 0; i < 4; i++) this.particle(at, V(dir.x, dir.y, dir.z).multiplyScalar(sp * (.15 + i * .3)), .012, .05 + i * .035, .2, '#7a0f0d', .26, 2); return; } // slowly enough to see every drop, there is no need for a cloud to stand in for them
    this.particle(at, V(dir.x, dir.y, dir.z).multiplyScalar(.7), .11 + n * .006, .32, .34, '#5a0808', .7, .4); for (let i = 0; i < Math.min(5, n * .3); i++) this.particle(at, V(dir.x, dir.y, dir.z).multiplyScalar(rand(.3, 2)).add({ x: rand(-.7, .7), y: rand(-.2, .9), z: rand(-.7, .7) }), .05, rand(.14, .3), rand(.3, .55), i % 2 ? '#6e0a0a' : '#3d0404', .75, 3, -2);
  }
  // What follows a round out of a body: n drops leaving at v metres a second in a cone, and the same cone found again on whatever is behind
  spray(at, dir, n, v = 5) {
    this.blood(at, dir, n, v); const g = this.game.gore; if (!g) return; const k = Math.min(g > 1 ? 7 : 2, 1 + n * .2 | 0), far = .6 + v * .42, w = .1 + n * .007; if (g > 1 && n > 8) { this.bits(at, dir, 'meat', n * .16 | 0, v * .7); this.particle(at, V(dir.x, dir.y, dir.z).multiplyScalar(v * .35), .05, .25 + n * .012, .5, '#6e1210', .5, 2.4, -.6); }
    for (let i = 0; i < k; i++) { const d = V(dir.x + rand(-w, w), dir.y + rand(-w, w), dir.z + rand(-w, w)).normalize(), h = this.game.phys.cast(at, d, far, STATIC); if (h) this.splat(V().copy(at).addScaledVector(d, h.t), h.n, (i ? rand(.12, .3) : rand(.2, .42)) * (.7 + n * .022) * (1 + h.t * .16), d); }
  }
  drop(at, v, rate) { this.addDrop(at, v, .004 + Math.min(.006, rate * .0015)); }
  gibs(at, dir, n) { for (let i = 0; i < n; i++) this.addDrop(at, V(dir.x, dir.y, dir.z).multiplyScalar(rand(1, 3)).add({ x: rand(-1.5, 1.5), y: rand(.5, 3), z: rand(-1.5, 1.5) }), rand(.014, .028)); }
  // Something goes into the water
  splash(p, k = 1) { for (let i = 0; i < 4 + k * 5; i++) this.particle(V(p.x + rand(-.15, .15), p.y + .03, p.z + rand(-.15, .15)), V(rand(-1, 1) * k, rand(1, 2.6) * k, rand(-1, 1) * k), .02, .05, rand(.25, .5), '#a9bcc2', .55, .4, -8); this.particle(p, V(0, .3, 0), .1, .5 + k * .4, .5, '#c3d2d6', .3, 2, 0); }
  particle(p, v, s0, s1, life, color, a, drag = 1.5, rise = 0) { if (this.pt.list.length < this.N) { const c = new THREE.Color(color); if (!(c.r > .7 && c.b < .5 * c.r)) c.multiplyScalar(this.game.dark ? .07 : this.game.wet ? .6 : 1); this.pt.list.push({ p: V(p.x, p.y, p.z), v, s0, s1, life, t: 0, c, a, drag, rise }); } } // smoke takes the light of the hour, fire makes its own
  puff(at, n, k, color) { for (let i = 0; i < k; i++) this.particle(at, V(n.x, n.y, n.z).multiplyScalar(rand(.4, 2.2)).add({ x: rand(-.4, .4), y: rand(-.1, .6), z: rand(-.4, .4) }), .04, rand(.25, .5), rand(.4, .9), color, .5, 4); }
  // o: { size, way, meta } from the sums in ballistics.js, if it leaves a mark
  impact(p, n, surf, dir, o) {
    const C = { metal: '#8d8f90', wood: '#a08058', dirt: '#5e5344', rubber: '#333', brick: '#a0806f' }[surf] || '#b9b4aa', w = o ? (o.way === 1 ? o.size.far : o.size.face) : .04, out = o?.way === 1;
    this.puff(p, n, surf === 'metal' ? 2 : Math.min(9, 2 + w * 55), C);
    if (surf === 'metal' && !out || surf !== 'wood' && Math.random() < .2) for (let i = 0; i < 5; i++) this.particle(p, V().copy(dir).reflect(n).multiplyScalar(rand(2, 6)).add({ x: rand(-1.5, 1.5), y: rand(0, 2), z: rand(-1.5, 1.5) }), .018, .005, rand(.12, .3), '#ffcf70', 1, .5, -9);
    if (!o) return; this.holes.mark(p, n, surf, o.size, o.way, dir, o.meta, o.col); this.bits(p, out ? dir : n, surf, Math.min(9, 1 + w * (out ? 90 : 60)), out ? 3.4 : 2.4);
  }
  // Dust hangs in the air for a moment after a big round has gone into a wall
  mist(p, n, surf, J) { if (surf === 'metal' || surf === 'air' || surf === 'net' || J < 900) return; for (let i = 0; i < 2 + J / 2500; i++) this.particle(p, V(n.x, n.y, n.z).multiplyScalar(rand(.2, .9)).add({ x: rand(-.25, .25), y: rand(0, .35), z: rand(-.25, .25) }), .05, rand(.3, .55) + J * .00002, rand(.9, 1.9), { wood: '#a89272', dirt: '#6b5e4a', brick: '#ab8d7d' }[surf] || '#bdb8ad', .2, 2.2, .06); }
  muzzle(p, dir, d) {
    const f = this.flashes[this.fi = (this.fi + 1) % 4], big = (d.launch ? .5 : d.pellets ? 1.5 : d.slot === 2 && !d.brk ? .7 : 1) * (d.att?.[1] ? d.flash : d.quiet ? .3 : 1); f.position.copy(p).addScaledVector(dir, .05); f.quaternion.setFromUnitVectors(Z, dir).multiply(q1.setFromAxisAngle(Z, rand(6.28))); f.scale.setScalar(rand(.2, .34) * big); f.visible = true; f.t = .04;
    this.flashL.position.copy(p).addScaledVector(dir, .25); this.flashL.intensity = 14 * big;
    for (let i = 0; i < 3 * big; i++) this.particle(p, V().copy(dir).multiplyScalar(rand(.6, 2.4)).add({ x: rand(-.2, .2), y: rand(0, .4), z: rand(-.2, .2) }), .05, rand(.3, .6), rand(.5, 1.2), '#a9a6a0', .2, 3, .25);
  }
  casing(g, live, link) {
    const q = Q().copy(g.body.rotation()), p = g.world(g.def.eject), v = V(rand(1.4, 2.4), rand(1, 1.9), rand(0, .7)).applyQuaternion(q).add(g.v || V());
    const c = { p, v, q: q.clone(), w: V(rand(-20, 20), rand(-20, 20), rand(-20, 20)), i: this.caseI = (this.caseI + 1) % 90, s: g.def.round === 'shell' || g.def.shellGun ? 1.9 : g.def.speed > 600 ? 1.05 + (g.def.dmg > 60 ? .3 : 0) : .7, bounces: 0 }; this.cases = this.cases.filter(o => o.i !== c.i); this.cases.push(c); if (g.def.belt && !link) { this.casing(g, live, true); const l = this.cases[this.cases.length - 1]; l.s = .5; l.v.applyAxisAngle(UP, rand(-.5, .5)).multiplyScalar(.7); } /* and the empty link after it */
  }
  // Flash and fireball, then earth thrown up in a column, a skirt of dust along the ground, and smoke that hangs about
  explosion(p, big = 1) { this.game.eyes.flash(p, 1.2 * big);
    const b = Math.sqrt(big); this.flashL.position.copy(p).y += .5; this.flashL.intensity = 190 * big; this.flashL.distance = 11 + 9 * big; const h = this.game.phys.cast(v2.copy(p).add({ x: 0, y: .2, z: 0 }), { x: 0, y: -1, z: 0 }, 1.8, STATIC), soil = this.game.post?.war && h ? '#4d4030' : '#6f695f';
    for (let i = 0; i < 16; i++) this.particle(p, V(rand(-5, 5), rand(1, 6), rand(-5, 5)).multiplyScalar(b), .6 * b, rand(1.1, 1.9) * b, rand(.09, .26), i % 2 ? '#ffb347' : '#ffd890', .95, 4); for (let i = 0; i < 9; i++) this.particle(p, V(rand(-2, 2), rand(2, 5), rand(-2, 2)), .7 * b, rand(1.4, 2.2) * b, rand(.3, .6), '#d9571c', .55, 3, 1);
    for (let i = 0; i < 22 * b; i++) { const a = rand(6.283), s = rand(.4, 2.2); this.particle(p, V(Math.cos(a) * s, rand(5, 13) * b, Math.sin(a) * s), .25, rand(.7, 1.5) * b, rand(.7, 1.5), i % 3 ? soil : '#2f2a22', .8, 1.7, -7); } // the column
    for (let i = 0; i < 18; i++) { const a = i / 18 * 6.283 + rand(.3), s = rand(5, 9) * b; this.particle(p, V(Math.cos(a) * s, rand(.2, 1), Math.sin(a) * s), .4, rand(1.6, 2.6) * b, rand(1.1, 2.4), i % 2 ? '#8d8371' : soil, .42, 3, .15); }
    for (let i = 0; i < 14 * b; i++) this.particle(p, V(rand(-1.6, 1.6), rand(1, 4.5), rand(-1.6, 1.6)), .8, rand(2.2, 3.8) * b, rand(2.4, 5), i % 3 ? '#4a4641' : '#6b655b', .4, 1.4, .35);
    for (let i = 0; i < 26; i++) this.particle(p, V(rand(-14, 14), rand(2, 13), rand(-14, 14)), .03, .01, rand(.25, .7), '#ffd27a', 1, .6, -9); for (let i = 0; i < 16; i++) this.particle(p, V(rand(-8, 8), rand(4, 12), rand(-8, 8)), rand(.03, .06), .03, rand(.9, 1.7), '#2f2a22', 1, .25, -9.8);
    if (h) { for (let i = 0; i < 3; i++) this.holes.put(V(p.x + rand(-.3, .3), p.y + .2 - h.t, p.z + rand(-.3, .3)), h.n, 15, rand(1.8, 2.9) * b, '#ffffff', .05); if (h.t < .9) { const s = h.meta.surf === 'dirt' ? 'dirt' : 'concrete'; this.holes.put(V(p.x, p.y + .2 - h.t, p.z), h.n, s === 'dirt' ? 12 : 1, (s === 'dirt' ? .9 : .5) * b, s === 'dirt' ? '#4f4130' : '#a39d92', .3); this.bits(V(p.x, p.y + .25 - h.t, p.z), V(0, 1, 0), s, 16, 6 * b); } }
  }
  glass(p, n, w, h) { this.bits(p, n, 'glass', 16, 2.2); for (let i = 0; i < 34; i++) this.particle(V(p.x + (Math.abs(n.z) > .5 ? rand(-w, w) / 2 : 0), p.y + rand(-h, h) / 2, p.z + (Math.abs(n.x) > .5 ? rand(-w, w) / 2 : 0)), V(n.x * rand(.5, 3) + rand(-.5, .5), rand(-1, 1), n.z * rand(.5, 3) + rand(-.5, .5)), .03, .03, rand(.4, .9), '#cfe3e2', .8, .1, -9); }

  frame(dt) {
    const phys = this.game.phys; let casts = 0;
    for (let i = this.drops.length - 1; i >= 0; i--) {
      const d = this.drops[i]; d.v.y -= 9.81 * dt; d.life -= dt; const L = d.v.length(), step = L * dt; let kill = d.life <= 0;
      if (casts < 260 && step > 0) { casts++; v1.copy(d.v).divideScalar(L); const h = phys.cast(d.p, v1, step + .01, STATIC); if (h) { v2.copy(d.p).addScaledVector(v1, h.t); if (!d.src || Math.random() < .3) this.splat(v2, h.n, d.src ? rand(.07, .2) : clamp(d.s * rand(30, 62), .07, .5)); if (d.src && h.n.y > .7 && Math.random() < .3) this.pool(v2.clone().addScaledVector(h.n, .05), Math.min(1.05, .1 + (d.src.spill = (d.src.spill || 0) + .0045)), d.src); if (Math.random() < (d.src ? .03 : .2)) this.game.audio.at('drip', v2, .25); kill = true; } }
      if (kill || d.p.y < -14) { this.drops.splice(i, 1); continue; } d.p.addScaledVector(d.v, dt);
    }
    const blur = .06 + .94 * Math.min(1, this.game.cine.k * 1.4); for (let i = 0; i < Math.max(this.drops.length, this.lastDrops || 0); i++) { const d = this.drops[i]; if (!d) { this.dropM.setMatrixAt(i, HIDE); continue; } const L = d.v.length() || 1; q1.setFromUnitVectors(UP, v1.copy(d.v).divideScalar(L)); this.dropM.setMatrixAt(i, m4.compose(d.p, q1, s1.set(d.s * .8, d.s * (1 + Math.min(7, L * .4 * (d.long || 1)) * blur), d.s * .8))); }
    this.lastDrops = this.drops.length; this.dropM.instanceMatrix.needsUpdate = true;
    if ((this.dryT = (this.dryT || 0) - dt) < 0) { this.dryT = 1; let any = false; for (const e of this.pools.list) { const k = Math.min(1, (this.game.time - e.born) / 100); if (this.game.wet && e.t < .05) continue; if (this.game.wet) { e.out ??= !phys.cast(v1.copy(e.p).addScaledVector(e.n, .1), UP, 30, STATIC); if (e.out && k > .12) { e.t = e.s = Math.max(.001, e.s * .975); this.pools.m.setMatrixAt(e.i, m4.compose(v1.copy(e.p).addScaledVector(e.n, .0125), q1.setFromUnitVectors(Z, e.n).multiply(q2.setFromAxisAngle(Z, e.rot)), s1.set(e.s * e.ar, e.s, 1))); this.pools.m.instanceMatrix.needsUpdate = true; } } if (k !== e.k) { e.k = k; any = true; this.pools.m.setColorAt(e.i, col.set('#4c0304').lerp(new THREE.Color('#1f0a07'), k)); } } if (any && this.pools.m.instanceColor) this.pools.m.instanceColor.needsUpdate = true; } // it darkens as it dries, and rain washes it away
    let pch = false; for (const e of this.pools.list) if (e.s < e.t - .002) { e.s = lerp(e.s, e.t, Math.min(1, dt * .35)); q1.setFromUnitVectors(Z, e.n).multiply(q2.setFromAxisAngle(Z, e.rot)); this.pools.m.setMatrixAt(e.i, m4.compose(v1.copy(e.p).addScaledVector(e.n, .0125), q1, s1.set(e.s * e.ar, e.s, 1))); pch = true; } if (pch) this.pools.m.instanceMatrix.needsUpdate = true;
    for (const c of this.cases) if (!c.rest) {
      c.v.y -= 9.81 * dt; const L = c.v.length(); v1.copy(c.v).divideScalar(L || 1); const h = phys.cast(c.p, v1, L * dt + .008, STATIC | PROP);
      if (h) { c.v.reflect(h.n).multiplyScalar(.38); c.w.multiplyScalar(.5); if (c.bounces++ < 2) this.game.audio.at('case', c.p, .25); if (c.bounces > 4 || c.v.length() < .3) c.rest = true; } else c.p.addScaledVector(c.v, dt);
      const w = c.w.length(); if (w > .1) c.q.premultiply(q1.setFromAxisAngle(v2.copy(c.w).divideScalar(w), w * dt)); this.caseM.setMatrixAt(c.i, m4.compose(c.p, c.q, s1.setScalar(c.s)));
    } this.caseM.instanceMatrix.needsUpdate = true;
    let bit = false, look = 0; for (const c of this.chips) if (!c.rest) { bit = true; c.v.y -= 9.81 * dt; const L = c.v.length(); if (look++ < 90) { v1.copy(c.v).divideScalar(L || 1); const h = phys.cast(c.p, v1, L * dt + .006, STATIC | PROP); if (h) { c.v.reflect(h.n).multiplyScalar(c.b); c.w.multiplyScalar(.5); if (++c.n > 4 || c.v.length() < .35) c.rest = true; } else c.p.addScaledVector(c.v, dt); } if (c.p.y < -14) c.rest = true; const w = c.w.length(); if (w > .1) c.q.premultiply(q1.setFromAxisAngle(v2.copy(c.w).divideScalar(w), w * dt)); this.bitM.setMatrixAt(c.i, m4.compose(c.p, c.q, c.s)); } if (bit) this.bitM.instanceMatrix.needsUpdate = true;
    for (const c of this.plates) if (!c.rest) { c.v.y -= 9.81 * dt; const L = c.v.length(), p = c.m.position; v1.copy(c.v).divideScalar(L || 1); const h = phys.cast(p, v1, L * dt + .012, STATIC | PROP); if (h) { if (!c.n++ || Math.random() < .4) this.splat(v2.copy(p).addScaledVector(v1, h.t), h.n, rand(.1, .24), v1); c.v.reflect(h.n).multiplyScalar(.27); c.w.multiplyScalar(.45); if (c.n > 4 || c.v.length() < .4 && h.n.y > .6) c.rest = true; } else p.addScaledVector(c.v, dt); if (p.y < -14 || (c.life -= dt) < 0) c.rest = true; const w = c.w.length(); if (w > .1) c.m.quaternion.premultiply(q1.setFromAxisAngle(v2.copy(c.w).divideScalar(w), w * dt)); }
    let ran = false; for (const r of this.runs.list) if (r.l < r.len && (r.wait -= dt) < 0) { r.l = Math.min(r.len, r.l + r.v * dt * (1.15 - r.l / r.len)); this.runs.m.setMatrixAt(r.i, m4.compose(v1.copy(r.p).addScaledVector(r.down, r.l / 2), r.q, s1.set(r.w * 2.4, r.l, 1))); ran = true; } if (ran) this.runs.m.instanceMatrix.needsUpdate = true; this.holes.frame();
    const P = this.pt; let n = 0; this.windy = this.game.war ? .7 : .35;
    for (let i = P.list.length - 1; i >= 0; i--) { const o = P.list[i]; o.t += dt; if (o.t >= o.life) { P.list.splice(i, 1); continue; } o.v.multiplyScalar(Math.exp(-o.drag * dt)); o.v.y += o.rise * dt; const w = Math.min(1, o.drag * dt * .5) * this.windy; o.v.x += (this.game.air.x - o.v.x) * w; o.v.z += (this.game.air.z - o.v.z) * w; o.p.addScaledVector(o.v, dt); }
    for (const o of P.list) { const k = o.t / o.life; P.p.set([o.p.x, o.p.y, o.p.z], n * 3); P.c.set([o.c.r, o.c.g, o.c.b, o.a * (1 - k)], n * 4); P.s[n++] = lerp(o.s0, o.s1, Math.sqrt(k)); }
    const g = this.points.geometry; g.setDrawRange(0, n); for (const a of ['position', 'col', 'size']) g.attributes[a].needsUpdate = true;
    this.flashL.intensity *= Math.exp(-dt * 26); if (this.flashL.intensity < .05) this.flashL.intensity = 0;
    for (const f of this.flashes) if (f.visible && (f.t -= dt) <= 0) f.visible = false;
  }
}
