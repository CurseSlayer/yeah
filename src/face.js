// A face that shows what is happening to its owner. One small mesh per head, reshaped whenever the feeling changes:
// eyelids, eyes, brows, the lines beside the nose, lips, teeth. Nothing is keyframed; everything follows pain, fear, effort, blood and breath.
import * as THREE from 'three';
import { V, clamp, lerp, rand } from './physics.js';
import { faceZ } from './charmesh.js';
import { surfaced } from './surface.js';
import { squash } from './wounds.js';
import { sink, beyond } from './breach.js';

const EYE = [.031, .008, -.0785], R = .0142, N = 8, C = h => new THREE.Color(h), _c = new THREE.Color(), _g = V();
const RED = C('#6e0f10'), GUM = C('#3a0a0c'), TOOTH = C('#d8d0b8'), WHITE = C('#c9c1b2'), PALE = C('#b9ad98'), GREY = C('#8b8a80'), BRUISE = C('#4b2743'), DEAD = C('#1d0506'), SHOT = C('#c98a80'), LIP = C('#8f3f38'), COLD = C('#6d6a78');
let _m; const mat = () => (_m ||= surfaced(new THREE.MeshStandardMaterial({ vertexColors: true, side: THREE.DoubleSide })));

const HAIRS = 10, WET = 9, FLESHY = 5;
export class Face {
  constructor(o) {
    this.o = o; this.skin = C(o.skin); this.hair = C(o.team === 4 ? '#1c1c1e' : o.hair); this.iris = C(o.eye || '#3b2616'); this.dents = []; this.blows = []; this.cuts = []; this.swell = { R: 0, L: 0 }; this.gone = { R: false, L: false }; this.mouthBlood = 0;
    this.s = { lid: 0, squint: 0, brow: 0, tilt: 0, open: 0, wide: 1, corner: 0, grit: 0, crease: 0, gx: 0, gy: 0, pale: 0, odd: 0 }; this.key = ''; this.blink = rand(1, 4); this.gazeT = 0; this.g = [0, 0]; this.wince = 0; this.talk = 0; this.t = rand(9);
    this.p = []; this.c = []; this.i = []; this.m = []; this.kd = FLESHY; this.build(this.s); const g = this.geo = new THREE.BufferGeometry(); g.setAttribute('position', new THREE.Float32BufferAttribute(this.p, 3)); g.setAttribute('color', new THREE.Float32BufferAttribute(this.c, 3)); g.setAttribute('surf', new THREE.Float32BufferAttribute(this.m, 1)); g.setIndex(this.i); g.computeVertexNormals(); this.mesh = new THREE.Mesh(g, mat()); this.mesh.receiveShadow = true;
  }
  v(x, y, z, c) { this.p.push(x, y, z); this.c.push(c.r, c.g, c.b); if (!this.geo) this.m.push(this.kd); }
  // rows of points joined into a sheet
  sheet(nu, nv, f) { const b = this.p.length / 3; for (let j = 0; j <= nv; j++) for (let i = 0; i <= nu; i++) f(i / nu, j / nv); if (this.geo) return; for (let j = 0; j < nv; j++) for (let i = 0; i < nu; i++) { const a = b + j * (nu + 1) + i, d = a + nu + 1; this.i.push(a, a + 1, d, d, a + 1, d + 1); } }

