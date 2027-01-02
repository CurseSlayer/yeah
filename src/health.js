// What goes on inside a body: organs, vessels and bones that bullets really have to pass through, and a heart, two lungs and a brain that
// go on working until they cannot. There is one way to die: the brain goes too long without oxygen, or is destroyed. Everything else, a
// stopped heart, an empty vein, a broken neck, only leads there, and most of it can be turned back on the way.
// Units are real (millilitres, mmHg, litres a minute, degrees), but the clock inside a body runs about six times as fast as in life.
import { V, clamp, lerp, rand } from './physics.js';
import { saturation } from './ballistics.js';

// Upright capsules in each part's own frame (forward is -Z): [id, kind, x, y, z, radius, half height]
export const ORGANS = {
  head: [['brain', 'organ', 0, .055, .006, .068, .012], ['stem', 'organ', 0, -.035, .022, .014, .022], ['eyeR', 'organ', .032, .008, -.082, .014, 0], ['eyeL', 'organ', -.032, .008, -.082, .014, 0], ['trachea', 'organ', 0, -.127, -.032, .014, .052], ['carotid', 'artery', .034, -.125, -.008, .011, .05], ['carotid', 'artery', -.034, -.125, -.008, .011, .05], ['jugular', 'vein', .046, -.125, -.014, .009, .045], ['jugular', 'vein', -.046, -.125, -.014, .009, .045], ['neck', 'spine', 0, -.12, .032, .018, .06]],
  chest: [['heart', 'organ', -.022, .03, -.03, .042, .012], ['lungR', 'organ', .078, .035, 0, .06, .06], ['lungL', 'organ', -.085, .04, 0, .054, .055], ['diaph', 'sheet', 0, -.075, 0, .12, .009], ['liver', 'organ', .055, -.13, -.015, .056, .01], ['stomach', 'organ', -.05, -.135, -.035, .042, .01], ['spleen', 'organ', -.105, -.12, .03, .028, .012], ['kidneyR', 'organ', .052, -.165, .052, .024, .018], ['kidneyL', 'organ', -.052, -.158, .052, .024, .018], ['aorta', 'artery', -.008, -.06, .032, .013, .13], ['cava', 'vein', .014, -.06, .026, .012, .13], ['subclav', 'artery', .085, .145, -.012, .012, .008], ['subclav', 'artery', -.085, .145, -.012, .012, .008], ['back', 'spine', 0, 0, .072, .017, .19]],
  pelvis: [['guts', 'organ', 0, .045, -.03, .08, .018], ['bladder', 'organ', 0, -.055, -.045, .034, .004], ['iliac', 'artery', .05, -.02, -.01, .011, .05], ['iliac', 'artery', -.05, -.02, -.01, .011, .05], ['back', 'spine', 0, .06, .062, .018, .05]],
};
for (const [s, k] of [['R', 1], ['L', -1]]) {
  ORGANS['uarm' + s] = [['bone', 'bone', 0, 0, 0, .017, .12], ['brachial', 'artery', -.024 * k, .02, 0, .009, .11]];
  ORGANS['farm' + s] = [['bone', 'bone', 0, 0, 0, .019, .11], ['radial', 'artery', -.014 * k, 0, -.012, .006, .1]];
  ORGANS['hand' + s] = [['bone', 'bone', 0, .01, 0, .022, .03]];
  ORGANS['thigh' + s] = [['bone', 'bone', 0, 0, 0, .021, .17], ['femoral', 'artery', -.03 * k, .06, -.022, .012, .13]];
  ORGANS['shin' + s] = [['bone', 'bone', 0, 0, -.01, .021, .17], ['tibial', 'artery', -.012 * k, 0, .018, .007, .15]];
  ORGANS['foot' + s] = [['bone', 'bone', 0, 0, 0, .03, .01]];
}
export const NAMES = { brain: 'Brain', stem: 'Brainstem', heart: 'Heart', lungR: 'Right lung', lungL: 'Left lung', liver: 'Liver', stomach: 'Stomach', spleen: 'Spleen', kidneyR: 'Right kidney', kidneyL: 'Left kidney', diaph: 'Diaphragm', guts: 'Intestines', bladder: 'Bladder', eyeR: 'Right eye', eyeL: 'Left eye', trachea: 'Windpipe', neck: 'Neck', back: 'Spine' };
export const ORGAN_KEYS = ['brain', 'stem', 'eyeR', 'eyeL', 'trachea', 'heart', 'lungR', 'lungL', 'diaph', 'liver', 'stomach', 'spleen', 'kidneyR', 'kidneyL', 'guts', 'bladder'];
// Blood lost at full pressure, percent of all there is each second. The first is out of the wound, the second into the belly or chest
const FLOW = { carotid: 3.4, jugular: 1.3, subclav: 2.6, aorta: 5, cava: 2.6, iliac: 2.8, brachial: 1.7, radial: .8, femoral: 2.9, tibial: .9 };

