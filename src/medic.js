// The body screen: heartbeat, vital signs, everything that is wrong, and the pouch to put it right with.
import { MED, MED_KEYS, ORGAN_KEYS, NAMES } from './health.js';
import { icon } from './icons.js';
import { VESTS, HELMS } from './armor.js';

const $ = id => document.getElementById(id), VITALS = ['blood', 'pulse', 'o2', 'press', 'pain', 'consc', 'sys', 'dia', 'rr', 'temp', 'brain', 'litres', 'fib'], SHOWN = { pulse: v => v.pulse, bp: v => `${v.sys}/${v.dia}`, o2: v => v.o2 + '%', rr: v => v.rr, litres: v => (v.litres / 10).toFixed(1) + ' L', temp: v => (v.temp / 10).toFixed(1) + '°', brain: v => v.brain + '%', consc: v => v.consc + '%', pain: v => v.pain + '%' };
const BAD = { bp: (v, a) => a.sys < 70 ? 2 : a.sys < 95 ? 1 : 0, rr: v => v < 7 || v > 34 ? 2 : v > 24 ? 1 : 0, litres: (v, a) => BAD.blood(a.blood), temp: v => v < 320 ? 2 : v < 350 ? 1 : 0, brain: v => v < 60 ? 2 : v < 97 ? 1 : 0, pulse: v => v < 45 || v > 150 ? 2 : v > 115 ? 1 : 0, blood: v => v < 55 ? 2 : v < 80 ? 1 : 0, o2: v => v < 70 ? 2 : v < 90 ? 1 : 0, pain: v => v > 75 ? 2 : v > 35 ? 1 : 0, consc: v => v < 40 ? 2 : v < 75 ? 1 : 0 };

export class Medic {
  constructor(game) { this.game = game; this.el = $('medic'); this.phase = 0; this.trace = []; }
  open(on) {
    const g = this.game, p = g.player; if (!!this.on === on || on && !p?.alive) return; this.on = on; this.el.hidden = !on; if (on) { $('shotnote').hidden = true; this.who = g.patient(p) || p; this.t = 0; this.key = null; this.trace.length = 0; if (!$('kit').children.length) this.build(); g.askVitals(this.who); } g.cursor(on);
  }
  build() {
    $('kit').replaceChildren(...[...MED_KEYS, 'cpr'].map(k => { const b = document.createElement('button'), n = document.createElement('b'), s = document.createElement('span'), c = document.createElement('i'); b.type = 'button'; b.dataset.med = k; n.textContent = MED[k].name; s.textContent = MED[k].does;
      const i = k === 'cpr' ? document.createElement('em') : new Image(160, 112); if (k !== 'cpr') { i.alt = ''; i.src = icon(this.game, 'med', k); } b.append(i, n, s, c); b.addEventListener('click', () => { const p = this.game.player; if (p?.aid) p.aid = null; if (p?.startAid(k, this.who)) this.game.audio.at('ui', p.eye, .6); }); return b; }));
  }
  frame(dt) {
    if (!this.on) return; const g = this.game, p = g.player, w = this.who; if (!p?.alive || !g.chars.includes(w) || w !== p && w.pos().distanceTo(p.pos()) > 2.8) return this.open(false);
    const seen = w.remote ? w.vit : { pack: w.body.pack(), report: w.body.report() }; if (w.remote && (this.ask = (this.ask || 0) - dt) <= 0) { this.ask = .5; g.askVitals(w); }
    const v = Object.fromEntries(VITALS.map((k, i) => [k, seen?.pack[i] ?? 0])); this.beat(dt, seen ? v.pulse : 0, v.press, v.fib); if ((this.t -= dt) > 0) return; this.t = .2;
    $('mname').textContent = w === p ? 'You' : w.name; for (const k in SHOWN) { const e = $('v-' + k); e.textContent = seen ? SHOWN[k](v) : '...'; e.className = seen ? 'k' + BAD[k](v[k], v) : ''; } this.organs(w.remote ? seen?.chart : w.body.chart());
    const rep = seen?.report || [], worn = [[VESTS, w.vest], [HELMS, w.helm]].filter(([, a]) => a.lv).map(([l, a]) => { const n = Math.ceil(a.hp); return [`${l[a.lv].name}: ${n ? `stops ${n} more` : 'used up'}`, n ? 3 : 1]; }), key = JSON.stringify([rep, worn, p.med, p.aid?.key, w.idx]); if (key === this.key) return; this.key = key;
    $('wrong').replaceChildren(...(rep.length ? rep : [[seen ? 'Nothing wrong' : 'Checking', 0]]).slice(0, 9).concat(worn).map(([t, k]) => { const l = document.createElement('li'); l.textContent = t; l.className = 'k' + (k | 0); return l; }));
    for (const b of $('kit').children) { const k = b.dataset.med, n = p.med[k]; b.lastChild.textContent = k === 'cpr' ? '' : n; b.disabled = k === 'cpr' ? w === p : !n; b.toggleAttribute('aria-current', p.aid?.key === k); }
  }
  // The figure: every organ in the colour of how it is doing
  organs(s) { if (s === this.drawn) return; this.drawn = s; const bad = []; ORGAN_KEYS.forEach((k, i) => { const n = s ? +s[i] : 9, e = $('g-' + k); if (n < 9) bad.push(`${NAMES[k]} ${Math.round(n / 9 * 100)}%`); e?.setAttribute('class', n > 8 ? '' : n > 5 ? 'hit' : n > 1 ? 'bad' : 'out'); }); $('organs').setAttribute('aria-label', bad.length ? 'Damaged: ' + bad.join(', ') : 'All organs whole'); }
  beat(dt, bpm, press, fib) { // one lead of an ECG, drawn right to left
    const c = $('ecg'), x = c.getContext('2d'), W = c.width, H = c.height, n = Math.max(1, Math.round(dt * 150)); for (let i = 0; i < n; i++) {
      this.phase = (this.phase + bpm / 60 / 150) % 1; const f = this.phase, b = (m, w, a) => a * Math.exp(-(((f - m) / w) ** 2)); this.trace.push(bpm < 12 && fib ? (Math.sin((this.fT = (this.fT || 0) + .23) + Math.sin(this.fT * .31) * 2) * .22 + Math.sin(this.fT * 1.7) * .1) * fib / 100 : bpm < 4 ? Math.sin(performance.now() * .003) * .01 : (b(.14, .03, .12) - b(.235, .01, .14) + b(.26, .012, 1) - b(.29, .012, .26) + b(.5, .05, .2)) * (.35 + press / 150) + (Math.random() - .5) * .015); }
    while (this.trace.length > W / 2) this.trace.shift(); x.fillStyle = '#050907'; x.fillRect(0, 0, W, H); x.strokeStyle = '#1b2a22'; x.beginPath(); for (let i = 20; i < W; i += 40) { x.moveTo(i, 0); x.lineTo(i, H); } for (let i = 15; i < H; i += 40) { x.moveTo(0, i); x.lineTo(W, i); } x.stroke();
    x.strokeStyle = bpm < 4 ? '#ff7a66' : '#9dff8a'; x.lineWidth = 2; x.beginPath(); this.trace.forEach((v, i) => x.lineTo(W - (this.trace.length - i) * 2, H * .72 - v * H * .58)); x.stroke();
  }
}
