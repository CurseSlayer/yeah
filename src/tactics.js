// How bots fight: get behind something, look out in short spells, shoot to keep heads down while others move, throw grenades at
// whoever will not come out, pull back to patch themselves up, and stop fighting when it is no longer worth dying for.
import { V, clamp, rand, pick, angDiff, STATIC } from './physics.js';
import { Item } from './items.js';

export const Tactics = {
  // Called for every round that passes close by
  underFire(by, k) {
    const c = this.c, d = by ? by.eye.distanceTo(c.eye) : 20; if (by && !this.game.foes(c, by)) return; this.alert = Math.max(this.alert || 0, 4); this.hotT = 6; this.heat = (this.heat || 0) + k;
    if (by && !this.target) { const e = Math.min(9, d * .1); this.last = by.pos().clone().add(V(rand(-e, e), 0, rand(-e, e))); this.lost = Math.min(this.lost, 1); this.path = this.spotTo ? this.path : null; }
    if (!this.spotTo && !this.inCover() && Math.random() < .5 + k) this.rethink = 0;
  },
  inCover() { const s = this.spot_; if (!s) return false; const p = this.c.pos(); return Math.hypot(p.x - s.x, p.z - s.z) < 1.5; },
  mates() { return this.game.chars.filter(o => o !== this.c && o.team === this.c.team && o.alive && o.conscious && !o.surrender && !o.cuffed); },
  // Is somebody on our side busy with them right now?
  covered() { return this.game.bots.some(b => b !== this && b.c.team === this.c.team && b.c.state === 'up' && b.c.pos().distanceTo(this.c.pos()) < 40 && this.game.time - (b.shotT || -9) < 1.6) || this.game.player?.team === this.c.team && this.game.time - (this.game.player.shotT || -9) < 1.6; },

  // The best thing nearby to be behind. how: 'near' to survive, 'up' to gain ground, 'flank' to come from the side, 'back' to get away
  pickCover(from, how, about) {
    const c = this.c, G = this.game, p = c.pos(), R = how === 'near' ? 11 : how === 'back' ? 26 : 20, D = Math.hypot(from.x - p.x, from.z - p.z), taken = G.bots.filter(b => b !== this && b.spot_ && b.c.alive).map(b => b.spot_), ax = (p.x - from.x) / (D || 1), az = (p.z - from.z) / (D || 1); let best = null, bs = -1e9;
    for (const s of G.map.covers) {
      const dx = s.x - p.x, dz = s.z - p.z, l = Math.hypot(dx, dz); if (l > R) continue; const tx = from.x - s.x, tz = from.z - s.z, L = Math.hypot(tx, tz); if (L < 5) continue; const f = (tx * s.nx + tz * s.nz) / L; if (f < .6) continue;
      if (about && Math.hypot(s.x - about[0], s.z - about[1]) > about[2]) continue; let v = f * 5 + (s.end ? 1.5 : 0) + (s.low ? 1 : 0) + rand(2) - l * (how === 'near' ? 1.1 : .32) - Math.abs(clamp(L, 9, 34) - L) * .3;
      const side = Math.acos(clamp((-tx * ax - tz * az) / L, -1, 1)); if (how === 'up') v += (D - L) * .9 - side * 2; else if (how === 'flank') v += (side > .5 && side < 2 ? 9 : side * 6) - Math.max(0, L - D) * .4; else if (how === 'back') v += (L - D) * .8;
      if (s === this.spot_ && how !== 'near') v -= 12; for (const t of taken) { const q = Math.hypot(t.x - s.x, t.z - s.z); if (q < 1.6) v -= 20; else if (q < 4) v -= 2; } if (v > bs) { bs = v; best = s; }
    }
    return best;
  },
  take(s, how) { if (!s) return false; this.spot_ = s; this.spotTo = how; this.go(s.x, s.z); this.phase = 'hide'; this.phaseT = rand(.3, .9); this.peeks = 0; this.side = undefined; return !!this.path || (this.spotTo = null, false); },
  leave() { this.spot_ = null; this.spotTo = null; this.path = null; this.c.ctl.crouch = false; },
  // Which end of a tall piece of cover looks out on them
  openSide(from) {
    const s = this.spot_, G = this.game, y = G.map.y(s.x, s.z) + 1.45, t = V(from.x, G.map.y(from.x, from.z) + 1.1, from.z), out = []; for (const k of [1, -1]) { const o = V(s.x - s.nz * k * 1.05, y, s.z + s.nx * k * 1.05); if (!G.map.free(o.x, o.z)) continue; const d = V().subVectors(t, o), l = d.length(), h = G.phys.cast(o, d.divideScalar(l), l, STATIC); out.push([h ? h.t : l + 1, k]); }
    out.sort((a, b) => b[0] - a[0]); return out[0] && out[0][0] > 6 ? out[0][1] : 0;
  },
  station(x, z, dt) { const p = this.c.pos(), dx = x - p.x, dz = z - p.z, l = Math.hypot(dx, dz); if (l > .12) { const k = Math.min(1, l * 2.2) / l; this.push(dx * k, dz * k); } return l; },

  // The whole of moving in a fight. Returns true while there is one
  battleMove(dt, t, look) {
    const c = this.c, ctl = c.ctl, G = this.game, from = t ? t.pos() : this.last, gun = c.gun; this.hotT = Math.max(0, (this.hotT || 0) - dt); this.heat = Math.max(0, (this.heat || 0) - dt * .5);
    if (!from || this.unarmed || !gun || gun.def.melee || !t && this.lost > (this.game.war ? 9 : 7) && !this.hotT) { if (this.spot_) this.leave(); return false; }
    const d = Math.hypot(from.x - c.pos().x, from.z - c.pos().z), hurt = c.bleeding > .25 || c.blood < 74 || c.body.felt > .6, empty = !gun.chambered || c.acts.length > 0; this.rethink = (this.rethink ?? 0) - dt;
    if (d < 5 && t) { this.leave(); ctl.mz = d < 3 ? -.7 : 0; this.strafeT -= dt; if (this.strafeT <= 0) { this.strafeT = rand(.5, 1.2); this.strafe = pick([-1, 1]); } ctl.mx = this.strafe * .7; return true; } // too close to do anything but shoot
    if (this.rethink <= 0 && !this.spotTo) {
      this.rethink = rand(1.1, 1.8); const safe = this.inCover(); let s = null, how = null; const bold = this.nerve - c.supp * .7 - (hurt ? .5 : 0), away = c.body.best(c.med) || c.bleeding > .06;
      if (!safe) { how = c.supp > .5 || hurt ? 'near' : 'up'; s = this.pickCover(from, how) || this.pickCover(from, 'near'); }
      else if (hurt && away && !this.fled && (c.supp > .3 || d < 14)) { how = 'back'; s = this.pickCover(from, 'back'); this.fled = !!s; if (s && Math.random() < .7) G.voice(c, 'back'); }
      else if (this.peeks > this.patience && !hurt && bold > .25 && (this.covered() || c.supp < .1)) { how = Math.random() < .55 ? 'flank' : 'up'; s = this.pickCover(from, how) || this.pickCover(from, 'up'); if (s && this.mates().length && Math.random() < .6) G.voice(c, 'move'); }
      if (s && this.take(s, how)) this.patience = 2 + Math.random() * 3 * (1.3 - this.nerve) | 0; if (!hurt) this.fled = false;
    }
    if (this.spotTo && this.path) { // on the way: run if they can see you, walk and shoot if a friend keeps them busy
      const dash = this.spotTo !== 'up' || c.supp > .25 || !t || empty; ctl.crouch = false; const more = this.follow(dt, dash && c.supp < 1.3 && d > 7 ? null : look); ctl.sprint = more && dash; ctl.ads = !dash && !!t && d > 6; if (!this.path) this.spotTo = null; return true;
    }
    this.spotTo = null; const s = this.spot_; if (!s || !this.inCover()) { // nothing to get behind: keep low and keep shifting
      this.strafeT -= dt; if (this.strafeT <= 0) { this.strafeT = rand(.6, 1.7); this.strafe = pick([-1, 0, 1, 1, -1]); this.duck = Math.random() < (d > 25 ? .65 : .35) + c.supp * .4; } ctl.crouch = this.duck && d > 6; ctl.mx = this.strafe * .8 * (ctl.crouch ? .4 : 1); if (t) ctl.mz = d > 40 && c.supp < .3 ? .7 : 0; else if (this.path) { ctl.mx = 0; this.follow(dt, look); } ctl.ads = !!t && d > 5; return true;
    }
    // Behind something. Hide, then look out for a moment, then hide again
    this.phaseT -= dt; const busy = empty || c.aid || c.brace?.hand || c.supp > 1.05 - this.nerve * .25; if (this.side === undefined) this.side = s.low ? 0 : this.openSide(from); if (!s.low && !this.side) { this.spot_ = null; this.rethink = Math.min(this.rethink, .4); return true; }
    if (this.phase === 'hide') { if (busy) this.phaseT = Math.max(this.phaseT, rand(.25, .7)); if (this.phaseT <= 0) { this.phase = 'peek'; this.peeks = (this.peeks || 0) + 1; this.phaseT = rand(1.6, 3.1) * (gun.def.scope || gun.def.lens?.mag > 2 ? 1.5 : 1) * (1.25 - c.supp * .5); this.blind = 0; this.shotN = 0; } }
    else if (busy || this.phaseT <= 0) { this.phase = 'hide'; this.phaseT = rand(.6, 1.7) * (1 + c.supp) * (1.4 - this.nerve * .6); }
    const out = this.phase === 'peek', k = s.low ? 0 : out ? this.side * .85 : -this.side * .12; this.station(s.x - s.nz * k, s.z + s.nx * k, dt); ctl.crouch = s.low ? !out || c.supp > .7 : false; ctl.ads = out && d > 5; if (out && !s.low) ctl.lean = clamp(-(Math.cos(c.yaw) * -s.nz - Math.sin(c.yaw) * s.nx) * -this.side, -1, 1) * .6; if (!out && !c.aid && hurt && !t) this.care(dt);
    if (out && !t) this.keepDown(dt, d);
    if (!out && !this.throwing && this.smokes > 0 && (c.supp > .9 || hurt && c.supp > .4) && d > 14 && Math.random() < dt * .6) { this.smokes--; this.lob(V().copy(from).sub(c.pos()).setLength(Math.min(9, d * .4)).add(c.pos()), 'smoke'); }
    if (!out && this.nades > 0 && (this.nadeT = (this.nadeT || rand(1, 3)) - dt) <= 0) { this.nadeT = rand(2.5, 5); if (d > 10 && d < 27 && this.lost < 7 && (this.lost > 1.2 || Math.random() < .3)) this.lob(from, c.team === 1 && Math.random() < .3 ? 'petrol' : 'frag'); }
    return true;
  },
  // Nobody to be seen, but they were just there: rounds over their heads buy time for everyone else
  keepDown(dt, d) { const c = this.c, g = c.gun; if (!g || this.lost < .5 || this.lost > 7 || d < 8 || !this.mates().length) return; if (this.wantSupp === undefined || this.supprT === undefined || (this.supprT -= dt) <= 0) { this.supprT = 3; this.wantSupp = Math.random() < (g.def.cap > 45 ? .9 : g.def.pump || !g.fireAuto ? .15 : .5) && (c.spare[g.type]?.length || g.mag > g.def.cap * .5); } this.supprOn = this.wantSupp; },
  // Somebody moved on while we were walking to them
  heel() { const O = this.squad?.order; if (O?.k !== 'follow' || !this.path || !this.goal) return; const L = this.game.chars.find(o => o.isHuman && o.own === O.n && o.alive); if (L && Math.hypot(L.pos().x - this.goal[0], L.pos().z - this.goal[1]) > 9) { this.path = null; this.idle = 0; } },
  // A medic goes to whoever needs one: the badly hurt first, and near ones before far ones
  tend(dt) {
    const c = this.c, G = this.game, ctl = c.ctl; if ((this.tendT = (this.tendT || 0) - dt) <= 0) {
      this.tendT = 1.2; const p = c.pos(); let best = null, bs = 1e9; for (const o of G.chars) { if (o === c || o.team !== c.team || !o.alive || o.ride || o.cuffed) continue; const bad = o.remote ? o.bleeding > .08 : o.body.arrest || o.bleeding > .08 || !o.conscious && !!o.body.best(c.med); if (!bad) continue; const d = Math.hypot(o.pos().x - p.x, o.pos().z - p.z); if (d > 48 || G.bots.some(b => b !== this && b.tending === o && b.c.alive && b.c.conscious)) continue; const v = d - (o.isHuman ? 14 : 0) - (o.conscious ? 0 : 6) - (o === this.tending ? 8 : 0); if (v < bs) { bs = v; best = o; } }
      if (best && best !== this.tending && Math.random() < .5) G.voice(c, 'move'); this.tending = best; }
    const o = this.tending; if (!o || !o.alive) { this.tending = null; return false; } const q = o.pos(), d = Math.hypot(q.x - c.pos().x, q.z - c.pos().z);
    if (d > 1.35) { if (!this.path || !this.goal || Math.hypot(this.goal[0] - q.x, this.goal[1] - q.z) > 1.5) this.go(q.x, q.z); if (!this.path && d > 3) { this.tending = null; return false; } ctl.crouch = false; if (this.path) this.follow(dt, null); else this.station(q.x, q.z); ctl.sprint = d > 9; return true; }
    this.path = null; ctl.crouch = true; c.real(); if (!c.aid) { const k = o.remote ? (c.med.bandage > 0 ? 'bandage' : null) : o.body.arrest ? 'cpr' : o.body.best(c.med); if (!k || !c.startAid(k, o)) { this.tending = null; this.tendT = 3; } } return true;
  },
  care(dt) { const c = this.c; if (!c.aid && (this.careT = (this.careT || 0) - dt) <= 0) { this.careT = 1; if (c.bleeding > .06 || c.body.best(c.med)) c.autoAid(); } },

  // A grenade over the top. The arm is the same one the player throws with
  lob(at, type = 'frag') {
    const c = this.c, G = this.game, s = 'L'; if (c.hands.L.item || !c.handOk('L') || c.acts.length || c.brace || this.throwing) return; if (this.mates().some(o => o.pos().distanceTo(at) < 8) || G.chars.some(o => o.team === 2 && o.pos().distanceTo(at) < 8)) return;
    if (type !== 'smoke') { this.nades--; G.voice(c, 'nade'); } c.take(new Item(G, 'nade', type, c.at('hand' + s, 0, 0, 0)), s); this.throwing = { t: .75, at: V(at.x, at.y, at.z) };
  },
  throwStep(dt) {
    const T = this.throwing, c = this.c, G = this.game, h = c.hands.L; T.t -= dt; if (!h.item || h.item.kind !== 'nade' || c.surrender) { this.throwing = null; return; } c.ctl.crouch = false; const p = c.eye, d = Math.hypot(T.at.x - p.x, T.at.z - p.z), yaw = Math.atan2(-(T.at.x - p.x), -(T.at.z - p.z)); c.yaw += clamp(angDiff(yaw, c.yaw), -dt * 7, dt * 7); if (T.t < .45) h.wind = 1;
    if (T.t <= 0) { this.throwing = null; const it = h.item, o = V().copy(p).addScaledVector(c.flat, .55); o.y += .22; c.throwItem('L'); it.body.setTranslation(o, true); G.phys.snap(it.body); const fl = clamp(d / 13, .7, 1.9), e = d * .045; it.body.setLinvel(V((T.at.x + rand(-e, e) - o.x) / fl, (T.at.y + .1 - o.y) / fl + 4.905 * fl, (T.at.z + rand(-e, e) - o.z) / fl), true); this.phase = 'hide'; this.phaseT = 2; }
  },
  // Live grenade about? Get away from it
  dodge() { const p = this.c.pos(), m = this.game.gadgets.danger(p); if (m) return m; for (const i of this.game.items) if (i.kind === 'nade' && i.type !== 'smoke' && i.fuse != null && (!i.holder || i.last && i.holder !== this.c) && !i.boom) { const t = i.body.translation(), d = Math.hypot(t.x - p.x, t.z - p.z); if (d < 5.5) return [(p.x - t.x) / (d || 1), (p.z - t.z) / (d || 1)]; } return null; },

  // ---- giving up ----
  // Rare on purpose. Being shot at makes people duck, not quit: it takes a gun in the face with nothing left to answer it, or being
  // badly hurt, alone and out of rounds all at once. More than half of them never do, whatever happens
  hopeless() {
    const c = this.c, alone = this.mates().filter(o => o.pos().distanceTo(c.pos()) < 34).length === 0, hurt = clamp((66 - c.blood) / 30, 0, 1) + (c.legsOut === 2 ? .5 : c.legsOut ? .25 : 0) + (c.hp.armR <= 0 ? .5 : 0) + Math.max(0, c.body.felt - .5) * .5, dry = !c.gun || !c.gun.chambered && !(c.spare[c.gun.type]?.length || c.loose[c.gun.type] || c.gun.mag) && !c.slots[2];
    return { alone, hurt, dry };
  },
  // ---- the last grenade ----
  // Down, badly hurt, and with enemies nearly on top of them, a very few pull the pin and hold on to it. They make up their mind once.
  // Never with their own people or a captive close by. There are three seconds or so to get away, or to hit the hand that holds it
  lastStand(dt) {
    const c = this.c, G = this.game; if (this.grim) { c.press('R', false); return c.conscious; }
    if ((this.grimT = (this.grimT || 0) - dt) > 0) return false; this.grimT = .4; const odds = [0, .14, .5][G.opt.last ?? 1]; if (this.grim === false || !odds || c.team > 1 || G.mode === 'homicide' || G.over || !c.conscious || c.surrender || c.cuffed || c.immortal || c.ride || c.state !== 'down' && c.legsOut < 2 || c.aid || (this.nades ?? 1) < 1) return false;
    if (this.hopeless().hurt < 1.1) return false; const s = ['L', 'R'].find(s => c.handOk(s)); if (!s) return false; const near = (r, f) => G.chars.some(o => o !== c && o.alive && f(o) && o.pos().distanceTo(c.pos()) < r); if (!near(5.5, o => G.foes(c, o) && o.conscious && !o.surrender && !o.cuffed) || near(8, o => !G.foes(c, o))) return false;
    this.grim = this.nerve > .45 && Math.random() < odds; if (!this.grim) return false; c.cancelActs(); c.drop(s); const it = new Item(G, 'nade', 'frag', c.at('hand' + s, 0, 0, 0)); c.take(it, s, true); if (c.hands[s].item !== it) { it.dispose(); return false; }
    this.nades = (this.nades ?? 1) - 1; it.owner = c; it.last = true; it.fuse = 3.4; G.audio.at('pin', c.eye, 1); G.voice(c, 'nade'); G.warn(c.pos(), 9, `${c.name} has pulled the pin. Get away from them`, c); return true;
  },
  stubborn() { return this.grim || this.nerve > [0, .56, .92][this.game.opt.yield ?? 1]; },
  waver(dt) {
    const c = this.c, G = this.game; if (G.mode === 'homicide' || c.team > 1 || c.surrender || c.cuffed || !c.conscious || G.over || c.immortal || c.ride || this.stubborn()) return;
    if ((this.wavT = (this.wavT || 0) - dt) > 0) return; this.wavT = .25; const foes = G.chars.filter(o => G.foes(c, o) && o.alive && o.conscious && !o.surrender && !o.cuffed && o.state === 'up'); let by = null, near = 0;
    for (const o of foes) { const g = o.gun; if (!g || g.def.melee || !g.chambered) continue; const d = o.eye.distanceTo(c.eye), to = V().subVectors(c.parts.chest.p, o.eye).normalize(); if (d < 7 && o.fwd.dot(to) > .985 && this.sees(o)) { const v = d < 3.5 ? 1 : .7; if (v > near) { near = v; by = o; } } }
    const { alone, hurt, dry } = this.hopeless(), beaten = (dry ? .7 : 0) + hurt * .6 + (alone ? .2 : 0) + (c.state === 'down' ? .3 : 0) - (c.gun?.chambered && !c.stagger ? .35 : 0), pin = c.supp > 1 && alone && hurt > .6 && dry ? .35 : 0;
    const push = near * Math.max(0, beaten) + pin; this.fold = clamp((this.fold || 0) + (push > .05 ? push * .25 * (G.opt.yield === 2 ? 2.2 : 1) : -.05), 0, 9);
    if (this.fold > 1.5 + this.nerve * 3) { this.fold = 0; const who = by || foes.sort((a, b) => a.pos().distanceTo(c.pos()) - b.pos().distanceTo(c.pos()))[0] || G.player; G.yieldUp(c, who, true); }
  },
  // Somebody has their hands up and nothing else is going on
  collect(dt) {
    const c = this.c, G = this.game; if (G.mode === 'yard' && c.mood !== 'enemy' && c.team !== 0) return false; if ((this.colT = (this.colT || 0) - dt) <= 0) { this.colT = 1.2; this.prize = G.chars.filter(o => o.surrender && !o.cuffed && o.alive && o.team !== c.team && o.team < 2 && c.team < 2 && o.pos().distanceTo(c.pos()) < 16 && !G.bots.some(b => b !== this && b.prize === o)).sort((a, b) => a.pos().distanceTo(c.pos()) - b.pos().distanceTo(c.pos()))[0] || null; if (this.prize) { const p = this.prize.pos(); this.go(p.x, p.z); } }
    const o = this.prize; if (!o || !o.surrender || o.cuffed || !o.alive) { this.prize = null; return false; } const d = Math.hypot(o.pos().x - c.pos().x, o.pos().z - c.pos().z); if (d > 1.5 && this.path) this.follow(dt, d < 6 ? o.eye : null, 1.2); if (d < 6) this.aimAt(o.parts.chest.p, dt, 4); if (d < 1.9) { this.tapeT = (this.tapeT || 0) + dt; c.ctl.crouch = true; if (this.tapeT > 1.6) { this.tapeT = 0; this.prize = null; this.path = null; G.cuff(c, o); } } return true;
  },
  // ---- the battlefield ----
  frontGoal() {
    const c = this.c, G = this.game, F = G.battle.flags, t = c.team; if (!F.length) return null; const S = this.squad, O = S?.order; if (O) {
      const L = O.k === 'follow' && G.chars.find(o => o.isHuman && o.own === O.n && o.alive), p = L ? L.pos() : O.k === 'hold' ? O : null; if (p) { const a = (this.slot || 0) * 1.3 + 1, d = Math.hypot(p.x - c.pos().x, p.z - c.pos().z); this.idle = .5; if (L && !L.ride && d < 6) { c.ctl.crouch = L.crouchV > .5; return null; } if (!L && d < 9) return null; if (!L) { const s = this.pickFlagSpot(p, V((t ? -1 : 1) * (G.map.L.camp - 9), 0, p.z)); if (s) return [s.x, s.z]; } return [p.x + Math.cos(a) * 3.4, p.z + Math.sin(a) * 3.4]; }
    } if (S) { const q = F[S.flag], won = q.own === t && q.side === t && q.up > .9 && !q.near[1 - t]; if (won && G.time - S.at > 25 || G.time - S.at > 150) G.battle.order(S); this.flag = S.flag; } let f = F[this.flag ?? 0]; const done = x => x.own === t && x.side === t && x.up > .9 && !x.near[1 - t];
    if (!S && done(f) && Math.random() < (this.role === 'guard' ? .05 : .4)) { const o = F.filter(x => !done(x)); if (o.length) { f = o.sort((a, b) => Math.hypot(a.x - c.pos().x, a.z - c.pos().z) - Math.hypot(b.x - c.pos().x, b.z - c.pos().z))[Math.random() < .7 ? 0 : o.length - 1]; this.flag = F.indexOf(f); } }
    const foe = V((t ? -1 : 1) * (G.map.L.camp - 9), 0, f.z), s = Math.random() < .75 && this.pickFlagSpot(f, foe); return s ? [s.x, s.z] : [f.x + rand(-6, 6), f.z + rand(-6, 6)];
  },
  pickFlagSpot(f, foe) { let best = null, bs = -1e9; for (const s of this.game.map.covers) { const l = Math.hypot(s.x - f.x, s.z - f.z); if (l > 8.5) continue; const dx = foe.x - s.x, dz = foe.z - s.z, v = (dx * s.nx + dz * s.nz) / Math.hypot(dx, dz) * 3 + rand(4) + (s.end ? 1 : 0); if (v > bs && !this.game.bots.some(b => b !== this && b.goal && Math.hypot(b.goal[0] - s.x, b.goal[1] - s.z) < 1.5)) { bs = v; best = s; } } return best; },
};