const SEEP = { heart: 1.1, lungR: .5, lungL: .5, liver: 1.15, spleen: 1.35, kidneyR: .8, kidneyL: .8, stomach: .35, guts: .45, bladder: .12 }, FRAIL = { heart: .85, trachea: .9, stem: 1.3, eyeR: 3, eyeL: 3, lungR: .55, lungL: .55, spleen: .9, kidneyR: .8, kidneyL: .8, diaph: .7 };

// What a medic's pouch can hold: seconds to use, how many you start with
export const MED = {
  bandage: { name: 'Bandage', t: 2.6, n: 5, does: 'Closes a wound. An open artery needs two' },
  tourniquet: { name: 'Tourniquet', t: 2.2, n: 2, does: 'Stops all bleeding from one arm or leg' },
  splint: { name: 'Splint', t: 4, n: 1, does: 'Makes a broken arm or leg usable' },
  needle: { name: 'Chest needle', t: 2.4, n: 1, does: 'Lets trapped air out of a collapsed lung, or blood out from round the heart' },
  clot: { name: 'Clotting shot', t: 1.8, n: 1, does: 'Slows bleeding inside the body' },
  blood: { name: 'Blood bag', t: 4.5, n: 1, does: 'A litre and a half of blood, warm' },
  pills: { name: 'Painkillers', t: 1.4, n: 1, does: 'Dulls pain for a few minutes' },
  morphine: { name: 'Morphine', t: 1.6, n: 1, does: 'Kills pain. Two doses stop your breathing' },
  adrenaline: { name: 'Adrenaline', t: 1.6, n: 1, does: 'Wakes people up and can restart a heart' },
  cpr: { name: 'CPR', t: 3, n: Infinity, does: 'Keeps blood moving in someone whose heart has stopped' },
};
export const MED_KEYS = Object.keys(MED).filter(k => k !== 'cpr');
export const limbOf = part => /arm|hand/.test(part) ? 'arm' + part.slice(-1) : /thigh|shin|foot/.test(part) ? 'leg' + part.slice(-1) : null;

const _s = V(), _d = V();
// Everything a bullet's path runs through, in the unscaled frame of one body part
export function pierced(part, from, dir, depth, wide) {
  const out = []; for (const o of ORGANS[part] || []) {
    if (o[1] === 'sheet') { const y0 = from.y - dir.y * .02, y1 = from.y + dir.y * depth, t = (o[3] - from.y) / (dir.y || 1e-6); if ((y0 - o[3]) * (y1 - o[3]) < 0 && Math.hypot(from.x + dir.x * t, from.z + dir.z * t) < o[5] || Math.min(Math.abs(y0 - o[3]), Math.abs(y1 - o[3])) < o[6]) out.push({ id: o[0], kind: 'organ', graze: .3, t: clamp(t / depth, 0, 1), n: ORGANS[part].indexOf(o) }); continue; }
    let best = 9, bt = 0; for (let i = 0; i <= 24; i++) { _s.copy(from).addScaledVector(dir, -.02 + depth * i / 24); _d.set(_s.x - o[2], _s.y - clamp(_s.y, o[3] - o[6], o[3] + o[6]), _s.z - o[4]); const l = _d.length(); if (l < best) { best = l; bt = i / 24; } }
    if (best < o[5] + wide) out.push({ id: o[0], kind: o[1], graze: clamp((best - o[5] * .55) / (o[5] * .45 + wide), 0, 1), t: bt, n: ORGANS[part].indexOf(o) }); // t: how far along, n: which one
  } return out;
}

