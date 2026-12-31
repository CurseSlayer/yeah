// The menu's gun bench and tailor: pick a gun, bolt parts on and see what they change; pick a body and what it wears.
import { GUNS, LONG, SIDE, HAND } from './items.js';
import { ATT, SLOTS, SLOT_NAME, options, clean, fit, bare } from './attach.js';
import { VESTS, HELMS } from './armor.js';
import { shape } from './character.js';
import { Air, ROUNDS, joules, flight, layers, deep } from './ballistics.js';
import { UNIFORMS } from './uniforms.js';
import { icon, shoot } from './icons.js';

const $ = id => document.getElementById(id), el = (t, o = {}, ...kids) => { const e = Object.assign(document.createElement(t), o); e.append(...kids); return e; };
const calm = new Air(), R = d => ROUNDS[d.load], fly = d => flight(R(d), d.speed, calm, 100), beats = d => [1, 2, 3].filter(i => { const v = VESTS[i]; return !layers(R(d), d.speed, [...(v.mm ? [{ mm: v.mm }] : []), { cloth: v.cloth }], 1).stop; }).length;
const STATS = [['Leaves at', d => d.speed / 950, d => Math.round(d.speed) + ' m/s'], ['Energy', d => (d.launch ? 1 : (d.J / 16000) ** .6), d => (d.launch ? d.what || 'blast' : Math.round(d.J).toLocaleString('en') + ' J')], ['At 100 m', d => (d.launch ? 0 : (joules(R(d), fly(d).v) * (d.pellets || 1) / 16000) ** .6), d => (d.launch ? d.taser ? 'out of reach' : 'as thrown' : `${Math.round(joules(R(d), fly(d).v) * (d.pellets || 1)).toLocaleString('en')} J, ${Math.round(fly(d).drop * 100)} cm low`)], ['Side wind', d => (d.launch ? 0 : fly(d).lag * 5 / .4), d => (d.launch ? d.taser ? 'none' : 'drifts' : `${Math.round(fly(d).lag * 500)} cm in 5 m/s`)], ['Hard steel', d => (d.launch ? +!d.what : d.pen / 19), d => (d.launch ? d.what ? 'no' : 'cars' : d.pen.toFixed(1) + ' mm')], ['Brick', d => (d.launch ? +!d.what : deep('brick', R(d), d.speed) / .4), d => (d.launch ? d.what ? 'no' : 'blast' : Math.round(deep('brick', R(d), d.speed) * 100) + ' cm')], ['Wood', d => (d.launch ? +!d.what : deep('wood', R(d), d.speed) / 1), d => (d.launch ? d.what ? 'no' : 'blast' : Math.round(deep('wood', R(d), d.speed) * 100) + ' cm')], ['Armour', d => (d.launch ? +!d.what : [.05, .3, .6, 1][beats(d)]), d => (d.launch ? d.what ? 'no' : 'heavy plates' : ['no vest', 'soft vests', 'plates', 'heavy plates'][beats(d)])], ['Rate of fire', d => d.rpm / 1100, d => d.rpm + ' a minute'], ['Kick', d => (d.kick ? (d.kick / 60) ** .7 : (d.recoil * 5 + d.climb) / 32), d => (d.kick ? d.kick.toFixed(d.kick < 10 ? 1 : 0) + ' J' : 'hard')], ['Noise', d => Math.min(1, (d.loud || 1) / 1.25), d => { const l = d.loud || 1; return l < .5 ? 'quiet' : l > 1.1 ? 'deafening' : 'loud'; }], ['Weight', d => d.weight / 11, d => d.weight.toFixed(1) + ' kg']];

export class Bench {
  constructor(game) {
    this.game = game; const f = this.f = $('form'), rack = (n, keys, name) => $('r-' + n).replaceChildren(...keys.map(k => { const i = Object.assign(new Image(160, 112), { alt: '' }); i.dataset.key = k; if (k === 0) i.style.visibility = 'hidden'; return el('label', {}, el('input', { type: 'radio', name: n, value: k }), i, el('span', { textContent: name(k) })); }));
    for (const [n, l] of [['gun', LONG], ['pistol', SIDE], ['melee', HAND]]) rack(n, l, k => GUNS[k].short); rack('vest', [0, 1, 2, 3], k => VESTS[k].name); rack('helm', [0, 1, 2, 3], k => HELMS[k].name); rack('uni', UNIFORMS.map((u, i) => i), k => UNIFORMS[k].name);
    f.addEventListener('input', e => { const n = e.target.name; if (n === 'gun' || n === 'pistol' || n === 'melee') this.show(e.target.value); if (['cm', 'build', 'vest', 'helm', 'uni'].includes(n)) this.body(n); });
    f.addEventListener('click', e => { const l = e.target.closest?.('#r-gun label,#r-pistol label,#r-melee label'); if (l) this.show(l.firstChild.value); }); // clicking the one already chosen brings it back to the bench
    $('reface').addEventListener('click', () => { game.opt.seed = 1 + (Math.random() * 1e6 | 0); this.body(); });
  }
  fill() { this.show(this.game.opt.gun, true); this.body('vest'); }
  page(n) { this.at = n; if (n === 'kitpage') { for (const i of document.querySelectorAll('#r-gun img,#r-pistol img,#r-melee img')) i.src ||= icon(this.game, 'gun', i.dataset.key); this.show(this.gun); } if (n === 'bodypage') { for (const s of ['vest', 'helm']) for (const i of document.querySelectorAll(`#r-${s} img`)) if (+i.dataset.key) i.src ||= icon(this.game, 'armor', s + i.dataset.key); for (const i of document.querySelectorAll('#r-uni img')) i.src ||= shoot(this.game, 'body', 0, { fig: { seed: 21, team: 0, cm: 186, build: 40, vest: 0, helm: 0, uni: +i.dataset.key }, w: 96, h: 112 }); this.body(); } }

