// The battlefield modes: two sides, some flags, and a number of people each side can afford to lose. The big one also has squads, jobs
// and a map to choose where you go back in.
import { V, clamp, rand, pick } from './physics.js';
import { UNIFORMS } from './uniforms.js';

export const SIDES = ['Army', 'Militia'], SIZE = 6, POOL = 45, CREW = 5;
const KIT = [['rifle', 'burst', 'saw', 'marksman', 'carbine', 'thumper', 'xrifle', 'kolibri', 'belt', 'cub', 'liana'], ['battle', 'pan', 'truba', 'orlov', 'drum', 'molot', 'brick', 'linden', 'lmg', 'snail', 'liana', 'malina']], REACH = 9;
// What each place in a squad carries, and who stands in it: [job, army guns, militia guns]
const SQUAD = [['lead', ['carbine', 'burst'], ['battle', 'drum']], ['medic', ['smg', 'carbine'], ['pdw', 'wasp', 'snail']], ['gunner', ['saw', 'belt', 'lmg', 'liana'], ['lmg', 'pan', 'liana', 'tur']], ['rifle', ['rifle', 'burst', 'bullpup', 'xrifle'], ['battle', 'brick', 'rifle', 'linden']], ['sharp', ['marksman', 'kolibri', 'cub'], ['orlov', 'hunter', 'linden']], ['breach', ['shotgun', 'autoshot', 'duo'], ['drum', 'twins']], ['radio', ['carbine', 'thumper'], ['truba', 'brick']]];