export class Health {
  constructor(c) {
    Object.assign(this, { c, blood: 100, pulse: 74, press: 1, o2: 98, breath: 1, pain: 0, ache: 0, adren: 0, scald: 0, dart: 0, dope: 0, shock: 0, conc: 0, consc: 1, awake: true, arrest: false, cpr: 0, faint: 0, outT: 0, morph: 0, pills: 0, drip: 0, inner: 0, airR: 0, airL: 0, holeR: 0, holeL: 0, para: 0, tq: {}, splint: {}, bits: '',
      map: 93, sv: 75, sys: 120, dia: 79, rr: 14, co2: 40, lac: 1, ph: 7.4, temp: 37, icp: 10, swell: 0, tamp: 0, sac: 0, ribs: 0, clotK: 1, txa: 0, lowT: 0, cut: false, perf: 1, deaf: 0, wetT: 0 }); // sac: blood round the heart, ml. swell: pressure building up in the skull
    this.organs = Object.fromEntries(ORGAN_KEYS.map(k => [k, 1])); this.full = 70 * (c.kg || 84); // seventy millilitres of blood for every kilo
  }
  get felt() { return this.pain * (1 - Math.min(.92, this.morph * .9)) * (1 - this.pills * .5) * (1 - this.adren * .35); }
  get litres() { return this.full * this.blood / 1e5; }
  get lungs() { const o = this.organs; return (o.lungR * (1 - this.airR) + o.lungL * (1 - this.airL)) / 2; }

  // One bullet, fragment or blade. most: joules a centimetre at its worst, which bruises things it never touched. Returns how hard the
  // outside of that part bleeds, and whether an artery went.
  strike(part, from, dir, dmg, depth, most = 0) {
    const c = this.c, o = this.organs, hits = pierced(part, from, dir, depth, .002 + dmg * .00008 + Math.min(.022, most * .00013)), k = clamp(dmg / 46, .15, 2.4); let jet = 0;
    this.adren = Math.min(1, this.adren + .3 + dmg * .004); this.pain = Math.min(2, this.pain + .08 + dmg * (limbOf(part) ? .006 : .0105)); if (part === 'chest') this.rib(dmg / 90);
    for (const h of hits) {
      const f = k * (1 - h.graze * .6); h.hurt = clamp(f * (h.kind === 'organ' ? h.id === 'brain' ? 1.7 : FRAIL[h.id] || .6 : 1), 0, 1);
      if (h.kind === 'artery' || h.kind === 'vein') { if (Math.random() > h.graze * .6) { if (h.id === 'aorta' || h.id === 'cava') this.inner += FLOW[h.id] * f; else jet = Math.max(jet, FLOW[h.id] * clamp(f + .35, .5, 1.1)); } }
      else if (h.kind === 'bone') { if (dmg > 15 && Math.random() < f * 1.8) c.snap(limbOf(part)); else this.pain += .12; }
      else if (h.kind === 'spine') { if (Math.random() < f * 1.15) this.cord(h.id === 'neck' ? 2 : 1); }
      else if (h.id === 'brain') this.brain(f * 1.7);
      else {
        o[h.id] = Math.max(0, o[h.id] - f * (FRAIL[h.id] || .6)); this.pain += .14; this.inner += f * (SEEP[h.id] || 0);
        if (h.id === 'lungR') this.holeR = Math.min(1, this.holeR + f * .8); if (h.id === 'lungL') this.holeL = Math.min(1, this.holeL + f * .8);
        if (h.id === 'heart') { this.sac += f * 5; if (o.heart < .3) this.stop('heart'); } // it leaks into its own bag as well
        if (h.id === 'stem') { this.why = 'stem'; this.conc = 1; if (o.stem < .5) c.say('You have stopped breathing'); }
      }
      if (h.kind === 'organ' && !/eye/.test(h.id)) { this.why = h.id; }
    }
    return { jet, hits };
  }
  // Brain tissue that is gone does not come back. What is left swells
  brain(k) { const o = this.organs; o.brain = Math.max(0, o.brain - k); this.conc = Math.min(1, this.conc + .3 + k); this.swell = Math.min(1, this.swell + k * .9); this.why = 'brain'; if (k > .12) this.consc = Math.min(this.consc, clamp(1 - k * 3, 0, 1)); if (o.brain <= 0) this.c.die('brain'); }
  // The head is off. The heart beats on for a few strokes and the brain has what blood is left in it
  behead() { if (this.cut) return; this.cut = true; this.para = 2; this.why = 'head'; this.organs.trachea = 0; }
  rib(k) { if (Math.random() < k) { this.ribs = Math.min(1, this.ribs + .16 + k * .1); return true; } return false; }
  // Armour held, but the back of it hit like a hammer. J: joules that came through
  thump(J, x) { const o = this.organs, s = x > 0 ? 'lungR' : 'lungL'; o[s] = Math.max(.25, o[s] - J / 900); if (this.rib((J - 30) / 160)) this.c.say('That cracked a rib'); if (J > 90) this.conc = Math.min(1, this.conc + .1); }
  cord(level) { if (level <= this.para) return; this.para = level; this.why = level > 1 ? 'neck' : this.why; this.c.say(level > 1 ? 'You cannot feel anything' : 'You cannot feel your legs'); this.c.fall(level > 1 ? 1e9 : 1.5); }
  // The heart stops pumping: it shivers for a while (fib) before it lies still
  stop(why) { if (this.arrest) return; this.arrest = true; this.fib = why === 'blood' || why === 'air' || why === 'cold' ? .8 : 1; this.why = this.why || why; }
  start() { this.arrest = false; this.cprN = 0; this.lowT = 0; this.o2 = Math.max(this.o2, 45); this.press = Math.max(this.press, .42); return 'There is a pulse again'; }
  get viable() { return this.blood > 38 && this.organs.heart > .25 && !this.cut && this.sac < 170 && this.temp > 26; }
  // A blow to the head
  knock(k) { this.conc = Math.min(1, this.conc + k); this.pain = Math.min(2, this.pain + k * .3); if (k > .6) this.swell = Math.min(1, this.swell + (k - .6) * .25); }

