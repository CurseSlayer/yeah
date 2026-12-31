// Recorded sounds from sounds/ (all public domain, see sounds/CREDITS.md). What has no recording, or has not loaded yet, is synthesised.
import { rand, clamp } from './physics.js';

const LOUD = new Set(['rifle', 'carbine', 'heavy', 'lmg', 'smg', 'shotgun', 'pistol', 'magnum', 'boom', 'battle', 'bullpup', 'light', 'autoshot', 'big', 'lever', 'drum', 'handcannon', 'tiny', 'supr', 'thump', 'rocket', 'mortar', 'far', 'incoming']);

// name: [how many takes, volume]. The file for take 2 of rifle is sounds/rifle-2.mp3
export const CLIPS = {
  drone: [1, .5], engine: [1, .9], rain: [1, .5], rocket: [1, 1], mortar: [2, 1.2], crash: [2, 1], cardoor: [1, .7], lighter: [1, .8], hiss: [1, .6], far: [1, 1],
  rifle: [4, 0.95], lmg: [3, 1], carbine: [3, 0.95], heavy: [3, 1.15], pistol: [4, 0.8], magnum: [2, 1.05], boom: [2, 1.8], dry: [2, 0.5], magout: [2, 0.55],
  magin: [2, 0.6], boltback: [1, 0.5], boltfwd: [1, 0.55], shellin: [2, 0.45], case: [3, 0.35], step: [6, 0.45], thud: [3, 0.8], fall: [2, 0.9], punch: [3, 0.9],
  doorkick: [3, 1.1], creak: [2, 0.12], ping: [3, 0.45], crack: [3, 0.6], thunk: [3, 0.7], glass: [2, 0.9], gore: [3, 0.9], bone: [2, 0.9], pickup: [2, 0.35],
  cloth: [2, 0.3], tape: [1, 0.5], pin: [1, 0.5], ui: [1, 0.35], pain: [6, 0.7], death: [4, 0.8], smg: [5, 0.75], shotgun: [4, 1.2], supp: [2, 0.3],
  battle: [3, 1.05], bullpup: [2, 0.9], light: [2, 0.6], autoshot: [2, 1.2], big: [2, 1.5], lever: [2, 1], drum: [3, 0.75], handcannon: [2, 1.1], tiny: [2, 0.4], supr: [2, 0.42], thump: [2, 1], splash: [4, .5]
};