export class Battle {
  constructor(game) { this.game = game; this.size = SIZE; this.flags = []; this.uni = [0, 0]; this.pool = [POOL, POOL]; this.queue = []; }
  start(lead, human) {
    const G = this.game, L = this.L = G.map.L, big = this.big = G.mode === 'front', full = big ? Math.round(this.size * 5) : Math.round(POOL * this.size / SIZE), FLAGS = L.FLAGS; this.home = L.home; this.pool = [full, full]; this.queue = []; this.squads = [[], []]; this.want = {};
    document.getElementById('flags').replaceChildren(...FLAGS.map(f => { const e = document.createElement('i'); e.textContent = f.k; return e; })); this.drain = 0; this.kitN = [0, 3]; this.flags = FLAGS.map(f => ({ ...f, own: -1, side: -1, up: 0, near: [0, 0] })); this.look();
    G.hud.announce(big ? 'The Marrow Crossing' : 'Take the flags', 3); G.set('goal', 'Stand by a flag to take it. The side holding more of them wears the other down');
    if (!lead) return; const want = [[], []]; for (const p of G.humans()) (want[p.side].length < this.size ? want[p.side] : want[1 - p.side]).push(p);
    for (const t of [0, 1]) { const H = want[t], n = !G.net || G.opt.bots ? this.size - H.length : 0; if (big) for (let i = 0; i < Math.ceil(this.size / CREW); i++) this.squads[t].push({ id: i, t, flag: this.opening(t, i), at: 0, mine: i === 0 && H.length > 0 }); H.forEach((p, i) => human(p, t, this.line(t, i), this.facing(t))); for (let i = 0; i < n; i++) this.bot(t, this.line(t, i + H.length), i); }
    G.scoreText(); G.audio.at('whistle', G.player?.eye || G.cam.position, .35);
  }
  facing(t) { return t ? Math.PI / 2 : -Math.PI / 2; }
  // How many a side, and what each side has been issued today. Settled before anybody is put on the field
  ready() {
    const G = this.game, o = +G.opt.crowd || 0; this.size = G.mode !== 'front' ? G.light ? 4 : SIZE : G.net ? Math.min(o || 12, 12) : o || (G.light ? 9 : 20); if (G.net && !G.net.host) return; const day = G.opt.wear, fit = t => UNIFORMS.map((u, i) => i).filter(i => i && UNIFORMS[i].war === t); this.uni = [pick(fit(0)), pick(fit(1))]; if (day === 'winter') this.uni = [6, pick(fit(1))]; if (day === 'plain') this.uni = [0, 0];
  }
  line(t, i) { if (this.big) { const s = t ? 1 : -1; return i < 5 && this.squads[t].some(q => q.id === 0 && q.mine) ? [s * (this.L.camp - 12 - i * 1.8), 3.4 + (i % 2) * 1.6] : [s * (this.L.camp - 84 - (i / 10 | 0) * 3), -14 + (i % 10) * 3.1]; } return [(t ? 1 : -1) * (128 + (i % 2) * 2.4), -9 + i * 3.6]; } // drawn up at the camp, next to the cars
  bot(t, at, i) {
    const G = this.game, sq = this.big ? this.place(t) : null, [job, ...guns] = sq ? SQUAD[sq[1] % SQUAD.length] : ['']; const k = sq ? pick(guns[t]) : KIT[t][this.kitN[t]++ % KIT[t].length], c = G.spawn(t, at[0], at[1], this.facing(t), { gun: k, skill: rand(.75, 1.05), role: 'roam', side: pick(t ? ['veteran', 'machine', 'marta'] : ['pistol', 'duty', 'dart', 'kvartet']), uni: this.uni[t], job: job || pick(['', '', '', 'rifle', 'medic', 'radio']) }); if (!c) return null;
    if (sq) { const [s, n] = sq; c.bot.squad = s; c.bot.slot = n; c.bot.nades = n === 5 ? 2 : Math.random() < .5 ? 1 : 0; c.bot.smokes = n === 0 || Math.random() < .3 ? 1 : 0; if (job === 'medic') Object.assign(c.med, { bandage: 12, tourniquet: 5, clot: 6, blood: 4, adrenaline: 4, morphine: 4, needle: 3 }); if (Math.random() < .12) G.gadgets.smoke(c, true); return c; }
    c.bot.flag = this.pick(t, i); c.bot.mate = i === 0; c.bot.nades = Math.random() < .7 ? 1 + (Math.random() * 2 | 0) : 0; c.bot.smokes = Math.random() < .5 ? 1 : 0; if (Math.random() < .22) G.gadgets.smoke(c, true); return c;
  }
  // Fresh people come up behind the line, or at a flag their side holds with nobody hostile near it
  entry(t, who) {
    const s = t ? 1 : -1, w = who && this.flags[this.want[who.n]]; if (w && this.safe(t, w)) return [w.x + s * rand(8, 14), w.z + rand(-7, 7)]; if (this.big) return this.front(t, who); const safe = this.flags.filter(f => f.own === t && !f.near[1 - t] && f.side === t && !this.game.chars.some(c => c.alive && c.team !== t && Math.hypot(c.pos().x - f.x, c.pos().z - f.z) < 34)); if (safe.length && Math.random() < .6) { const f = pick(safe); return [f.x + s * rand(8, 13), f.z + rand(-6, 6)]; }
    const home = this.flags[this.home[t]]; return [s * (home.own === t ? rand(108, 115) : rand(126, 134)), rand(-11, 11)];
  }
  // Where the next one goes: first everybody to their own share, later wherever something is still to be won or lost
  pick(t, i) {
    const F = this.flags, home = this.home[t], away = this.home[1 - t]; if (i !== undefined) return [1, home, t ? 2 : 0, 1, t ? 0 : 2, home][i % 6]; const n = F.filter(f => f.own === t).length, want = F.map((f, k) => k).filter(k => (F[k].own !== t || F[k].near[1 - t]) && (k !== away || n > 2));
    return want.length ? pick(want) : pick([0, 1, 2]);
  }
  // ---- the big one: squads ----
  // An empty place in the squad that is furthest below strength
  place(t) { const B = this.game.bots.filter(b => b.squad?.t === t && b.c.alive && !b.c.counted); let best = null, n = 1e9; for (const s of this.squads[t]) { const m = B.filter(b => b.squad === s); if (m.length < n) { n = m.length; best = [s, m.map(b => b.slot)]; } } let i = 0; while (best[1].includes(i)) i++; if (i >= 4 && best[0].id % 2 === 0 && i === 4 && !best[1].includes(5)) i = 5; return [best[0], i]; }
  // Everybody starts for somewhere else: home first, then outwards
  opening(t, i) { return [this.home[t], t ? 4 : 1, t ? 5 : 2, 3, t ? 4 : 1, 3, t ? 5 : 2, 3][i % 8]; }
  // Where a squad goes next: near, still to be won, not already crowded with friends, and above all where we are losing ground
  order(s) {
    const G = this.game, F = this.flags, t = s.t, B = G.bots.filter(b => b.squad === s && b.c.alive); let x = 0, z = 0; for (const b of B) { x += b.c.pos().x; z += b.c.pos().z; } x /= B.length || 1; z /= B.length || 1; let best = s.flag, bs = 1e9; const away = this.home[1 - t], n = F.filter(f => f.own === t).length;
    F.forEach((f, i) => { const ours = f.own === t && f.side === t && f.up > .9; if (ours && !f.near[1 - t] && Math.random() < .93 || i === away && n < 4) return; const v = Math.hypot(f.x - x, f.z - z) + this.squads[t].filter(o => o !== s && o.flag === i).length * 75 + rand(90) - (f.own === t && f.near[1 - t] ? 70 : 0); if (v < bs) { bs = v; best = i; } }); s.flag = best; s.at = G.time; return best;
  }
  safe(t, f) { return f.own === t && f.side === t && !f.near[1 - t] && !this.game.chars.some(c => c.alive && c.conscious && c.team !== t && Math.hypot(c.pos().x - f.x, c.pos().z - f.z) < 30); }
  front(t, who) {
    const s = t ? 1 : -1, F = this.flags, ok = F.filter(f => this.safe(t, f)), f = !who && ok.length && Math.random() < .8 ? ok.sort((a, b) => s * (a.x - b.x))[Math.random() < .65 ? 0 : Math.random() * ok.length | 0] : null; if (f) return [f.x + s * rand(9, 16), f.z + rand(-9, 9)]; return [s * (this.L.camp - rand(6, 20)), rand(-14, 14)];
  }
  // Every person leads a squad of their own: [who, side, what, where]
  mine(n, t) { const H = this.game.humans().filter(h => h.side === t).map(h => h.n); return this.squads[t][Math.max(0, H.indexOf(n)) % (this.squads[t].length || 1)]; }
  order4(n, t, k, x, z) { const s = this.squads?.[t]?.length && this.mine(n, t); if (!s) return; s.order = k === 'free' ? null : { k, n, x, z }; s.at = -99; for (const b of this.game.bots) if (b.squad === s) { b.path = null; b.idle = Math.random() * .6; if (!b.target) b.leave(); } }
  joined(p) { const G = this.game, b = G.bots.find(b => b.c.team === p.side && b.c.alive) || G.bots.find(b => b.c.team === p.side); if (b) G.remove(b.c); this.queue.push({ t: p.side, at: .3, p }); }
  human(q) { const G = this.game, me = !G.net || q.p.n === G.net.n; for (const c of [...G.chars]) if (c.own === q.p.n && c.isHuman) G.remove(c); G.spawn(q.t, ...this.entry(q.t, q.p), this.facing(q.t), { own: q.p.n, player: true, name: q.p.name, gun: me && G.opt.gun, side: G.opt.pistol, melee: G.opt.melee }); }