  build(s) {
    const k = clamp(s.pale, 0, 1), skin = this.skin.clone().lerp(this.o.team === 4 ? this.skin : k > .75 ? GREY : PALE, k * .62), lash = skin.clone().multiplyScalar(.16), shade = skin.clone().multiplyScalar(.62), lip = LIP.clone().lerp(COLD, k * .8).lerp(skin, .25), onFace = (x, y, out, c) => this.v(x, y, faceZ(x, y) - out, c), sunk = this.blows.some(b => !b.soft) ? -.09 : 0; // the fine lines are lost once the bone behind them has gone
    for (const e of ['R', 'L']) {
      const sg = e === 'R' ? 1 : -1, cx = EYE[0] * sg, sw = this.swell[e], gone = this.gone[e], ball = gone ? DEAD : _c.copy(WHITE).lerp(SHOT, clamp(s.crease * .5 + sw * .5, 0, .7)).clone(), r = gone ? R * .8 : R;
      const at = (az, el, q, c) => this.v(cx + Math.sin(az) * Math.cos(el) * q, EYE[1] + Math.sin(el) * q, EYE[2] - Math.cos(az) * Math.cos(el) * q, c);
      this.kd = WET; this.sheet(8, 6, (u, w) => at((u - .5) * 3, (w - .5) * 3, r, ball));
      const gx = s.gx, gy = s.gy, disc = (a0, a1, out, c0, c1) => this.sheet(10, 1, (u, w) => { const a = u * 6.283, q = lerp(a0, a1, w); at(gx + Math.cos(a) * q, gy + Math.sin(a) * q, r + out, w ? c1 : c0); });
      disc(0, .2, .0006, gone ? RED : DEAD, gone ? RED : DEAD); disc(.2, .47, .0004, gone ? RED : this.iris, gone ? DEAD : _c.copy(this.iris).multiplyScalar(.6).clone());
      this.kd = FLESHY; // lids: how far they have come down (or up) in radians from the middle of the eye
      const shut = clamp(Math.max(gone ? .55 : 0, s.lid + sw * .8 + (sg > 0 ? s.odd : 0)), -.35, 1), top = lerp(.36, -.42, shut), low = lerp(-.47, -.34, clamp(s.squint + sw * .5, 0, 1)), puff = sw * .0045, lidC = _c.copy(skin).lerp(BRUISE, clamp(sw * 1.3, 0, .85)).lerp(RED, gone ? .7 : 0).clone();
      this.sheet(N, 4, (u, w) => { const a = (u - .5) * 2.7, edge = top - .34 * (u * 2 - 1) ** 2 * (1 - shut); at(a, lerp(1.35, edge, w), R + .0016 + puff * Math.sin(w * 3.14), w === 1 ? lash : lidC); });
      this.sheet(N, 3, (u, w) => { const a = (u - .5) * 2.7, edge = low + .2 * (u * 2 - 1) ** 2; at(a, lerp(-1.35, edge, w), R + .0014 + puff * Math.sin(w * 3.14), w === 1 ? shade : lidC); });
      // brow: raised, lowered, or pulled up in the middle
      this.kd = HAIRS; this.sheet(6, 2, (u, w) => { const x = (.0095 + u * .043) * sg, y = .029 + s.brow * .0085 + s.tilt * .0095 * (1 - u) ** 1.5 - s.tilt * .003 * u + .0035 * Math.sin(u * 2.6) + (w - .5) * .0075 * (1 - u * .55) - sw * .003; onFace(x, y, .0035 + .0012 * Math.sin(w * 3.14), this.hair); });
      this.kd = FLESHY; // the line from the nose to the corner of the mouth, and crow's feet
      const deep = _c.copy(skin).lerp(shade, clamp(s.crease, 0, 1)).clone();
      this.sheet(4, 1, (u, w) => { const x = (.016 + u * .017 + w * .0028) * sg, y = -.027 - u * .03; onFace(x, y, .0012 + sunk + (this.o.mask ? -.004 : 0), w ? skin : deep); });
      this.sheet(3, 1, (u, w) => { const x = (.049 + u * .009) * sg, y = .006 + (w - .5) * .003 + u * .004; onFace(x, y, .0014 + sunk + (this.o.mask ? .0012 : 0), w ? skin : _c.copy(skin).lerp(shade, clamp(s.squint * 1.2, 0, 1)).clone()); });
    }
    // furrow between the brows
    const fr = _c.copy(skin).lerp(shade, clamp(s.crease * .9 + Math.max(0, -s.tilt) * .8, 0, 1)).clone(); for (const x0 of [-.004, .004]) this.sheet(1, 2, (u, w) => onFace(x0 + (u - .5) * .0018, .022 + w * .014, .0026 + sunk, fr));
    // mouth
    const W = .0238 * s.wide, blood = clamp(this.mouthBlood, 0, 1), lipC = lip.lerp(RED, blood * .7), y0 = -.0535, bend = u => (u * 2 - 1) ** 2, mid = u => 1 - bend(u), Yc = u => y0 + s.corner * .0075 * bend(u), Up = u => Yc(u) + (s.open * .0055 + s.grit * .003) * mid(u) ** .7, Lo = u => Yc(u) - (s.open * .021 + s.grit * .0034) * mid(u) ** .6, X = u => (u * 2 - 1) * W;
    this.sheet(N, 1, (u, w) => onFace(X(u), w ? Up(u) : Lo(u), .0028, GUM)); const teeth = _c.copy(TOOTH).lerp(RED, blood * .75).clone(), bite = Math.max(s.grit, clamp(s.open * 1.2, 0, 1) * .7);
    this.sheet(N, 1, (u, w) => { const a = Up(u), h = Math.min(.0062 * bite, (a - Lo(u)) * lerp(.55, .5, s.grit)); onFace(X(u) * .93, w ? a : a - h, .0034, teeth); }); this.sheet(N, 1, (u, w) => { const a = Lo(u), h = Math.min(.005 * bite, (Up(u) - a) * lerp(.25, .48, s.grit)); onFace(X(u) * .88, w ? a + h : a, .0033, teeth); });
    this.sheet(N, 3, (u, w) => { const a = Up(u); onFace(X(u) * (1 + w * .06), a + w * .0062 * (1 - bend(u) * .6), .0036 + .0032 * Math.sin(w * 3) * (1 - bend(u) * .7), w === 1 ? skin : lipC); }); this.sheet(N, 3, (u, w) => { const a = Lo(u); onFace(X(u) * (1 + w * .04), a - w * .0078 * (1 - bend(u) * .6), .0036 + .0042 * Math.sin(w * 3) * (1 - bend(u) * .7), w === 1 ? skin : lipC); });
    if (blood > .15) { const x0 = W * .7, run = .012 + blood * .035; this.sheet(1, 4, (u, w) => onFace(x0 + (u - .5) * .0055 * (1 - w * .5) + w * .003, Yc(.85) - .002 - w * run, .0046, RED)); } else this.sheet(1, 4, () => this.v(0, y0, faceZ(0, y0), skin));
    for (const d of this.dents) for (let i = 0; i < this.p.length; i += 3) { _g.set(this.p[i] - d.p.x, this.p[i + 1] - d.p.y, this.p[i + 2] - d.p.z); const l = _g.dot(d.d), q = _g.addScaledVector(d.d, -l).length(); if (d.hole && Math.hypot(q, l) < d.r * 1.35) { const a = .8 * clamp((1.35 - Math.hypot(q, l) / d.r) * 1.8, 0, 1); this.c[i] = lerp(this.c[i], .17, a); this.c[i + 1] = lerp(this.c[i + 1], .012, a); this.c[i + 2] = lerp(this.c[i + 2], .012, a); } if (q < d.r && l < d.r * 1.3 && l > -d.r) { const e = (1 - (q / d.r) ** 2) ** 2; this.p[i] += d.d.x * d.h * e; this.p[i + 1] += d.d.y * d.h * e; this.p[i + 2] += d.d.z * d.h * e; if (d.hole && q < d.r * .5) { const a = Math.min(1, (1 - q / d.r) * 1.5); this.c[i] = lerp(this.c[i], DEAD.r, a); this.c[i + 1] = lerp(this.c[i + 1], DEAD.g, a); this.c[i + 2] = lerp(this.c[i + 2], DEAD.b, a); } } }
    for (const b of this.blows) for (let i = 0; i < this.p.length; i += 3) { const f = squash(_g.set(this.p[i], this.p[i + 1], this.p[i + 2]), b); _g.addScaledVector(b.d, -.0052 * f); this.p[i] = _g.x; this.p[i + 1] = _g.y; this.p[i + 2] = _g.z; const a = clamp(f * 3, 0, 1) * clamp(1.5 - b.a * 1.3, 0, .92) * (b.red ? 1 : b.soft ? .12 : .55); this.c[i] = lerp(this.c[i], .16, a); this.c[i + 1] = lerp(this.c[i + 1], .01, a); this.c[i + 2] = lerp(this.c[i + 2], .01, a); }
    for (const b of this.cuts) sink(b, this.p);
  }
  // Part of the head has gone, and whatever of the face was on it
  lose(b) { this.cuts.push(b); this.key = ''; for (const e of ['R', 'L']) if (beyond(b, V(EYE[0] * (e === 'R' ? 1 : -1), EYE[1], EYE[2])) > -.012) this.gone[e] = true; if (beyond(b, V(0, -.053, -.08)) > -.03) this.mouthBlood = 1; }
  // The bone behind the face gave way
  caved(b) { this.blows.push(b); this.key = ''; for (const e of ['R', 'L']) { const x = EYE[0] * (e === 'R' ? 1 : -1), v = V(x, EYE[1], EYE[2]), f = squash(v, b); if (f > .55 && b.red) this.gone[e] = true; else this.swell[e] = Math.min(1, this.swell[e] + b.k * (b.soft ? .25 : .8)); } if (b.p.z < 0) this.mouthBlood = 1; }
  // Something struck the head at p (head space, unscaled) going along d
  struck(p, d, r, h, hole, blunt) {
    this.dents.push({ p: p.clone(), d: d.clone(), r, h, hole }); this.key = ''; for (const e of ['R', 'L']) { const x = EYE[0] * (e === 'R' ? 1 : -1), q = Math.hypot(p.x - x, p.y - EYE[1]); if (p.z > -.03) continue; if (hole && q < .012 + r * .4) this.gone[e] = true; else if (blunt && q < .05) this.swell[e] = Math.min(1, this.swell[e] + blunt * (1 - q / .06)); } if (p.z < -.03 && Math.hypot(p.x, p.y + .053) < .04) this.mouthBlood = Math.max(this.mouthBlood, .8);
  }

