// What goes on inside a body: organs, arteries and bones that bullets really have to pass through, and the
// blood, breath, pain and consciousness that follow. Everything is a rate, so most injuries can be treated in time.
import { V, clamp, lerp, rand } from './physics.js';

// Upright capsules in each part's own frame (forward is -Z): [id, kind, x, y, z, radius, half height]
const ORGANS = {
  head: [['brain', 'organ', 0, .045, .008, .072, .012], ['trachea', 'organ', 0, -.11, -.032, .014, .035], ['carotid', 'artery', .034, -.11, -.008, .011, .035], ['carotid', 'artery', -.034, -.11, -.008, .011, .035], ['neck', 'spine', 0, -.105, .032, .018, .045]],
  chest: [['heart', 'organ', -.022, .03, -.03, .042, .012], ['lungR', 'organ', .078, .035, 0, .06, .06], ['lungL', 'organ', -.085, .04, 0, .054, .055], ['liver', 'organ', .055, -.13, -.015, .056, .01], ['stomach', 'organ', -.06, -.135, -.02, .046, .01], ['aorta', 'artery', -.008, -.06, .032, .013, .13], ['back', 'spine', 0, 0, .072, .017, .19]],
  pelvis: [['guts', 'organ', 0, .035, -.03, .085, .02], ['iliac', 'artery', .05, -.02, -.01, .011, .05], ['iliac', 'artery', -.05, -.02, -.01, .011, .05], ['back', 'spine', 0, .06, .062, .018, .05]],
};
for (const [s, k] of [['R', 1], ['L', -1]]) {
  ORGANS['uarm' + s] = [['bone', 'bone', 0, 0, 0, .017, .12], ['brachial', 'artery', -.024 * k, .02, 0, .009, .11]];
  ORGANS['farm' + s] = [['bone', 'bone', 0, 0, 0, .019, .11], ['radial', 'artery', -.014 * k, 0, -.012, .006, .1]];
  ORGANS['hand' + s] = [['bone', 'bone', 0, .01, 0, .022, .03]];
  ORGANS['thigh' + s] = [['bone', 'bone', 0, 0, 0, .021, .17], ['femoral', 'artery', -.03 * k, .06, -.022, .012, .13]];
  ORGANS['shin' + s] = [['bone', 'bone', 0, 0, -.01, .021, .17], ['tibial', 'artery', -.012 * k, 0, .018, .007, .15]];
  ORGANS['foot' + s] = [['bone', 'bone', 0, 0, 0, .03, .01]];
}
export const NAMES = { brain: 'Brain', heart: 'Heart', lungR: 'Right lung', lungL: 'Left lung', liver: 'Liver', stomach: 'Stomach', guts: 'Intestines', trachea: 'Windpipe', neck: 'Neck', back: 'Spine' };
const FLOW = { carotid: 3.4, aorta: 5, iliac: 2.8, brachial: 1.7, radial: .8, femoral: 2.9, tibial: .9 };

// What a medic's pouch can hold: seconds to use, how many you start with
export const MED = {
  bandage: { name: 'Bandage', t: 2.6, n: 5, does: 'Closes a wound. An open artery needs two' },
  tourniquet: { name: 'Tourniquet', t: 2.2, n: 2, does: 'Stops all bleeding from one arm or leg' },
  splint: { name: 'Splint', t: 4, n: 1, does: 'Makes a broken arm or leg usable' },
  needle: { name: 'Chest needle', t: 2.4, n: 1, does: 'Lets trapped air out of a collapsed lung' },
  clot: { name: 'Clotting shot', t: 1.8, n: 1, does: 'Slows bleeding inside the body' },
  blood: { name: 'Blood bag', t: 4.5, n: 1, does: 'Gives back a litre and a half of blood' },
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
    let best = 9; for (let i = 0; i <= 24; i++) { _s.copy(from).addScaledVector(dir, -.02 + depth * i / 24); _d.set(_s.x - o[2], _s.y - clamp(_s.y, o[3] - o[6], o[3] + o[6]), _s.z - o[4]); best = Math.min(best, _d.length()); }
    if (best < o[5] + wide) out.push({ id: o[0], kind: o[1], graze: clamp((best - o[5] * .55) / (o[5] * .45 + wide), 0, 1) });
  } return out;
}

export class Health {
  constructor(c) {
    Object.assign(this, { c, blood: 100, pulse: 74, press: 1, o2: 98, breath: 1, pain: 0, ache: 0, adren: 0, shock: 0, conc: 0, consc: 1, awake: true, arrest: false, cpr: 0, faint: 0, outT: 0, morph: 0, pills: 0, drip: 0, inner: 0, airR: 0, airL: 0, holeR: 0, holeL: 0, para: 0, tq: {}, splint: {}, bits: '' });
    this.organs = { brain: 1, heart: 1, lungR: 1, lungL: 1, liver: 1, stomach: 1, guts: 1, trachea: 1 };
  }
  get felt() { return this.pain * (1 - Math.min(.92, this.morph * .9)) * (1 - this.pills * .5) * (1 - this.adren * .35); }
  get lungs() { const o = this.organs; return (o.lungR * (1 - this.airR) + o.lungL * (1 - this.airL)) / 2; }