  // Out of the fight for good: dead, led away, or lying cold for too long
  lose(c, why) {
    if (c.counted) return; c.counted = true; const G = this.game, t = c.team; this.pool[t] = Math.max(0, this.pool[t] - 1); const p = c.isHuman && G.humans().find(h => h.n === c.own);
    if (this.pool[t] >= this.size - 1 || p) this.queue.push({ t, at: p ? 8 : rand(9, 14), p, old: c }); if (why === 'taken') c.leave = 4; G.scoreText();
  }
  // Small, fast things can pass through the thin ground; put them back on top
  lift() { const G = this.game; for (const i of G.items) if (i.kind === 'nade' && !i.holder && !i.stowed && (!G.net || i.own === G.net.n)) { const b = i.body, t = b.translation(), y = G.map.y(t.x, t.z); if (t.y < y - .1) { const v = b.linvel(); b.setTranslation({ x: t.x, y: y + .06, z: t.z }, true); b.setLinvel({ x: v.x * .35, y: Math.abs(v.y) * .2, z: v.z * .35 }, true); } } }

  update(dt) {
    const G = this.game; this.lift(); this.hudT = (this.hudT || 0) - dt; if (this.hudT <= 0) { this.hudT = .2; this.look(); } if (G.net && !G.net.host || G.over) return;
    for (const f of this.flags) f.near = [0, 0]; const S = this.pool.map(() => 0);
    for (const c of [...G.chars]) {
      if (!c.alive) this.lose(c, 'dead'); else if (c.cuffed || c.surrender) { c.heldT = (c.heldT || 0) + dt; if (c.cuffed && c.heldT > 5 || c.heldT > 45) this.lose(c, 'taken'); } else { c.heldT = 0; if (c.body.outT > 45 && !c.isHuman) this.lose(c, 'cold'); }
      if (c.leave !== undefined && (c.leave -= dt) <= 0) { G.remove(c); continue; } if (!c.conscious || c.surrender || c.cuffed) continue;
      const p = c.pos(); for (const f of this.flags) if (Math.hypot(p.x - f.x, p.z - f.z) < REACH) f.near[c.team]++;
    }
    for (const f of this.flags) {
      const [a, b] = f.near, d = a - b; if (d) { const t = d > 0 ? 0 : 1, k = dt * (.055 + .03 * Math.min(4, Math.abs(d))); if (!(a && b) || Math.abs(d) > 1) { if (f.side !== t && f.up > 0) f.up = Math.max(0, f.up - k); else { f.side = t; f.up = Math.min(1, f.up + k); if (f.up >= 1 && f.own !== t) { f.own = t; this.said(f, t); G.net?.ev('flag', this.flags.indexOf(f), t); } } } if (f.up <= 0 && f.own >= 0) f.own = -1; }
      else if (!a && !b) { if (f.own < 0) { f.up = Math.max(0, f.up - dt * .03); } else f.up = Math.min(1, f.up + dt * .05); } if (f.own >= 0) S[f.own]++;
    }
    if (S[0] !== S[1] && (this.drain += dt * Math.abs(S[0] - S[1])) > (this.big ? 7 : 11)) { this.drain = 0; const t = S[0] < S[1] ? 0 : 1; this.pool[t] = Math.max(0, this.pool[t] - 1); G.scoreText(); }
    for (const q of [...this.queue]) if ((q.at -= dt) <= 0) {
      const alive = G.chars.filter(c => c.team === q.t && !c.counted).length; if (alive >= this.size) { if (!q.p) this.queue.splice(this.queue.indexOf(q), 1); else { const b = G.bots.find(b => b.c.team === q.t); if (b) G.remove(b.c); } continue; }
      if (G.chars.length >= G.maxPeople) { const cam = G.player?.eye || G.cam.position, d = G.chars.filter(c => c.counted && (!c.isHuman || c === q.old)).sort((a, b) => b.pos().distanceTo(cam) - a.pos().distanceTo(cam))[0]; if (!d) { q.at = 1; continue; } G.remove(d); }
      this.queue.splice(this.queue.indexOf(q), 1); if (q.p) { if (!G.net || G.net.byN(q.p.n)) this.human(q); } else this.bot(q.t, this.entry(q.t), );
    }
    if ((this.sunk = (this.sunk || 0) - dt) < 0) { this.sunk = .5; this.raise(); }
  }
  // Ground is only a skin. Whatever slipped under it is put back on top
  raise() {
    const G = this.game, M = G.map, lift = (b, up) => { const t = b.translation(), y = M.y(t.x, t.z); if (t.y > y - .3) return false; b.setTranslation({ x: t.x, y: y + up, z: t.z }, true); b.setLinvel({ x: 0, y: 0, z: 0 }, true); G.phys.snap(b); return true; };
    for (const c of G.chars) if (!c.remote) { const t = c.pos(), y = M.y(t.x, t.z), d = y + .3 - t.y; if (d > .6) for (const p of c.list) { const q = p.body.translation(); p.body.setTranslation({ x: q.x, y: q.y + d, z: q.z }, true); p.body.setLinvel({ x: 0, y: 0, z: 0 }, true); G.phys.snap(p.body); } }
    for (const i of G.items) if (!i.holder && !i.stowed && !i.body.isSleeping() && (!G.net || i.own === G.net.n)) lift(i.body, .15);
  }
  said(f, t) { const G = this.game, mine = t === G.mySide(); G.hud.feed([[`${SIDES[t]}`, 't' + t], [` took ${f.name}`]]); G.audio.at(mine ? 'ui' : 'whistle', G.cam.position, mine ? 1 : .25); G.scoreText(); if (this.squads) for (const s of this.squads[t]) if (this.flags[s.flag] === f) s.at = Math.min(s.at, G.time - 28); }
  check() { const G = this.game; for (const t of [0, 1]) if (this.pool[t] <= 0) return G.finish(1 - t, `The ${SIDES[t].toLowerCase()} has nobody left to send`); }
  timeUp() { const [a, b] = this.pool; this.game.finish(a >= b ? 0 : 1, 'Both sides stop for the night'); }
  score() { return `${SIDES[0]} ${this.pool[0]}   ${SIDES[1]} ${this.pool[1]}`; }
  look() { const G = this.game, M = G.war ? G.map : null; this.flags.forEach((f, i) => { M?.setFlag(i, f.side, f.up); const e = G.hud.el.flags.children[i], k = f.own < 0 ? '' : 't' + f.own; if (e.className !== k) e.className = k; const s = `${Math.round(f.up * 100)}%`; if (e.dataset.u !== s) { e.dataset.u = s; e.style.setProperty('--u', s); e.style.setProperty('--c', f.side === 1 ? 'var(--red)' : 'var(--blue)'); } }); }
  pack() { return [this.pool[0], this.pool[1], ...this.flags.map(f => [f.own, f.side, Math.round(f.up * 100)])]; }
  unpack(b) { const P = [b[0] | 0, b[1] | 0]; if (P[0] !== this.pool[0] || P[1] !== this.pool[1]) { this.pool = P; this.game.scoreText(); } this.flags.forEach((f, i) => { const r = b[2 + i]; if (!Array.isArray(r)) return; f.own = clamp(r[0] | 0, -1, 1); f.side = clamp(r[1] | 0, -1, 1); f.up = clamp(+r[2] || 0, 0, 100) / 100; }); }
}