export class Audio {
  constructor() { this.on = false; this.vol = .7; this.last = {}; this.pos = { x: 0, y: 0, z: 0 }; this.right = { x: 1, z: 0 }; }
  start() {
    if (this.ctx) { this.ctx.resume?.(); return; }
    const AC = window.AudioContext || window.webkitAudioContext; if (!AC) return;
    const c = this.ctx = new AC(), comp = c.createDynamicsCompressor(); comp.threshold.value = -14; comp.ratio.value = 6; this.master = c.createGain(); this.master.gain.value = this.vol; this.ear = c.createBiquadFilter(); this.ear.type = 'lowpass'; this.ear.frequency.value = 20000; this.master.connect(this.ear).connect(comp); comp.connect(c.destination);
    const n = c.sampleRate * 2, b = this.noiseB = c.createBuffer(1, n, c.sampleRate), d = b.getChannelData(0); for (let i = 0; i < n; i++) d[i] = Math.random() * 2 - 1;
    const r = c.createConvolver(), ib = c.createBuffer(2, c.sampleRate * 1.3, c.sampleRate); for (let k = 0; k < 2; k++) { const x = ib.getChannelData(k); for (let i = 0; i < x.length; i++) x[i] = (Math.random() * 2 - 1) * Math.pow(1 - i / x.length, 3.2); } r.buffer = ib; this.rev = c.createGain(); this.rev.gain.value = .22; this.rev.connect(r); r.connect(this.master);
    const w = c.createBufferSource(), wf = c.createBiquadFilter(), wg = c.createGain(); w.buffer = b; w.loop = true; wf.type = 'lowpass'; wf.frequency.value = 260; wg.gain.value = .035; w.connect(wf).connect(wg).connect(this.master); w.start();
    this.on = true; this.ready = this.load();
  }
  async load() {
    this.clips = {}; const jobs = [];
    for (const [name, [n]] of Object.entries(CLIPS)) for (let i = 1; i <= n; i++) jobs.push([name, i]);
    const next = async () => { for (let j; (j = jobs.shift());) try { const r = await fetch(`sounds/${j[0]}-${j[1]}.mp3`); if (!r.ok) throw new Error(r.status); const b = await this.ctx.decodeAudioData(await r.arrayBuffer()), d = b.getChannelData(0); let pk = 0, i = 0; for (const v of d) pk = Math.max(pk, Math.abs(v)); while (i < d.length && Math.abs(d[i]) < pk * .06) i++; b.lead = Math.max(0, i / b.sampleRate - .002); (this.clips[j[0]] ||= []).push(b); } catch (e) { (this.missing ||= []).push(j.join('-')); } }; // MP3 adds a little silence in front, which would make guns feel late
    await Promise.all(Array.from({ length: 6 }, next));
  }
  sample(name, o, t, rate = 1) {
    const l = this.clips?.[name]; if (!l?.length) return false; let i = Math.floor(Math.random() * l.length); if (l.length > 1 && l[i] === this.prev?.[name]) i = (i + 1) % l.length; (this.prev ||= {})[name] = l[i];
    const c = this.ctx, s = c.createBufferSource(), g = c.createGain(); s.buffer = l[i]; s.playbackRate.value = rate * rand(.96, 1.04) * this.speed(); g.gain.value = CLIPS[name][1]; s.connect(g).connect(o); s.start(t, l[i].lead); return true;
  }
  // Everything drops in pitch while time runs slowly
  speed() { return clamp(.42 + .58 * Math.sqrt(this.game?.cine?.k ?? 1), .42, 1); }
  // How clearly the listener still hears: 1 is normal, 0 is nearly unconscious
  // A drone's motors: one steady voice for each, moved about instead of played again
  hum(key, gain, rate = 1) {
    const L = this.hums ||= new Map(); let h = L.get(key); if (!gain) { if (h) { h.g.gain.setTargetAtTime(0, this.ctx.currentTime, .06); setTimeout(() => { for (const o of h.o) o.stop(); h.pan.disconnect(); }, 400); L.delete(key); } return; } if (!this.on || this.ctx.state !== 'running') return; const c = this.ctx, t = c.currentTime;
    if (!h) { const g = c.createGain(), pan = c.createStereoPanner(), lp = c.createBiquadFilter(), o = []; g.gain.value = 0; lp.type = 'lowpass'; lp.connect(g).connect(pan).connect(this.master); const nm = key.engine ? 'engine' : 'drone', clip = this.clips?.[nm]?.[0]; if (clip) { const s = c.createBufferSource(); s.buffer = clip; s.loop = true; s.loopStart = clip.lead + .05; s.loopEnd = s.loopStart + (key.engine ? 4.6 : 2.4); const k = c.createGain(); k.gain.value = CLIPS[nm][1]; s.connect(k).connect(lp); s.start(t, clip.lead); o.push(s); } else for (const [f, a] of key.engine ? [[42, .16], [63, .1], [85, .08], [128, .03]] : [[176, .1], [183, .09], [362, .06], [741, .03]]) { const s = c.createOscillator(), k = c.createGain(); s.type = 'sawtooth'; s.frequency.value = f; k.gain.value = a; s.connect(k).connect(lp); s.start(); s.f0 = f; o.push(s); } L.set(key, h = { g, pan, lp, o }); }
    const p = key.p, dx = p.x - this.pos.x, dz = p.z - this.pos.z, d = Math.hypot(dx, p.y - this.pos.y, dz); h.g.gain.setTargetAtTime(gain * .5 / (1 + d * .16), t, .08); h.lp.frequency.setTargetAtTime(clamp(9000 / (1 + d * .08), 500, 9000), t, .1); h.pan.pan.setTargetAtTime(clamp((dx * this.right.x + dz * this.right.z) / (d + 1) * .85, -1, 1), t, .06); for (const s of h.o) if (s.f0) s.frequency.setTargetAtTime(s.f0 * rate, t, .08); else s.playbackRate.setTargetAtTime(rate, t, .08);
  }
  // Rain on everything around: a bed under all else, duller under a roof
  rain(level, roof = 0) {
    if (!this.on || !level && !this.bed) return; const c = this.ctx, clip = this.clips?.rain?.[0]; if (!this.bed && clip) { const s = c.createBufferSource(), g = c.createGain(), f = c.createBiquadFilter(); s.buffer = clip; s.loop = true; s.loopStart = .1; s.loopEnd = clip.duration - .15; f.type = 'lowpass'; g.gain.value = 0; s.connect(f).connect(g).connect(this.master); s.start(0, .1); this.bed = { g, f }; }
    if (this.bed) { this.bed.g.gain.setTargetAtTime(level * CLIPS.rain[1] * (1 - roof * .45), c.currentTime, .4); this.bed.f.frequency.setTargetAtTime(9000 - roof * 7800, c.currentTime, .3); }
  }
  muffle(k) { if (this.ear) this.ear.frequency.setTargetAtTime(260 * Math.pow(77, clamp(k, 0, 1)), this.ctx.currentTime, .15); }
  setVol(v) { this.vol = v; if (this.master) this.master.gain.value = v; }
  listen(p, r) { this.pos = p; this.right = r; }
  noise(out, t, dur, freq, q, gain, type = 'bandpass', end) { const c = this.ctx, s = c.createBufferSource(), f = c.createBiquadFilter(), g = c.createGain(); s.buffer = this.noiseB; f.type = type; f.frequency.setValueAtTime(freq, t); if (end) f.frequency.exponentialRampToValueAtTime(end, t + dur); f.Q.value = q; g.gain.setValueAtTime(gain, t); g.gain.exponentialRampToValueAtTime(.0008, t + dur); s.connect(f).connect(g).connect(out); s.start(t, Math.random() * 1.5, dur + .02); }
  tone(out, t, dur, f0, f1, gain, type = 'sine') { const c = this.ctx, o = c.createOscillator(), g = c.createGain(); o.type = type; o.frequency.setValueAtTime(f0, t); o.frequency.exponentialRampToValueAtTime(Math.max(20, f1), t + dur); g.gain.setValueAtTime(gain, t); g.gain.exponentialRampToValueAtTime(.0008, t + dur); o.connect(g).connect(out); o.start(t); o.stop(t + dur + .02); }
  ringing(k) { if (!this.on || this.ctx.state !== 'running') return; const t = this.ctx.currentTime; if (t < (this.ringT || 0)) return; this.ringT = t + 1.1; this.tone(this.master, t, 1.7, 4180, 4160, .011 * k); }
  at(name, p, gain = 1, opt = 0) {
    this.tap?.(name, p, gain, opt);
    if (!this.on || this.ctx.state !== 'running') return; const c = this.ctx, t = c.currentTime;
    const loud = LOUD.has(name);
    if (!loud && t - (this.last[name] || 0) < .025) return; this.last[name] = t;
    const dx = p.x - this.pos.x, dy = p.y - this.pos.y, dz = p.z - this.pos.z, d = Math.hypot(dx, dy, dz); const att = 1 / (1 + d * (loud ? .09 : .4)); if (att * gain < .015) return;
    const g = c.createGain(), pan = c.createStereoPanner(), lp = c.createBiquadFilter(); g.gain.value = gain * att; lp.type = 'lowpass'; lp.frequency.value = clamp(19000 / (1 + d * .09), 700, 19000); pan.pan.value = clamp((dx * this.right.x + dz * this.right.z) / (d + 1) * .85, -1, 1); g.connect(lp).connect(pan); pan.connect(this.master); if (loud || gain > .45) pan.connect(this.rev);
    const late = d > 9 ? Math.min(2.4, d / (this.c || 343)) : 0; this.play(name, g, t + late, opt); setTimeout(() => pan.disconnect(), 3000 + late * 1000); // sound takes its time
  }
  play(n, o, t, opt) {
    if (n === 'voice' ? this.sample(opt.kind, o, t, .75 + (opt.pitch || 1) * .25) : this.sample(n, o, t, (n === 'lmg' ? .93 : 1) * (opt?.rate || 1))) return;
    const N = (...a) => this.noise(o, ...a), T = (...a) => this.tone(o, ...a), r = rand(.92, 1.08);
    const shot = (body, crack, len, g) => { N(t, .025, 5200 * r, .5, g * 1.3, 'highpass'); N(t, len, crack * r, .6, g * 1.5, 'lowpass', 160); T(t, .12, body * r, 42, g * 1.4); N(t + .02, len * 2.6, 700, .4, g * .28, 'lowpass', 120); };
    switch (n) {
      case 'rifle': shot(165, 3600, .17, 1); break; case 'smg': shot(200, 3000, .1, .75); break; case 'carbine': shot(190, 4200, .15, .95); break; case 'heavy': shot(120, 3100, .28, 1.25); break; case 'lmg': shot(140, 3000, .2, 1.1); break; case 'magnum': shot(150, 2900, .2, 1.1); break; case 'supp': N(t, .05, 1500 * r, .8, .45, 'lowpass', 300); T(t, .05, 190, 80, .3); N(t + .03, .03, 2700, 5, .25); break; case 'pistol': shot(230, 3300, .12, .85); break; case 'shotgun': shot(110, 2400, .3, 1.35); break;
      case 'boom': N(t, 1.6, 900, .4, 2.6, 'lowpass', 50); T(t, .7, 90, 24, 2.4); N(t, .06, 3000, .4, 2, 'highpass'); break;
      case 'dry': N(t, .02, 3500, 6, .6); T(t, .02, 1900, 900, .15, 'square'); break;
      case 'magout': N(t, .05, 1700, 4, .7); N(t + .05, .05, 900, 3, .6); break; case 'magin': N(t, .04, 1300, 4, .8); N(t + .07, .05, 2400, 6, .9); T(t + .07, .04, 420, 200, .3, 'triangle'); break; case 'shellin': N(t, .05, 1900, 6, .7); N(t + .05, .03, 3100, 6, .5); break;
      case 'boltback': N(t, .06, 2600, 5, .8); T(t, .05, 700, 300, .15, 'triangle'); break; case 'boltfwd': N(t, .05, 1900, 4, 1); T(t, .05, 520, 190, .35, 'triangle'); break;
      case 'case': T(t, .09, 5200 * r, 4300, .16); T(t, .06, 7600 * r, 7000, .08); break; case 'step': N(t, .07, 420 * r, 1.2, .55, 'lowpass', 90); N(t, .035, 2100 * r, 1.2, .14); break;
      case 'thud': case 'fall': T(t, .14, 105 * r, 38, .9); N(t, .13, 500, .7, .6, 'lowpass', 80); break; case 'punch': N(t, .07, 900 * r, 1, 1, 'lowpass', 200); T(t, .1, 160, 50, .9); break; case 'ball': T(t, .13, 210 * r, 88, .8); N(t, .03, 1100, 1.5, .35); break;
      case 'doorkick': T(t, .25, 130, 34, 1.4); N(t, .2, 1200, .6, 1.2, 'lowpass', 120); N(t + .05, .14, 2600, 2, .4); break; case 'creak': T(t, .22, rand(300, 480), rand(240, 520), .06, 'sawtooth'); break;
      case 'ping': T(t, .25, 2900 * r, 2300, .2); T(t, .16, 4300 * r, 4100, .12); N(t, .03, 4000, 2, .4); break; case 'crack': N(t, .06, 2300 * r, 1, .8); N(t, .12, 700, 1, .4, 'lowpass'); break; case 'thunk': N(t, .07, 620 * r, 2.5, 1); T(t, .06, 240, 110, .4); break; case 'incoming': T(t, 1.45, 1900 * r, 520, .5, 'sine'); T(t, 1.45, 1930 * r, 560, .3, 'triangle'); N(t, 1.5, 1500, 3, .5, 'bandpass', 500); break; case 'zing': T(t, .4, 3400 * r, 900, .16, 'triangle'); break;
      case 'glass': for (let i = 0; i < 9; i++) T(t + rand(.3), rand(.05, .2), rand(2500, 7500), rand(2000, 6000), .16, 'triangle'); N(t, .2, 5200, 1, 1, 'highpass'); break;
      case 'gore': N(t, .2, 620, 1.4, 1.4, 'lowpass', 140); N(t + .03, .12, 1500, 3, .7); T(t, .1, 180, 60, .7); break; case 'bone': N(t, .025, 1900, 4, 1.5); N(t + .035, .03, 1100, 4, 1.2); T(t, .07, 260, 80, .7); break; case 'drip': T(t, .05, rand(700, 1200), 380, .14); break;
      case 'cloth': case 'pickup': N(t, .13, 1500 * r, .7, .28); if (n === 'pickup') N(t + .05, .03, 2700, 5, .4); break; case 'tape': N(t, .3, 3200, 1.5, .4, 'bandpass', 5000); break; case 'whoosh': N(t, .22, 500, 1.1, .6, 'bandpass', 1500); break; case 'pin': T(t, .1, 5200, 4600, .2); N(t, .02, 4200, 5, .5); break;
      case 'whistle': for (const k of [0, .24]) { T(t + k, .2, 2350, 2300, .25, 'triangle'); N(t + k, .2, 2350, 20, .8); } break; case 'goal': [523, 659, 784, 1047].forEach((f, i) => T(t + i * .09, .3, f, f, .16, 'triangle')); break; case 'ui': N(t, .03, 2300, 3, .5); break; case 'stamp': T(t, .12, 120, 40, 1.2); N(t, .09, 900, 1, 1, 'lowpass'); break;
      case 'heart': T(t, .13, 62, 34, 1.3); T(t + .17, .11, 54, 30, .8); break; case 'hum': T(t, .16, 190 * r, 230, .12, 'triangle'); break; case 'sting': for (let i = 0; i < 62; i++) { const u = t + i * .054; N(u, .009, 4200, 1.6, .5); T(u, .007, 1900, 700, .16, 'square'); } break; case 'freeze': T(t, .18, 900, 1500, .2, 'triangle'); T(t + .06, .14, 1300, 1900, .12); break; case 'hiss': N(t, .7, 3800, .8, .5, 'highpass'); break;
      case 'snap': N(t, .012, 6500 * r, .6, 1.9, 'highpass'); N(t + .004, .09, 3400 * r, .8, .5, 'bandpass', 900); N(t + .03, .2, 1500, .6, .16, 'bandpass', 500); break; case 'buzz': N(t, .1, 900, 2, .2); break;
      case 'voice': this.speak(o, t, opt); break; default: if (LOUD.has(n)) shot(150, 3200, .2, 1); break;
    }
  }
  // Mumbled formant voices: enough to read as a shout, a grunt or a last word
  speak(o, t, { kind, pitch = 1 }) {
    const c = this.ctx, F = { a: [800, 1200], o: [480, 850], e: [520, 1850], u: [330, 780] };
    const pat = { pain: [['a', .2, 1.35, .9]], death: [['a', .28, 1.3, .9], ['o', .5, .95, .45]], shout: [['e', .1, 1.15, 1], ['a', .13, 1.3, 1], ['o', .2, 1.05, .85]], contact: [['o', .09, 1.2, 1], ['e', .16, 1.35, .9]], move: [['a', .1, 1.2, 1.1], ['o', .18, 1.3, 1]], back: [['a', .12, 1.35, 1.2], ['a', .22, 1.2, .9]], nade: [['e', .1, 1.4, 1.3], ['a', .1, 1.4, 1.2], ['a', .26, 1.45, 1]], yield: [['o', .13, 1.4, 1.2], ['e', .13, 1.3, 1.1], ['a', .2, 1.15, .8]], gasp: [['u', .5, .55, .7], ['a', .3, .6, .42]], calm: [['u', .12, 1, .95], ['e', .12, 1.05, .95], ['a', .2, .95, .8]] }[kind] || [['a', .2, 1, .9]];
    for (const [v, d, p0, p1] of pat) {
      const s = c.createOscillator(), g = c.createGain(); s.type = 'sawtooth'; s.frequency.setValueAtTime(128 * pitch * p0, t); s.frequency.linearRampToValueAtTime(128 * pitch * p1, t + d); g.gain.setValueAtTime(.001, t); g.gain.linearRampToValueAtTime(1, t + .02); g.gain.setValueAtTime(1, t + d * .6); g.gain.linearRampToValueAtTime(.001, t + d);
      F[v].forEach((f, i) => { const b = c.createBiquadFilter(); b.type = 'bandpass'; b.frequency.value = f * (.9 + pitch * .1); b.Q.value = 7; const k = c.createGain(); k.gain.value = i ? .6 : 1.2; s.connect(b).connect(k).connect(g); }); g.connect(o); s.start(t); s.stop(t + d + .02); this.noise(o, t, d, 2400, .7, .07); t += d * .92;
    }
  }
}