  tick(dt) {
    const c = this.c, o = this.organs, run = c.sprintV || 0, ease = k => 1 - Math.exp(-dt * k); let out = 0, sore = 0;
    // ---- clotting: needs warmth, needs clotting factors, and hates acid ----
    this.txa = Math.max(0, this.txa - dt / 90); const K = this.clotK = clamp((1 - (36.5 - Math.min(36.5, this.temp)) * .16) * (1 - Math.max(0, 7.32 - this.ph) * 2.2) * clamp((this.blood + 45) / 125, .5, 1) * (1 + this.txa * .8), .1, 1.8);
    for (const w of c.wounds) if (!w.done) { const z = limbOf(w.part); w.flow = z && this.tq[z] ? 0 : w.rate * (.35 + .65 * this.press) * (w.held ? .5 : 1); out += w.flow; sore += .035 + Math.min(.1, w.rate * .05); if (!w.art) w.rate *= 1 - dt * (w.rate < .3 ? .03 : .008) * K; }
    for (const z of ['armR', 'armL', 'legR', 'legL']) if (c.hp[z] <= 0) sore += .2; else if (this.splint[z]) sore += .06;
    this.inner *= 1 - dt * .006 * K; const inside = this.inner * (.3 + .7 * this.press) * .42; this.out = out; this.rate = out + inside;
    this.blood = clamp(this.blood - this.rate * dt / clamp(c.bulk, .75, 1.35), 4, 100); // big people have more to lose
    if (this.rate < .06) this.blood = Math.min(100, this.blood + dt * .12);
    if (this.drip > 0) { const q = Math.min(this.drip, dt * 2.6); this.drip -= q; this.blood = Math.min(100, this.blood + q); }
    // ---- the chest: a punctured lung fills it with air until something lets it out, and a leaking heart fills its own bag ----
    for (const s of ['R', 'L']) if (this['hole' + s] > 0) this['air' + s] = Math.min(1, this['air' + s] + dt * .026 * this['hole' + s]);
    if (o.heart < 1 && this.sac > 0 && !this.arrest) this.sac = Math.min(240, this.sac + dt * (1 - o.heart) * 7 * this.press / K); const squeeze = Math.max(0, Math.max(this.airR, this.airL) - .55), bag = clamp(1 - Math.max(0, this.sac - 40) / 150, 0, 1);
    // ---- the heart: how full it gets decides how much it sends out, and it beats faster to make up for less ----
    const fill = clamp((this.blood - 38) / 54, 0, 1), cold = clamp((this.temp - 26) / 8, .2, 1), acid = clamp(1 - (7.2 - Math.min(7.2, this.ph)) * 1.6, .3, 1), kg = this.full / 70, SV = this.sv = kg * .9 * fill * (.3 + .7 * o.heart) * bag * (1 - squeeze * 1.1 > 0 ? 1 - squeeze * 1.1 : 0) * acid * (1 + this.adren * .15);
    const want = this.arrest ? 0 : clamp((72 + 88 * (1 - fill) + 40 * this.adren + 22 * Math.min(1, this.felt) + 40 * run + 30 * squeeze + 45 * (1 - bag) + clamp((88 - this.o2) * .8, 0, 30) - 22 * Math.min(1, this.morph) - (this.icp > 28 ? 45 : 0) - (this.para > 1 ? 25 : 0)) * (.45 + .55 * cold), 28, 196); this.pulse = lerp(this.pulse, want, ease(this.arrest ? 1.4 : .7));
    const CO = this.arrest ? (this.cpr > 0 ? 1.7 : 0) : this.pulse * SV / 1000, SVR = 17.6 * (84 / kg) * (1 + .22 * (1 - fill) + this.adren * .06) * (this.para > 1 ? .62 : 1) * (this.temp < 30 ? .85 : 1) * (1 - run * .3), MAP = this.cut ? 0 : Math.min(150, CO * SVR); // litres a minute times resistance
    this.cpr = Math.max(0, this.cpr - dt); this.press = lerp(this.press, clamp(MAP / 93, 0, 1.35), ease(this.cut ? 2 : .9)); this.map = this.press * 93; const gap = this.arrest ? this.map * .8 : clamp(SV * .54, 8, 70) * Math.min(1, this.press * 1.4); this.sys = this.map + gap * .67; this.dia = Math.max(0, this.map - gap * .33);
    // ---- breath: what gets in and out, and what that does to oxygen, carbon dioxide and acid ----
    const od = Math.max(0, this.morph - 1.05), nerve = this.cut || this.para > 1 ? 0 : clamp((o.stem - .25) / .5, 0, 1) * clamp(1 - od * 1.4, 0, 1) * (this.icp > 45 ? .2 : 1); this.rr = lerp(this.rr, this.arrest ? 0 : nerve * clamp(14 + (this.co2 - 40) * .45 + clamp((92 - this.o2) * .5, 0, 14) + Math.min(1, this.felt) * 6 + run * 16 + (7.4 - this.ph) * 25 + this.adren * 4, 6, 44), ease(1.5));
    const air = this.lungs * (.12 + .88 * o.trachea) * (.55 + .45 * o.diaph) * (1 - this.ribs * .25), VA = this.arrest && this.cpr <= 0 ? 0 : nerve * air * (this.rr / 14) ** .5, b = this.breath = clamp(this.arrest ? VA * .7 : nerve * air, 0, 1); // VA: of what somebody at rest needs
    this.co2 = lerp(this.co2, clamp(40 * (1 + run * .4) / Math.max(.25, VA), 26, 150), ease(VA < .3 ? .035 : .09)); const PA = clamp(150 - this.co2 / .8 - (1 - this.lungs) * 34, 0, 105), sat = b < .05 ? 0 : Math.min(99, saturation(PA) * (1 - (1 - this.lungs) * .16) + .8);
    this.o2 = clamp(Math.min(Math.max(this.o2 - dt * 6, sat), this.o2 + (b * 15 - 4.6 - run * 1.6) * dt), 0, 99); const D = clamp(this.o2 / 97, 0, 1) * Math.min(1, this.press); // oxygen delivered
    this.lac = clamp(this.lac + (Math.max(0, .6 - D) * .55 + run * .035 - (this.lac - 1) * .02) * dt, .8, 18); this.ph = clamp(6.1 + Math.log10(Math.max(5, 25 - this.lac) / (.0307 * this.co2)), 6.5, 7.6);
    // ---- warmth: a body makes about a hundred watts and shivers for three hundred. Water takes away far more than that ----
    const G = c.game, Ta = G?.air?.T ?? 19, W = Math.min(1, (c.wet || 0) / 1.1), soaked = this.wetT = clamp(this.wetT + dt * (W > .2 ? .5 : -.008), 0, 1), make = (95 + (this.temp < 36.6 ? 260 * Math.min(1, D * 1.3) : 0) + run * 420) * (.3 + .7 * Math.min(1, D * 1.4)), lose = (37 - Ta) * (4.2 + soaked * 6) + W * (this.temp - Math.min(Ta, 14)) * 60 + this.rate * 45; this.temp = clamp(Math.min(this.temp >= 37 ? 37.1 : 38, this.temp + (make - lose) * 7 * dt / (kg * 3500)), 22, 37.4);
    // ---- the brain: the skull has no room to swell, so pressure inside works against pressure from the heart ----
    this.swell = clamp(this.swell + dt * ((1 - o.brain) * .004 - .0012), 0, 1); this.icp = 10 + this.swell * 46; const cpp = Math.max(0, this.map - this.icp + 10), flow = cpp >= 62 ? 1 : cpp / 62; this.perf = this.cut ? Math.max(0, this.perf - dt * .5) : flow * clamp(this.o2 / 95, 0, 1) * (this.ph < 7 ? .85 : 1);
    if (this.perf < .26) { const hot = 2.3 ** ((this.temp - 37) / 10); o.brain -= dt * (.26 - this.perf) / .26 * (this.cut ? .11 : .028) * hot; this.starve = (this.starve || 0) + dt; } // a cold brain lasts longer
    // ---- what stops a heart: no blood to feed it, no oxygen, cold, or being strangled in its own bag ----
    if (!this.arrest) { this.lowT = this.map < 24 || this.o2 < 14 ? this.lowT + dt : Math.max(0, this.lowT - dt); if (this.blood < 34 || this.lowT > 3 || bag <= 0) this.stop(this.o2 < 14 ? 'air' : 'blood'); else if (this.temp < 26.5) this.stop('cold'); else if (this.cut && this.perf < .1) this.stop('head'); } else this.fib = Math.max(0, (this.fib || 0) - dt / 40);
    // Pain settles to what the untreated damage is worth
    this.ache = Math.min(1.1, sore + this.scald * .8 * (1 - this.morph * .5) + (1 - o.guts) * .25 + (1 - o.liver) * .2 + (1 - o.stomach) * .2 + (2 - o.lungR - o.lungL) * .1 + this.ribs * .25 + (2 - o.kidneyR - o.kidneyL) * .12 + (1 - o.spleen) * .12 + (2 - o.eyeR - o.eyeL) * .15); this.pain = this.pain > this.ache ? Math.max(this.ache, this.pain - dt * .07) : Math.min(this.ache, this.pain + dt * .05);
    this.adren = Math.max(0, this.adren - dt / 32); this.conc = Math.max(0, this.conc - dt * .06); this.morph = Math.max(0, this.morph - dt / 200); this.pills = Math.max(0, this.pills - dt / 150); this.deaf = Math.max(0, this.deaf - dt / 26);
    this.shock = lerp(this.shock, clamp((this.felt - .8) * 1.7, 0, 1), ease(.5));
    { const k = Math.min(this.dart, dt * .11); this.dart -= k; this.dope = clamp(this.dope + k - dt * (this.dart > 0 ? 0 : .017), 0, 1.6); } if (this.scald > .12 && !this.arrest) this.blood = Math.max(0, this.blood - this.scald * dt * .07); // a dart takes its time, and burnt skin weeps
    const mind = clamp(clamp((this.perf - .3) / .38, 0, 1) * (1 - this.shock * .95) * (1 - Math.max(0, this.conc - .25) * 1.25) * (1 - od) * clamp((o.brain - .3) * 2.2, 0, 1) * clamp((this.temp - 27) / 4, 0, 1) * (this.icp > 40 ? .3 : 1) * (1 - clamp(this.dope * 1.15 - .2, 0, 1)) + (this.cut || o.brain < .4 ? 0 : this.adren * .1), 0, 1); this.consc = lerp(this.consc, mind, ease(mind < this.consc ? 1.7 : .32));
    this.faint = Math.max(0, this.faint - dt); if (this.awake && this.consc < .3) { this.awake = false; this.faint = 4; } else if (!this.awake && this.consc > .5 && this.faint <= 0 && this.para < 2) { this.awake = true; c.woke?.(); }
    this.outT = this.awake ? 0 : this.outT + dt; if (o.brain <= 0) { o.brain = 0; c.die(this.why || 'blood'); }
  }