  // what: pain, fear, effort, daze 0..1, pale 0..1, plus alive and awake
  update(dt, w) {
    this.t += dt; this.wince = Math.max(0, this.wince - dt * 1.5); this.talk = Math.max(0, this.talk - dt * 1.8); const s = this.s, pain = clamp(w.pain * .85 + this.wince, 0, 1), T = { lid: 0, squint: 0, brow: 0, tilt: 0, open: 0, wide: 1, corner: 0, grit: 0, crease: 0, odd: 0 };
    if (!w.alive) Object.assign(T, { lid: .46, open: .42, wide: .93, corner: -.15, odd: .14, gx: .05, gy: .16 });
    else if (!w.awake) Object.assign(T, { lid: .86, open: .3, wide: .95, tilt: .15, corner: -.1, gx: 0, gy: .2 });
    else {
      if ((this.blink -= dt) < 0) this.blink = rand(1.6, 5); if ((this.gazeT -= dt) < 0) { this.gazeT = rand(.4, 2.4) * (1 - w.fear * .7); this.g = [rand(-.3, .3), rand(-.12, .12)]; }
      const gasp = w.fear * (.5 + .5 * Math.sin(this.t * 7)) * .3, moan = pain > .55 ? Math.max(0, Math.sin(this.t * 2.3)) * (pain - .5) : 0;
      T.lid = .15 + pain * .42 + this.wince * .4 - w.fear * .42 * (1 - pain) + w.daze * .4 + w.pale * .16; T.squint = .2 + pain * .7 + w.effort * .35; T.brow = w.fear * .8 * (1 - pain * .6) - pain * .55 - w.effort * .6; T.tilt = w.fear * .75 + pain * .8 - w.effort * .9; T.crease = clamp(pain * 1.1 + w.effort * .5, 0, 1);
      T.grit = clamp(pain * 1.15 + w.effort * .55 - this.talk - moan * 1.4 - w.fear * .3, 0, 1); T.open = clamp(this.talk * .95 + gasp + moan * 1.3 + w.daze * .25 + w.pale * .15, 0, 1); T.wide = 1 + pain * .3 + w.fear * .1 - this.talk * .12; T.corner = -.25 * (w.fear + pain) - pain * .4; T.odd = w.daze * .3;
      T.gx = this.g[0] * (1 + w.daze) + w.daze * Math.sin(this.t * 1.9) * .25; T.gy = this.g[1] + w.daze * .16; if (this.blink < .13) T.lid = 1;
    }
    T.pale = w.pale; const e = 1 - Math.exp(-dt * (w.alive ? 14 : 3)), fast = 1 - Math.exp(-dt * 34); for (const k in T) s[k] = lerp(s[k], T[k], k === 'lid' || k === 'gx' || k === 'gy' ? fast : k === 'pale' ? e * .2 : e);
    let key = ''; for (const k in s) key += Math.round(s[k] * 40) + ','; key += Math.round(this.mouthBlood * 10); if (key === this.key) return; this.key = key;
    this.p.length = this.c.length = 0; this.build(s); const g = this.geo; g.attributes.position.array.set(this.p); g.attributes.color.array.set(this.c); g.attributes.position.needsUpdate = g.attributes.color.needsUpdate = true; g.computeVertexNormals();
  }
}