  show(k, quiet) {
    if (!k || k === this.gun && this.drawn && !quiet && !this.dirty) return; const changed = k !== this.gun; this.gun = k; this.dirty = false; const o = this.game.opt, d = GUNS[k], att = d.melee ? null : clean(k, o.att[k] || bare(k)), t = att ? fit(k, att) : d;
    $('gunname').textContent = d.name; $('gunline').textContent = d.blurb; if (this.at !== 'kitpage') { this.drawn = false; return; } this.drawn = true; $('gunshot').src = shoot(this.game, 'gun', k, { att, w: 640, h: 260 });
    $('stats').replaceChildren(...(d.melee ? [] : [['Rounds', x => x.cap / 100, x => String(x.cap)], ...STATS]).flatMap(([n, v, s]) => { const b = el('b'); b.style.width = Math.min(100, Math.max(3, v(t) * 100)) + '%'; return [el('dt', { textContent: n }), el('dd', {}, el('i', {}, b)), el('dd', { className: 'n', textContent: s(t) })]; }));
    if (changed || !$('fits').children.length) { this.tip = el('p', { textContent: att && SLOTS.some(s => options(k, s).length > 1) ? 'Parts stay on this gun until you change them' : 'Nothing fits on this one' }); $('fits').replaceChildren(...(att ? SLOTS.filter(s => options(k, s).length > 1) : []).map(s => el('div', {}, el('h3', { textContent: SLOT_NAME[s] }), el('div', {}, ...options(k, s).map(v => { const b = el('button', { type: 'button', textContent: ATT[s][v].name, title: ATT[s][v].does }); b.dataset.slot = s; b.dataset.v = v; b.addEventListener('click', () => { const a = clean(k, o.att[k] || bare(k)); a[SLOTS.indexOf(s)] = v; o.att[k] = a; this.dirty = true; this.show(k); this.tip.textContent = `${ATT[s][v].name}. ${ATT[s][v].does}`; }); return b; })))), this.tip); }
    for (const b of $('fits').querySelectorAll('button')) b.setAttribute('aria-pressed', att[SLOTS.indexOf(b.dataset.slot)] === +b.dataset.v);
  }
  body(what) {
    const e = this.f.elements, n = k => +e[k].value, cm = n('cm'), build = n('build'), v = VESTS[n('vest')], h = HELMS[n('helm')], s = shape(cm, build), kg = v.kg + h.kg;
    $('bodyline').textContent = `${cm} cm, ${s.kg} kg. ${s.kg > 96 ? 'Hard to knock down and slow to bleed out, but slow on your feet' : s.kg < 72 ? 'Quick, hard to hit, and easily thrown about' : 'Nothing special either way'}`;
    if (what === 'vest' || what === 'helm') { const a = what === 'vest' ? v : h; $('armorline').textContent = `${a.does}.${a.hits ? ` ${a.mm ? `As strong as ${a.mm} mm of steel${a.cloth ? ', over woven aramid' : ''}` : `${a.cloth} kg of woven aramid to the square metre`}, and every hit wears it down.` : ''}${kg ? ` You carry ${kg.toFixed(1)} kg of armour, about ${Math.round(kg / s.kg * 52)}% slower.` : ''}`; }
    if (this.at !== 'bodypage' || this.busy) return; this.busy = true; requestAnimationFrame(() => { this.busy = false; $('portrait').src = shoot(this.game, 'body', 0, { fig: { seed: this.game.opt.seed, team: this.game.opt.side, cm: n('cm'), build: n('build'), vest: n('vest'), helm: n('helm'), uni: n('uni'), war: true }, w: 300, h: 460 }); });
  }
}