  // Which item helps most right now, given what the person helping has
  best(kit) {
    const c = this.c, has = k => (kit[k] || 0) > 0, open = c.wounds.filter(w => !w.done && !(limbOf(w.part) && this.tq[limbOf(w.part)]));
    if (this.arrest) return has('adrenaline') && this.cprN > 0 ? 'adrenaline' : 'cpr'; if (open.some(w => w.rate > 1.1 && limbOf(w.part)) && has('tourniquet')) return 'tourniquet';
    if ((Math.max(this.airR, this.airL) > .35 || this.sac > 90) && has('needle')) return 'needle'; if (open.some(w => w.rate > .06) && has('bandage')) return 'bandage'; if (this.inner > .25 && has('clot')) return 'clot'; if (this.blood < 72 && has('blood') && this.drip <= 0) return 'blood';
    if (this.brokenLimb() && has('splint')) return 'splint'; if (this.felt > .45) { if (has('morphine') && this.morph < .3) return 'morphine'; if (has('pills') && this.pills < .3) return 'pills'; } if (!this.awake && this.perf > .3 && has('adrenaline')) return 'adrenaline'; return open.length && has('bandage') ? 'bandage' : null;
  }
  brokenLimb() { const c = this.c; return ['legR', 'legL', 'armR', 'armL'].find(z => c.hp[z] <= 0 && !this.splint[z] && c.parts[{ legR: 'shinR', legL: 'shinL', armR: 'farmR', armL: 'farmL' }[z]].attached && !['shin', 'foot', 'farm', 'hand', 'thigh', 'uarm'].some(n => c.parts[n + z.slice(-1)]?.hang && (/arm|hand/.test(n) === (z[0] === 'a')))); }
  use(key) { // returns what the patient or medic is told, or null if it would do nothing
    const c = this.c, w = c.worst();
    switch (key) {
      case 'bandage': if (!w) return null; if (w.art && !w.packed) { w.packed = true; w.rate *= .3; c.wrap(w); return 'The artery is packed. It needs one more'; } w.done = true; c.wrap(w); if (w.part === 'chest') { this.holeR *= .35; this.holeL *= .35; } return c.worst() ? 'One wound closed' : 'Bleeding stopped';
      case 'tourniquet': { const l = c.wounds.filter(w => !w.done && limbOf(w.part) && !this.tq[limbOf(w.part)]).sort((a, b) => b.rate - a.rate)[0]; if (!l) return null; const z = limbOf(l.part); this.tq[z] = true; c.strap(z); this.pain += .12; return 'Tourniquet on'; }
      case 'splint': { const z = this.brokenLimb(); if (!z) return null; this.splint[z] = true; c.hp[z] = 14; c.strap(z, true); return 'Splinted. It will hold, just about'; }
      case 'needle': if (this.sac > 60 && this.sac > Math.max(this.airR, this.airL) * 150) { this.sac = 12; return 'Dark blood comes away, and the heart fills again'; } if (Math.max(this.airR, this.airL) < .05) return null; this.airR = this.airL = 0; this.holeR *= .3; this.holeL *= .3; return 'Air hisses out. The lung fills again';
      case 'clot': if (this.inner < .02) return null; this.inner *= .22; this.txa = 1; return 'The bleeding inside slows';
      case 'blood': if (this.blood > 97) return null; this.drip += 30; this.temp = Math.min(37, this.temp + .6); return 'Blood is running in';
      case 'pills': this.pills = 1; return 'The pain dulls';
      case 'morphine': this.morph += .8; return this.morph > 1.1 ? 'Too much morphine. Breathing slows' : 'The pain goes away';
      case 'adrenaline': this.adren = 1; this.conc *= .3; this.consc = Math.max(this.consc, .55); if (this.arrest && this.viable) return this.start(); return this.arrest ? 'Still no pulse' : 'Wide awake';
      case 'cpr': if (!this.arrest) return 'There is a pulse already'; this.cpr = 4; this.cprN = (this.cprN || 0) + 1; this.o2 = Math.min(95, this.o2 + 18 * this.lungs); if (this.viable && Math.random() < .08 + .12 * (this.fib || 0)) return this.start(); return this.viable ? 'No pulse yet. Keep going' : 'It keeps the brain alive, but this heart will not start like this';
    } return null;
  }

