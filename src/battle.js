// The battlefield mode: two sides, five flags, and a number of people each side can afford to lose.
import { V, clamp, rand, pick } from './physics.js';
import { FLAGS } from './field.js';

export const SIDES = ['Army', 'Militia'], SIZE = 6, POOL = 45;
const KIT = [['rifle', 'burst', 'saw', 'marksman', 'carbine', 'thumper', 'belt', 'kolibri'], ['battle', 'lmg', 'truba', 'orlov', 'drum', 'heavyrifle', 'brick', 'hunter']], REACH = 9;

export class Battle {
  constructor(game) { this.game = game; this.size = SIZE; document.getElementById('flags').replaceChildren(...FLAGS.map(f => { const e = document.createElement('i'); e.textContent = f.k; return e; })); this.flags = []; this.pool = [POOL, POOL]; this.queue = []; }
  start(lead, human) {
    this.size = this.game.light ? 4 : SIZE; const G = this.game, full = Math.round(POOL * this.size / SIZE); this.pool = [full, full]; /* a phone fields four a side */ this.queue = []; this.drain = 0; this.kitN = [0, 3]; this.flags = FLAGS.map(f => ({ ...f, own: -1, side: -1, up: 0, near: [0, 0] })); this.look();
    G.hud.announce('Take the flags', 3); G.set('goal', 'Stand by a flag to take it. The side holding more of them wears the other down');
    if (!lead) return; const want = [[], []]; for (const p of G.humans()) (want[p.side].length < this.size ? want[p.side] : want[1 - p.side]).push(p);
    for (const t of [0, 1]) { const H = want[t], n = !G.net || G.opt.bots ? this.size - H.length : 0; H.forEach((p, i) => human(p, t, this.line(t, i), this.facing(t))); for (let i = 0; i < n; i++) this.bot(t, this.line(t, i + H.length), i); }
    G.scoreText(); G.audio.at('whistle', G.player?.eye || G.cam.position, .35);
  }
  facing(t) { return t ? Math.PI / 2 : -Math.PI / 2; }
  line(t, i) { return [(t ? 1 : -1) * (128 + (i % 2) * 2.4), -9 + i * 3.6]; } // drawn up at the camp, next to the cars
  bot(t, at, i) {
    const G = this.game, k = KIT[t][this.kitN[t]++ % KIT[t].length], c = G.spawn(t, at[0], at[1], this.facing(t), { gun: k, skill: rand(.75, 1.05), role: 'roam', side: pick(['pistol', 'veteran', 'machine']) }); if (!c) return null;
    c.bot.flag = this.pick(t, i); c.bot.mate = i === 0; c.bot.nades = Math.random() < .7 ? 1 + (Math.random() * 2 | 0) : 0; c.bot.smokes = Math.random() < .5 ? 1 : 0; if (Math.random() < .22) G.gadgets.smoke(c, true); return c;
  }
  // Fresh people come up behind the line, or at a flag their side holds with nobody hostile near it
  entry(t) {
    const s = t ? 1 : -1, safe = this.flags.filter(f => f.own === t && !f.near[1 - t] && f.side === t && !this.game.chars.some(c => c.alive && c.team !== t && Math.hypot(c.pos().x - f.x, c.pos().z - f.z) < 34)); if (safe.length && Math.random() < .6) { const f = pick(safe); return [f.x + s * rand(8, 13), f.z + rand(-6, 6)]; }
    const home = this.flags[t ? 4 : 3]; return [s * (home.own === t ? rand(108, 115) : rand(126, 134)), rand(-11, 11)];
  }
  // Where the next one goes: first everybody to their own share, later wherever something is still to be won or lost
  pick(t, i) {
    const F = this.flags, home = t ? 4 : 3, away = t ? 3 : 4; if (i !== undefined) return [1, home, t ? 2 : 0, 1, t ? 0 : 2, home][i % 6]; const n = F.filter(f => f.own === t).length, want = F.map((f, k) => k).filter(k => (F[k].own !== t || F[k].near[1 - t]) && (k !== away || n > 2));
    return want.length ? pick(want) : pick([0, 1, 2]);
  }
  joined(p) { const G = this.game, b = G.bots.find(b => b.c.team === p.side && b.c.alive) || G.bots.find(b => b.c.team === p.side); if (b) G.remove(b.c); this.queue.push({ t: p.side, at: .3, p }); }
  human(q) { const G = this.game, me = !G.net || q.p.n === G.net.n; for (const c of [...G.chars]) if (c.own === q.p.n && c.isHuman) G.remove(c); G.spawn(q.t, ...this.entry(q.t), this.facing(q.t), { own: q.p.n, player: true, name: q.p.name, gun: me && G.opt.gun, side: G.opt.pistol, melee: G.opt.melee }); }

  // Out of the fight for good: dead, led away, or lying cold for too long
  lose(c, why) {
    if (c.counted) return; c.counted = true; const G = this.game, t = c.team; this.pool[t] = Math.max(0, this.pool[t] - 1); const p = c.isHuman && G.humans().find(h => h.n === c.own);
    if (this.pool[t] >= this.size - 1 || p) this.queue.push({ t, at: p ? 6 : rand(9, 14), p, old: c }); if (why === 'taken') c.leave = 4; G.scoreText();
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
    if (S[0] !== S[1] && (this.drain += dt * Math.abs(S[0] - S[1])) > 11) { this.drain = 0; const t = S[0] < S[1] ? 0 : 1; this.pool[t] = Math.max(0, this.pool[t] - 1); G.scoreText(); }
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
  said(f, t) { const G = this.game, mine = t === G.mySide(); G.hud.feed([[`${SIDES[t]}`, 't' + t], [` took ${f.name}`]]); G.audio.at(mine ? 'ui' : 'whistle', G.cam.position, mine ? 1 : .25); G.scoreText(); }
  check() { const G = this.game; for (const t of [0, 1]) if (this.pool[t] <= 0) return G.finish(1 - t, `The ${SIDES[t].toLowerCase()} has nobody left to send`); }
  timeUp() { const [a, b] = this.pool; this.game.finish(a >= b ? 0 : 1, 'Both sides stop for the night'); }
  score() { return `${SIDES[0]} ${this.pool[0]}   ${SIDES[1]} ${this.pool[1]}`; }
  look() { const G = this.game, M = G.ground; this.flags.forEach((f, i) => { M?.setFlag(i, f.side, f.up); const e = G.hud.el.flags.children[i], k = f.own < 0 ? '' : 't' + f.own; if (e.className !== k) e.className = k; const s = `${Math.round(f.up * 100)}%`; if (e.dataset.u !== s) { e.dataset.u = s; e.style.setProperty('--u', s); e.style.setProperty('--c', f.side === 1 ? 'var(--red)' : 'var(--blue)'); } }); }
  pack() { return [this.pool[0], this.pool[1], ...this.flags.map(f => [f.own, f.side, Math.round(f.up * 100)])]; }
  unpack(b) { const P = [b[0] | 0, b[1] | 0]; if (P[0] !== this.pool[0] || P[1] !== this.pool[1]) { this.pool = P; this.game.scoreText(); } this.flags.forEach((f, i) => { const r = b[2 + i]; if (!Array.isArray(r)) return; f.own = clamp(r[0] | 0, -1, 1); f.side = clamp(r[1] | 0, -1, 1); f.up = clamp(+r[2] || 0, 0, 100) / 100; }); }
}