  // One bullet, fragment or blade. Returns how hard the outside of that part bleeds, and whether an artery went.
  strike(part, from, dir, dmg, depth, by) {
    const c = this.c, hits = pierced(part, from, dir, depth, .002 + dmg * .00016), k = clamp(dmg / 46, .15, 2); let jet = 0;
    this.adren = Math.min(1, this.adren + .3 + dmg * .004); this.pain = Math.min(2, this.pain + .08 + dmg * (limbOf(part) ? .006 : .0105));
    for (const h of hits) {
      const f = k * (1 - h.graze * .6);
      if (h.kind === 'artery') { if (Math.random() > h.graze * .6) { if (h.id === 'aorta') this.inner += FLOW.aorta * f; else jet = Math.max(jet, FLOW[h.id] * clamp(f + .35, .5, 1.1)); } }
      else if (h.kind === 'bone') { if (dmg > 15 && Math.random() < f * 1.8) c.snap(limbOf(part)); else this.pain += .12; }
      else if (h.kind === 'spine') { if (Math.random() < f * 1.15) this.cord(h.id === 'neck' ? 2 : 1); }
      else if (h.id === 'brain') { this.organs.brain -= f * 1.7; this.conc = 1; if (this.organs.brain <= 0) { c.die('brain'); return { jet, hits }; } }
      else {
        this.organs[h.id] = Math.max(0, this.organs[h.id] - f * ({ heart: .85, trachea: .9, lungR: .55, lungL: .55 }[h.id] || .6)); this.pain += .14;
        this.inner += f * ({ heart: 2.6, lungR: .5, lungL: .5, liver: 1.15, stomach: .35, guts: .45 }[h.id] || 0);
        if (h.id === 'lungR') this.holeR = Math.min(1, this.holeR + f * .8); if (h.id === 'lungL') this.holeL = Math.min(1, this.holeL + f * .8);
        if (h.id === 'heart' && this.organs.heart < .3) this.stop('heart');
      }
      if (h.kind === 'organ') { this.why = h.id; }
    }
    return { jet, hits };
  }
  cord(level) { if (level <= this.para) return; this.para = level; this.why = level > 1 ? 'neck' : this.why; this.c.say(level > 1 ? 'You cannot feel anything' : 'You cannot feel your legs'); this.c.fall(level > 1 ? 1e9 : 1.5); }
  stop(why) { if (this.arrest) return; this.arrest = true; this.why = this.why || why; }
  // A blow to the head
  knock(k) { this.conc = Math.min(1, this.conc + k); this.pain = Math.min(2, this.pain + k * .3); }

