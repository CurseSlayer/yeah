// Eyes. They open up over some seconds in the dark and close quickly in the light, so walking indoors from the sun looks dark at
// first, and coming out again looks white. How bright a place is, is how much of the sky can be seen from it. A bright flash in the
// dark spoils them for a while. The picture never flickers with gunfire: a muzzle flash only takes the night sight away, gradually.
import { V, STATIC, clamp, lerp } from './physics.js';
const UP = Array.from({ length: 7 }, (_, i) => { const a = i * 2.4, r = i ? .35 + .1 * i : 0; return V(Math.cos(a) * r, 1, Math.sin(a) * r).normalize(); });
export class Eyes {
  constructor(game) { this.game = game; this.reset(); }
  reset() { this.open = null; this.sky = 1; this.t = 0; this.ev = 1; this.glow = 0; this.want = 0; }
  flash(p, k) { // k: 1 for a grenade a few metres off
    const G = this.game; if (!this.on || !p || this.open === null) return; const to = V().subVectors(p, G.cam.position), d = to.length(), f = V(0, 0, -1).applyQuaternion(G.cam.quaternion).dot(to.divideScalar(d || 1)), dim = G.dark ? 1 : this.sky < .4 ? .45 : .06, e = k * dim * clamp(26 / (d * d + 6), 0, 2.4) * clamp(.25 + f, .12, 1.2) * (G.post.u.nv.value > .5 ? 1.8 : 1); this.want = Math.min(2.2, this.want + e); if (k > .5) this.glow = Math.min(.42, this.glow + e * .3);
  }
  get on() { return this.game.opt.eyes !== false && !!this.game.player && !this.game.fpv; }
  frame(dt) {
    const G = this.game, u = G.post.u; if (!this.on || !dt) { if (!this.on) { this.open = null; u.ev.value = 1; u.daz.value = 0; } return; }
    if ((this.t -= dt) <= 0) { this.t = .2; let n = 0; for (const d of UP) if (!G.phys.cast(G.cam.position, d, 40, STATIC)) n++; this.sky = lerp(this.sky, n / UP.length, this.open === null ? 1 : .6); }
    const L = Math.log2(.14 + .86 * this.sky); if (this.open === null) this.open = L; this.open = lerp(this.open, L, 1 - Math.exp(-dt / (L < this.open ? 4.5 : .8)));
    const f = Math.min(this.want, dt * 9); this.want -= f; this.open = Math.min(this.open + f, L + 2.6); this.glow *= Math.exp(-dt * 1.7);
    this.ev = 2 ** clamp((L - this.open) * .5, -1.2, 1.05); u.ev.value = this.ev; u.daz.value = this.glow;
  }
}