  // Short list of what is wrong, worst first: [text, how bad 0..2]
  report() {
    const c = this.c, o = this.organs, L = [], add = (t, k) => L.push([t, k]), H = n => o[n] < .35 ? 'destroyed' : o[n] < .75 ? 'torn' : 'bruised';
    if (!c.alive) return [['Dead', 2]]; if (this.cut) return [['The head is gone', 2]]; if (this.arrest) add(`No pulse. The brain has ${Math.max(1, Math.round(o.brain / Math.max(.004, (.26 - (this.cpr > 0 ? Math.min(.25, this.perf) : 0)) / .26 * .028 * 2.3 ** ((this.temp - 37) / 10))))} seconds`, 2); if (this.para > 1) add('Neck broken', 2); else if (this.para) add('Spine cut, no feeling below the waist', 2); if (!this.awake) add(this.dope > .5 ? 'Asleep, drugged' : 'Unconscious', 2); if (this.scald > .04) add(this.scald > .35 ? 'Badly burnt' : 'Burnt', this.scald > .35 ? 2 : 1); if (c.fire > 0) add('On fire', 2); if (this.awake && this.dart + this.dope > .3) add('Drugged by a dart', 1);
    for (const w of c.wounds) if (!w.done && w.art && w.flow > .3) add(`Artery open, ${ZONE_WORD(w.part)}`, 2); if (this.inner > .25) add(this.inner > 1 ? 'Bleeding badly inside' : 'Bleeding inside', this.inner > 1 ? 2 : 1);
    for (const [s, n] of [['R', 'Right'], ['L', 'Left']]) if (this['air' + s] > .25) add(`${n} lung collapsing`, this['air' + s] > .6 ? 2 : 1);
    if (this.sac > 60) add('Blood round the heart', this.sac > 110 ? 2 : 1); if (this.icp > 24) add('Pressure on the brain', this.icp > 38 ? 2 : 1); if (this.ribs > .1) add('Broken ribs', 1); if (this.temp < 35) add(`Freezing, ${this.temp.toFixed(1)} degrees`, this.temp < 32 ? 2 : 1); if (this.ph < 7.2) add('Blood turning acid', 1); if (this.clotK < .55 && this.rate > .1) add('Blood will not clot', 1);
    for (const n in o) if (n !== 'brain' && o[n] < .97) add(`${NAMES[n]} ${H(n)}`, o[n] < .5 ? 2 : 1); if (o.brain < .97) add(`Brain ${Math.round(o.brain * 100)}% alive`, 2); if (this.conc > .25) add('Concussed', 1);
    for (const [z, n] of [['armR', 'Right arm'], ['armL', 'Left arm'], ['legR', 'Right leg'], ['legL', 'Left leg']]) if (c.hp[z] <= 0) add(`${n} broken`, 1); else if (this.splint[z]) add(`${n} splinted`, 0);
    const n = c.wounds.filter(w => !w.done && w.flow > .02 && !w.art).length; if (n) add(`${n} open ${n > 1 ? 'wounds' : 'wound'}`, 1); if (this.felt > .75) add('In agony', 1); return L;
  }
  pack() { return [this.blood, this.pulse, this.o2, Math.min(100, this.press * 100), Math.min(100, this.felt * 100), this.consc * 100, this.sys, this.dia, this.rr, this.temp * 10, this.organs.brain * 100, this.litres * 10, (this.fib || 0) * 100].map(Math.round); }
  // Every organ as one digit, in the order of ORGAN_KEYS: 9 is whole, 0 is gone
  chart() { return ORGAN_KEYS.map(k => Math.ceil(clamp(this.organs[k], 0, 1) * 9)).join(''); }
}
const ZONE_WORD = p => p === 'head' ? 'neck' : p === 'chest' ? 'chest' : p === 'pelvis' ? 'groin' : `${p.endsWith('R') ? 'right' : 'left'} ${/arm|hand/.test(p) ? 'arm' : 'leg'}`;
export const CAUSE = { crush: 'Your skull was crushed', brain: 'Killed by a head injury', head: 'Lost your head', heart: 'Wounded in the heart', neck: 'Broke your neck', blood: 'Bled out', aorta: 'Bled out', lungR: 'Could not breathe', lungL: 'Could not breathe', trachea: 'Choked', liver: 'Bled out inside', stomach: 'Bled out inside', guts: 'Bled out inside', spleen: 'Bled out inside', kidneyR: 'Bled out inside', kidneyL: 'Bled out inside', diaph: 'Could not breathe', bladder: 'Bled out inside', stem: 'Shot through the brainstem', air: 'Ran out of air', cold: 'Froze', water: 'Drowned' };