  tick(dt) {
    const c = this.c, o = this.organs, run = c.sprintV || 0; let out = 0, sore = 0;
    for (const w of c.wounds) if (!w.done) { const z = limbOf(w.part); w.flow = z && this.tq[z] ? 0 : w.rate * (.35 + .65 * this.press) * (w.held ? .5 : 1); out += w.flow; sore += .035 + Math.min(.1, w.rate * .05); if (!w.art) w.rate *= 1 - dt * (w.rate < .3 ? .03 : .008); }
    for (const z of ['armR', 'armL', 'legR', 'legL']) if (c.hp[z] <= 0) sore += .2; else if (this.splint[z]) sore += .06;
    this.inner *= 1 - dt * .006; const inside = this.inner * (.3 + .7 * this.press) * .42; this.out = out; this.rate = out + inside;
    this.blood = clamp(this.blood - this.rate * dt / clamp(c.bulk, .75, 1.35), 4, 100); // big people have more to lose
    if (this.rate < .06) this.blood = Math.min(100, this.blood + dt * .12);
    if (this.drip > 0) { const q = Math.min(this.drip, dt * 2.6); this.drip -= q; this.blood = Math.min(100, this.blood + q); }
    // Punctured lungs fill the chest with air until something lets it out
    for (const s of ['R', 'L']) if (this['hole' + s] > 0) this['air' + s] = Math.min(1, this['air' + s] + dt * .026 * this['hole' + s]);
    const squeeze = Math.max(0, Math.max(this.airR, this.airL) - .55), vol = clamp((this.blood - 34) / 44, 0, 1);
    if (this.blood < 32 || this.o2 < 12) this.stop('blood'); this.cpr = Math.max(0, this.cpr - dt);
    const pump = this.arrest ? (this.cpr > 0 ? .42 : 0) : .35 + .65 * o.heart; this.press = lerp(this.press, clamp(vol * pump * (1 + this.adren * .12) * (1 - squeeze * 1.1), 0, 1.1), 1 - Math.exp(-dt * .9));
    const p = this.arrest ? 0 : 72 + 62 * (1 - vol) + 42 * this.adren + 24 * Math.min(1, this.felt) + 36 * run + 30 * squeeze - 22 * Math.min(1, this.morph); this.pulse = lerp(this.pulse, p, 1 - Math.exp(-dt * (this.arrest ? 1.4 : .7)));
    const od = Math.max(0, this.morph - 1.05), b = this.breath = this.para > 1 || this.arrest && this.cpr <= 0 ? 0 : this.lungs * (.12 + .88 * o.trachea) * clamp(1 - od * 1.4, 0, 1);
    this.o2 = clamp(Math.min(Math.max(this.o2 - dt * 6, Math.min(99, 52 + b * 70)), this.o2 + (b * 15 - 4.6 - run * 1.6) * dt), 0, 99);
    const perf = this.perf = clamp(this.o2 / 95, 0, 1) * Math.min(1, this.press); if (perf < .24) o.brain -= dt * (.24 - perf) / .24 * .036;
    // Pain settles to what the untreated damage is worth
    this.ache = Math.min(1.1, sore + (1 - o.guts) * .25 + (1 - o.liver) * .2 + (1 - o.stomach) * .2 + (2 - o.lungR - o.lungL) * .1); this.pain = this.pain > this.ache ? Math.max(this.ache, this.pain - dt * .07) : Math.min(this.ache, this.pain + dt * .05);
    this.adren = Math.max(0, this.adren - dt / 32); this.conc = Math.max(0, this.conc - dt * .06); this.morph = Math.max(0, this.morph - dt / 200); this.pills = Math.max(0, this.pills - dt / 150);
    this.shock = lerp(this.shock, clamp((this.felt - .8) * 1.7, 0, 1), 1 - Math.exp(-dt * .5));
    const want = clamp(clamp((perf - .06) * 1.75, 0, 1) * (1 - this.shock * .95) * (1 - Math.max(0, this.conc - .25) * 1.25) * (1 - od) + this.adren * .1, 0, 1); this.consc = lerp(this.consc, want, 1 - Math.exp(-dt * (want < this.consc ? 1.7 : .32)));
    this.faint = Math.max(0, this.faint - dt); if (this.awake && this.consc < .3) { this.awake = false; this.faint = 4; } else if (!this.awake && this.consc > .5 && this.faint <= 0 && this.para < 2) { this.awake = true; c.woke?.(); }
    this.outT = this.awake ? 0 : this.outT + dt; if (o.brain <= 0) c.die(this.why || 'blood');
  }

  // Which item helps most right now, given what the person helping has
  best(kit) {
    const c = this.c, has = k => (kit[k] || 0) > 0, open = c.wounds.filter(w => !w.done && !(limbOf(w.part) && this.tq[limbOf(w.part)]));
    if (this.arrest) return has('adrenaline') && this.cprN > 0 ? 'adrenaline' : 'cpr'; if (open.some(w => w.rate > 1.1 && limbOf(w.part)) && has('tourniquet')) return 'tourniquet';
    if (Math.max(this.airR, this.airL) > .35 && has('needle')) return 'needle'; if (open.some(w => w.rate > .06) && has('bandage')) return 'bandage'; if (this.inner > .25 && has('clot')) return 'clot'; if (this.blood < 72 && has('blood') && this.drip <= 0) return 'blood';
    if (this.brokenLimb() && has('splint')) return 'splint'; if (this.felt > .45) { if (has('morphine') && this.morph < .3) return 'morphine'; if (has('pills') && this.pills < .3) return 'pills'; } if (!this.awake && this.perf > .3 && has('adrenaline')) return 'adrenaline'; return open.length && has('bandage') ? 'bandage' : null;
  }
  brokenLimb() { const c = this.c; return ['legR', 'legL', 'armR', 'armL'].find(z => c.hp[z] <= 0 && !this.splint[z] && c.parts[{ legR: 'shinR', legL: 'shinL', armR: 'farmR', armL: 'farmL' }[z]].attached); }
  use(key) { // returns what the patient or medic is told, or null if it would do nothing
    const c = this.c, w = c.worst();
    switch (key) {
      case 'bandage': if (!w) return null; if (w.art && !w.packed) { w.packed = true; w.rate *= .3; c.wrap(w); return 'The artery is packed. It needs one more'; } w.done = true; c.wrap(w); if (w.part === 'chest') { this.holeR *= .35; this.holeL *= .35; } return c.worst() ? 'One wound closed' : 'Bleeding stopped';
      case 'tourniquet': { const l = c.wounds.filter(w => !w.done && limbOf(w.part) && !this.tq[limbOf(w.part)]).sort((a, b) => b.rate - a.rate)[0]; if (!l) return null; const z = limbOf(l.part); this.tq[z] = true; c.strap(z); this.pain += .12; return 'Tourniquet on'; }
      case 'splint': { const z = this.brokenLimb(); if (!z) return null; this.splint[z] = true; c.hp[z] = 14; c.strap(z, true); return 'Splinted. It will hold, just about'; }
      case 'needle': if (Math.max(this.airR, this.airL) < .05) return null; this.airR = this.airL = 0; this.holeR *= .3; this.holeL *= .3; return 'Air hisses out. The lung fills again';
      case 'clot': if (this.inner < .02) return null; this.inner *= .22; return 'The bleeding inside slows';
      case 'blood': if (this.blood > 97) return null; this.drip += 30; return 'Blood is running in';
      case 'pills': this.pills = 1; return 'The pain dulls';
      case 'morphine': this.morph += .8; return this.morph > 1.1 ? 'Too much morphine. Breathing slows' : 'The pain goes away';
      case 'adrenaline': this.adren = 1; this.conc *= .3; this.consc = Math.max(this.consc, .55); if (this.arrest && this.blood > 34 && this.organs.heart > .25) { this.arrest = false; this.o2 = Math.max(this.o2, 45); this.cprN = 0; return 'There is a pulse again'; } return this.arrest ? 'Still no pulse' : 'Wide awake';
      case 'cpr': if (!this.arrest) return 'There is a pulse already'; this.cpr = 4; this.cprN = (this.cprN || 0) + 1; this.o2 = Math.min(95, this.o2 + 18); if (this.blood > 36 && this.organs.heart > .25 && Math.random() < .16) { this.arrest = false; this.cprN = 0; return 'There is a pulse again'; } return 'No pulse yet. Keep going';
    } return null;
  }

  // Short list of what is wrong, worst first: [text, how bad 0..2]
  report() {
    const c = this.c, o = this.organs, L = [], add = (t, k) => L.push([t, k]), H = n => o[n] < .35 ? 'destroyed' : o[n] < .75 ? 'torn' : 'bruised';
    if (!c.alive) return [['Dead', 2]]; if (this.arrest) add('No pulse', 2); if (this.para > 1) add('Neck broken', 2); else if (this.para) add('Spine cut, no feeling below the waist', 2); if (!this.awake) add('Unconscious', 2);
    for (const w of c.wounds) if (!w.done && w.art && w.flow > .3) add(`Artery open, ${ZONE_WORD(w.part)}`, 2); if (this.inner > .25) add(this.inner > 1 ? 'Bleeding badly inside' : 'Bleeding inside', this.inner > 1 ? 2 : 1);
    for (const [s, n] of [['R', 'Right'], ['L', 'Left']]) if (this['air' + s] > .25) add(`${n} lung collapsing`, this['air' + s] > .6 ? 2 : 1);
    for (const n in o) if (n !== 'brain' && o[n] < .97) add(`${NAMES[n]} ${H(n)}`, o[n] < .5 ? 2 : 1); if (o.brain < .9) add('Brain injured', 2); if (this.conc > .25) add('Concussed', 1);
    for (const [z, n] of [['armR', 'Right arm'], ['armL', 'Left arm'], ['legR', 'Right leg'], ['legL', 'Left leg']]) if (c.hp[z] <= 0) add(`${n} broken`, 1); else if (this.splint[z]) add(`${n} splinted`, 0);
    const n = c.wounds.filter(w => !w.done && w.flow > .02 && !w.art).length; if (n) add(`${n} open ${n > 1 ? 'wounds' : 'wound'}`, 1); if (this.felt > .75) add('In agony', 1); return L;
  }
  pack() { return [this.blood, this.pulse, this.o2, this.press * 100, Math.min(100, this.felt * 100), this.consc * 100].map(Math.round); }
}
const ZONE_WORD = p => p === 'head' ? 'neck' : p === 'chest' ? 'chest' : p === 'pelvis' ? 'groin' : `${p.endsWith('R') ? 'right' : 'left'} ${/arm|hand/.test(p) ? 'arm' : 'leg'}`;
export const CAUSE = { crush: 'Your skull was crushed', brain: 'Killed by a head injury', head: 'Lost your head', heart: 'Wounded in the heart', neck: 'Broke your neck', blood: 'Bled out', aorta: 'Bled out', lungR: 'Could not breathe', lungL: 'Could not breathe', trachea: 'Choked', liver: 'Bled out inside', stomach: 'Bled out inside', guts: 'Bled out inside' };
