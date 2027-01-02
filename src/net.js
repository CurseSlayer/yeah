// Shared play. Everybody simulates their own body at full rate and sends poses; the host also runs the bots, the round and the clock.
// Loose things (balls, doors, dropped guns) are simulated by whoever touched them last. Shots, hits and sounds travel as numbered
// events that are repeated until every player has confirmed them, so a lost packet never loses a bullet.
import { NADES } from './gadgets.js';
import { V, Q, clamp, RAPIER } from './physics.js';
import { Item, GUNS, GUN_KEYS, BALLS } from './items.js';
import { code, decode } from './attach.js';
import { ARMOR_KEYS } from './armor.js';
import { spray } from './character.js';
import { ROUND_KEYS } from './ballistics.js';
import { MED, MED_KEYS } from './health.js';
import { JUNK_KEYS } from './props.js';
import { UNIFORMS, JOBS } from './uniforms.js';

const figure = h => ({ seed: h[2] >>> 0, cm: clamp(h[3] | 0, 160, 208), build: clamp(h[4] | 0, 0, 100), uni: uniOf(h[5]) });
const uniOf = v => clamp(v | 0, 0, UNIFORMS.length - 1);
const JOB_KEYS = Object.keys(JOBS);
const NPCS = ['dummy', 'enemy', 'friend', 'civilian', 'corpse', 'heavy', 'big', 'small'];
const KINDS = ['gun', 'mag', 'shell', 'ball', 'nade', 'prop', 'med', 'junk', 'armor'], BALL_KEYS = Object.keys(BALLS), PROP0 = 0xf000;
const SOUNDS = ['magin', 'magout', 'boltback', 'boltfwd', 'shellin', 'dry', 'pickup', 'punch', 'doorkick', 'fall', 'bone', 'gore', 'tape', 'voice', 'pin', 'whoosh'];
const DELAY = 110, MAX = 3800, SILENT = 20000, r3 = v => Math.round(v * 1000) / 1000, _q = Q(), _v = V(), _ax = V();
const clip = (s, n) => String(s ?? '').replace(/[^\p{L}\p{N} ._'-]/gu, '').trim().slice(0, n);
export const cleanName = s => clip(s, 12) || 'Player';

class Pack {
  constructor(n) { this.b = new Uint8Array(n); this.d = new DataView(this.b.buffer); this.o = 0; }
  u8(v) { this.d.setUint8(this.o, clamp(Math.round(v), 0, 255)); this.o++; } i8(v) { this.d.setInt8(this.o, clamp(Math.round(v), -127, 127)); this.o++; }
  u16(v) { this.d.setUint16(this.o, v); this.o += 2; } i16(v) { this.d.setInt16(this.o, clamp(Math.round(v), -32767, 32767)); this.o += 2; }
  pos(p) { const x = Math.round(clamp(p.x, -780, 780) * 330), z = Math.round(clamp(p.z, -780, 780) * 330); this.u8((x >> 16 & 15) << 4 | z >> 16 & 15); this.i16(x << 16 >> 16); this.i16(p.y * 330); this.i16(z << 16 >> 16); } vel(v) { this.i8(v.x * 8); this.i8(v.y * 8); this.i8(v.z * 8); }
  quat(q) { const c = [q.x, q.y, q.z, q.w]; let m = 0; for (let i = 1; i < 4; i++) if (Math.abs(c[i]) > Math.abs(c[m])) m = i; const s = c[m] < 0 ? -1 : 1; let v = m, k = 0; for (let i = 0; i < 4; i++) if (i !== m) { v += clamp(Math.round(c[i] * s * 722) + 512, 0, 1023) * 4 * 1024 ** k; k++; } this.d.setUint32(this.o, v); this.o += 4; }
  text() { let s = ''; for (let i = 0; i < this.o; i++) s += String.fromCharCode(this.b[i]); return btoa(s); }
}
class Unpack {
  constructor(t) { const s = atob(t); this.n = s.length; const b = new Uint8Array(s.length); for (let i = 0; i < s.length; i++) b[i] = s.charCodeAt(i); this.d = new DataView(b.buffer); this.o = 0; }
  u8() { return this.d.getUint8(this.o++); } i8() { return this.d.getInt8(this.o++); } u16() { this.o += 2; return this.d.getUint16(this.o - 2); } i16() { this.o += 2; return this.d.getInt16(this.o - 2); }
  pos() { const h = this.u8(), up = (v, n) => ((n << 28 >> 28) * 65536 + (v & 65535)) / 330, x = this.i16(), y = this.i16(), z = this.i16(); return V(up(x, h >> 4), y / 330, up(z, h & 15)); } vel() { return V(this.i8() / 8, this.i8() / 8, this.i8() / 8); }
  quat() { const v = this.d.getUint32(this.o); this.o += 4; const m = v & 3, c = [0, 0, 0, 0]; let k = 0, s = 0; for (let i = 0; i < 4; i++) if (i !== m) { const x = ((Math.floor(v / (4 * 1024 ** k)) & 1023) - 512) / 722; c[i] = x; s += x * x; k++; } c[m] = Math.sqrt(Math.max(0, 1 - s)); return Q().set(...c).normalize(); }
}

export class Net {
  constructor(game, link, { host, code, name, side, fig }) {
    Object.assign(this, { game, link, host, code, name, side, fig, n: host ? 0 : -1, rid: host ? 1 : -1, hostId: host ? link.id : null, players: new Map(), things: new Map(), dead: new Set(), out: [], evN: 0, ctr: 0, pulls: new Map(), next: 0, turn: 0, stepN: 0, simT: performance.now(), born: performance.now(), full: [] });
    if (host) this.players.set(link.id, { id: link.id, n: 0, name, side, fig, me: true });
    link.onPacket = (f, p) => { try { this.receive(f, p); } catch (e) { console.warn('bad packet', e); } };
    link.onLeave = id => this.leave(id); link.onFail = m => game.netLost(m);
    game.audio.tap = (s, p, g, o) => { const i = SOUNDS.indexOf(s); if (i >= 0 && !this.echo) this.ev('s', i, r3(p.x), r3(p.y), r3(p.z), r3(g), o?.kind || 0, r3(o?.pitch || 1)); };
  }
  close() { this.game.audio.tap = null; this.link.onLeave = this.link.onFail = this.link.onPacket = () => {}; this.link.close(); }
  char(idx) { return this.game.chars.find(c => c.idx === idx); }
  byN(n) { for (const p of this.players.values()) if (p.n === n) return p; }
  playT(n, more = 0) { return this.simT - (this.byN(n)?.off ?? 0) - DELAY - more; }

  // ---- things ----
  startRound() { // the game has just been cleared
    this.things.clear(); this.dead.clear(); this.out.length = 0; this.ctr = 0; this.pulls.clear(); this.muted = false;
    [...this.game.map.props, ...this.game.map.doors].forEach((o, i) => { Object.assign(o, { nid: PROP0 + i, own: 0, claimN: 0, track: null, quiet: 0 }); o.body.thing = o; this.things.set(o.nid, o); });
  }
  track(it) { if (this.making) { it.nid = this.making.id; it.own = this.making.own; it.claimN = this.making.claimN; } else { it.nid = Math.max(0, this.n) << 12 | (++this.ctr & 4095); it.own = this.n; it.claimN = 0; } it.quiet = 0; it.body.thing = it; this.things.set(it.nid, it); }
  gone(it) { if (this.things.get(it.nid) === it) this.things.delete(it.nid); this.dead.add(it.nid); if (it.own === this.n && !this.muted) this.ev('del', it.nid); }
  claim(o) { if (!o || o.own === this.n || o.own === undefined) return true; if (o.holder?.remote || o.wearer?.remote) return false; o.own = this.n; o.claimN = o.claimN + 1 & 255; o.track = null; o.claimT = this.simT; o.quiet = 0; return true; }
  claimBody(b) { return b?.thing ? this.claim(b.thing) : true; }
  free(it) { // out of whatever hand or holster it was in
    if (it.stowed) { const w = it.wearer; it.stowed = false; it.wearer = null; if (w) w.slots[it.def.slot] = null; this.game.scene.add(it.group); this.game.phys.enable(it.body, true); this.game.phys.synced.add(it.body.syncEntry); this.game.phys.snap(it.body); }
    const c = it.holder; if (c) { const h = c.hands[it.hand]; if (h.item === it) h.item = null; if (!c.remote) { h.act = null; c.cancelActs(); } it.release(); } if (it.body.bodyType() !== RAPIER.RigidBodyType.Dynamic) it.body.setBodyType(RAPIER.RigidBodyType.Dynamic, true);
  }
  apply(peer, r) {
    let it = this.things.get(r.id); if (this.dead.has(r.id)) return; const c = r.held || r.stowed ? this.char(r.holder) : null; if ((r.held || r.stowed) && (!c || c.own !== peer.n)) return;
    if (!it) {
      if (r.kind === 'prop') return; const type = r.kind === 'ball' ? BALL_KEYS[r.type] : r.kind === 'nade' ? NADES[r.type] : r.kind === 'med' ? MED_KEYS[r.type] : r.kind === 'junk' ? JUNK_KEYS[r.type] : r.kind === 'armor' ? ARMOR_KEYS[r.type] : GUN_KEYS[r.type]; if (!type) return;
      this.making = { id: r.id, own: peer.n, claimN: r.claim }; try { it = new Item(this.game, r.kind, type, r.p, r.q, r.kind === 'gun' || r.kind === 'mag' ? decode(r.att) : undefined); } finally { this.making = null; }
    } else if (it.own !== peer.n) { const d = r.claim - it.claimN & 255; if (!(d > 0 && d < 128 || d === 0 && peer.n < it.own)) return; it.own = peer.n; it.track = null; if (it.holder && !it.holder.remote) this.free(it); }
    it.claimN = r.claim; it.seen = this.simT; if (it.veh) it.lights = !!r.dark;
    if (r.kind === 'gun') { if (it.code !== (r.att & 0xffff)) it.refit(decode(r.att)); it.lit = !r.dark; it.mag = r.mag; it.hasMag = r.hasMag; it.chambered = r.chambered; it.open = r.open; } else if (r.kind === 'mag') it.rounds = r.mag; else if (r.kind === 'armor') it.hp = r.mag / 10;
    if (r.stowed) { if (!it.stowed || it.wearer !== c) { this.free(it); c.mount(it); } return; }
    if (it.stowed) this.free(it);
    if (r.held) { const s = r.left ? 'L' : 'R'; if (it.holder !== c || it.hand !== s) { this.free(it); if (c.hands[s].item) this.free(c.hands[s].item); it.hold(c, s); c.hands[s].item = it; it.track = null; it.body.setBodyType(RAPIER.RigidBodyType.KinematicPositionBased, true); } } else if (it.holder) { this.free(it); it.track = null; }
    const T = it.track ||= []; if (!T.length || r.t > T[T.length - 1].t) T.push(r); if (T.length > 8) T.shift();
  }
  // Follow the owner's version of each thing, and take over what our own people bump into
  step() {
    this.stepN++;
    for (const o of this.things.values()) {
      if (o.own === this.n || o.stowed || !o.track?.length) continue; const T = o.track, t = this.playT(o.own); while (T.length > 1 && T[1].t <= t) T.shift();
      const a = T[0], b = T[1], k = b ? clamp((t - a.t) / (b.t - a.t), 0, 1) : 0, B = o.body; _v.copy(a.p); _q.copy(a.q); if (b) { _v.lerp(b.p, k); _q.slerp(b.q, k); } else _v.addScaledVector(a.v, clamp((t - a.t) / 1000, 0, .1));
      if (o.holder) { o.v?.copy(a.v); if (_v.distanceTo(B.translation()) > .5) { B.setTranslation(_v, true); B.setRotation(_q, true); this.game.phys.snap(B); } B.setNextKinematicTranslation(_v); B.setNextKinematicRotation(_q); continue; }
      const p = B.translation(), dx = _v.x - p.x, dy = _v.y - p.y, dz = _v.z - p.z, e = Math.hypot(dx, dy, dz), q = B.rotation();
      if (!b && t - a.t > 400 && e < .06) { continue; }
      if (e > 1.2) { B.setTranslation(_v, true); B.setRotation(_q, true); this.game.phys.snap(B); B.setLinvel(a.v, true); continue; }
      B.setLinvel({ x: a.v.x + dx * 11, y: a.v.y + dy * 11, z: a.v.z + dz * 11 }, true);
      _q.multiply(_q2.set(-q.x, -q.y, -q.z, q.w)); const sg = _q.w < 0 ? -1 : 1, s = Math.sqrt(Math.max(1e-9, 1 - _q.w * _q.w)), an = 2 * Math.acos(Math.min(1, Math.abs(_q.w))) * 11 * sg / s; B.setAngvel(_ax.set(_q.x * an, _q.y * an, _q.z * an).clampLength(0, 30), true);
    }
    if (this.stepN % 8) return;
    const near = (c, p) => c.alive && Math.abs(p.y - c.pos().y) < 1.3 && Math.hypot(p.x - c.pos().x, p.z - c.pos().z) < .95;
    for (const o of this.things.values()) if (o.own !== this.n && !o.holder && !o.stowed && !o.veh && this.simT - (o.claimT || 0) > 300) { const p = o.body.translation(); if (this.game.chars.some(c => !c.remote && near(c, p)) && !this.game.chars.some(c => c.own === o.own && near(c, p))) this.claim(o); }
  }

  // ---- events ----
  ev(...a) { if (this.muted || this.n < 0) return; this.out.push({ id: ++this.evN, s: JSON.stringify([this.evN, ...a]), t: performance.now(), ok: new Set() }); if (this.out.length > 400) this.out.splice(0, 100); }
  shot(c, g, p, d, seed) { this.ev('shot', c.idx, GUN_KEYS.indexOf(g.type), r3(p.x), r3(p.y), r3(p.z), r3(d.x), r3(d.y), r3(d.z), seed); }
  local(c, part, at) { const b = c.parts[part].body; return V().copy(at).sub(b.translation()).applyQuaternion(Q().copy(b.rotation()).invert()); }
  hit(c, part, at, d, dmg, by, kind, pen, round, v) { if (this.echo) return; const l = this.local(c, part, at); this.ev('hit', c.idx, c.list.indexOf(c.parts[part]), r3(l.x), r3(l.y), r3(l.z), r3(d.x), r3(d.y), r3(d.z), Math.round(dmg), by?.idx ?? -1, kind, r3(pen), ...(round ? [ROUND_KEYS.indexOf(round), Math.round(v)] : [])); }
  blunt(c, part, at, d, dmg, by, kick) { if (this.echo) return; const l = this.local(c, part, at); this.ev('blunt', c.idx, c.list.indexOf(c.parts[part]), r3(l.x), r3(l.y), r3(l.z), r3(d.x), r3(d.y), r3(d.z), Math.round(dmg), by?.idx ?? -1, kick ? 1 : 0); }
  // Tell a helper on another computer how somebody here is doing, and what would help most if they asked
  vitals(c, by, kit) { this.ev('vit', c.idx, by.idx, c.body.pack(), c.body.report().slice(0, 9), kit ? c.body.best(kit) || '' : 0, c.body.chart()); }
  pull(c, part, J, dt) { const k = c.idx * 16 + c.list.indexOf(c.parts[part]), o = this.pulls.get(k) || [0, 0, 0, 0]; o[0] += J.x; o[1] += J.y; o[2] += J.z; o[3] += dt; this.pulls.set(k, o); }
  glass(id, p, d) { if (!this.echo && p) this.ev('glass', id, r3(p.x), r3(p.y), r3(p.z), r3(d.x), r3(d.y), r3(d.z)); }

  handle(peer, [, k, ...a]) {
    const G = this.game, num = i => (Number.isFinite(a[i]) ? a[i] : 0), P = i => V(num(i), num(i + 1), num(i + 2)), mine = c => c && c.own === this.n;
    const struck = () => { const c = this.char(a[0]), p = c?.list[a[1]]; if (!p) return null; return { c, part: p.name, at: P(2).clampLength(0, .5).applyQuaternion(_q.copy(p.body.rotation())).add(p.body.translation()), d: P(5).normalize(), dmg: clamp(num(8), 0, 200), by: this.char(a[9]) }; };
    switch (k) {
      case 'shot': { const c = this.char(a[0]), key = GUN_KEYS[a[1]], d = c?.gun?.type === key ? c.gun.def : GUNS[key]; if (!c || c.own !== peer.n || !d) return; const from = P(2), dir = P(5).normalize(); if (d.flame) return G.fire.jet(c, from, dir, true); if (!d.launch) spray(G, from, dir, d, c, num(8), true); G.fx.muzzle(from, dir, d); G.audio.at(d.sound, from, 1, { rate: d.rate }); if (d.rocket) G.backblast(from, dir, c, true); const g = c.gun; if (g) { g.boltT = d.pump || d.brk ? 0 : 1; if (!d.pump && !d.brk) G.fx.casing(g); } G.noise(c, from, 38 * (d.loud || d.quiet || 1)); return; }
      case 'hit': { const h = struck(); if (!h) return; const pen = clamp(num(11), 0, 9), round = a.length > 12 ? ROUND_KEYS[a[12]] : undefined, v = clamp(num(13), 0, 1400); if (mine(h.c)) h.c.hit(h.part, h.at, h.d, h.dmg, { owner: h.by, blade: a[10] === 1 || a[10] === 2, chop: a[10] === 2, pen, round, v }); else h.c.hitLook(h.part, h.at, h.d, h.dmg, h.by, a[10] | 0, pen, round, v); return; }
      case 'blunt': { const h = struck(); if (h && mine(h.c)) h.c.blunt(h.part, h.at, h.d, Math.min(38, h.dmg), h.by, !!a[10]); else h?.c.bluntLook(h.part, h.at, h.d, h.c.helm.lv && h.part === 'head' ? h.dmg * .3 : h.dmg); return; }
      case 'crush': { const c = this.char(a[0]), p = c?.list[a[1]]; if (c?.own === peer.n && c.remote && p?.attached && num(8) > (p.crush || 0)) c.crushLook(p, P(2).clampLength(0, .4), P(5).normalize(), clamp(num(8), 0, 1), num(9) | 0); return; }
      case 'bite': { const c = this.char(a[0]), p = c?.parts.head; if (c?.own === peer.n && c.remote && p?.attached && (p.bites?.length || 0) < 6 && P(1).lengthSq() > .5) c.biteLook(P(1).normalize(), clamp(num(4), .02, .09), P(5).clampLength(0, 1), num(8) | 0); return; }
      case 'hang': { const c = this.char(a[0]), p = c?.list[a[1]]; if (c?.own === peer.n && c.remote && p?.attached && !p.hang && p.parent && !/head|chest/.test(p.name)) c.dangleLook(p, P(2).clampLength(0, 1)); return; }
      case 'cough': { const c = this.char(a[0]); if (c?.own === peer.n) c.cough(); return; }
      case 'pull': { const c = this.char(a[0]), p = c?.list[a[1]]; if (!mine(c) || !p) return; c.shove(.12, true); p.body.applyImpulse(P(2).clampLength(0, 45), true); if (c.state === 'up') c.balance -= Math.min(.1, num(5)) * .35; return; }
      case 'drone': G.drones.told(peer.n, a); return;
      case 'ride': { const c = this.char(a[0]); if (c?.own === peer.n && c.remote) G.motor.told(c, num(1), num(2) | 0); return; }
      case 'vhit': { const v = this.things.get(a[0]); if (v?.veh && v.own === this.n) v.hurt(clamp(num(1), 0, 900), this.char(a[2])); return; }
      case 'vboom': { const v = this.things.get(a[0]); if (v?.veh && v.own === peer.n) v.blow(); return; }
      case 'dhit': { const d = G.drones.all.get(a[0]); if (a[0] % 100 === this.n && d) d.hurt(clamp(num(1), 0, 90), this.char(a[2])); return; }
      case 'mark': { const c = this.char(a[0]); if (c && G.player && (G.foes(G.player, c) || G.mode === 'yard') && this.byN(peer.n)?.side === this.side) G.drones.mark(c); return; }
      case 'want': { if (this.host && G.war) G.battle.want[peer.n] = clamp(a[0] | 0, -1, G.battle.flags.length - 1); return; }
      case 'order': { if (this.host && G.mode === 'front' && ['follow', 'hold', 'free'].includes(a[0])) G.battle.order4(peer.n, peer.side, a[0], clamp(num(1), -400, 400), clamp(num(2), -400, 400)); return; }
      case 'flag': { const f = G.battle.flags[a[0]]; if (f && G.war) { f.own = num(1) ? 1 : 0; G.battle.said(f, f.own); } return; }
      case 'boom': G.boomAt(P(0), this.char(a[3]), clamp(num(4) || 1, .5, 1.6)); return;
      case 'smoke': G.gadgets.puffOut(P(0), true); return;
      case 'flare': G.tools.light(P(0), true); return;
      case 'petrol': G.fire.burst(P(0), this.char(a[3]), true); return;
      case 'mine': { const n = P(3); if (n.length() > .5 && G.fire.mines.length < 40) G.fire.set(P(0), n.normalize(), this.char(a[6])); return; }
      case 'unmine': G.fire.gone(P(0)); return;
      case 'alight': { const c = this.char(a[0]), by = this.char(a[1]); if (mine(c) && by?.own === peer.n && by.pos().distanceTo(c.pos()) < 30) G.fire.light1(c, 1, by); return; }
      case 'zap': { const c = this.char(a[0]), by = this.char(a[1]); if (mine(c) && by?.own === peer.n && by.pos().distanceTo(c.pos()) < 10) G.tools.shock(c, by); return; }
      case 'mortar': G.gadgets.told(num(0) ? 1 : 0, P(1), num(4)); return;
      case 'cig': { const c = this.char(a[0]); if (c?.own === peer.n && c.remote) G.gadgets.smoke(c, !!a[1], true); return; }
      case 'die': { const c = this.char(a[0]); if (!c || c.own !== peer.n || c.mourned) return; c.alive = false; c.deadT ??= c.t; c.cause = clip(a[2], 8); G.onDeath(c, this.char(a[1]), true); return; }
      case 's': if (a[5]) for (const c of G.chars) if (c.face && c.remote && c.eye.distanceTo(P(1)) < .5) c.face.talk = 1; if (SOUNDS[a[0]]) G.audio.at(SOUNDS[a[0]], P(1), clamp(num(4), 0, 1.5), a[5] ? { kind: clip(a[5], 8), pitch: clamp(num(6), .5, 2) } : 0); return;
      case 'del': { const it = this.things.get(a[0]); this.dead.add(a[0]); if (it instanceof Item && it.own === peer.n) { this.free(it); it.dispose(); } return; }
      case 'glass': G.map.glasses[a[0]]?.smash(P(1), P(4)); return;
      case 'goal': G.point(clip(a[0], 10), true); return;
      case 'feed': G.report3(a[0], this.char(a[1]), this.char(a[2])); return;
      case 'toast': if (mine(this.char(a[0]))) G.hud.toast(String(a[1]).slice(0, 90)); return;
      case 'treat': { const c = this.char(a[0]), by = this.char(a[2]); if (mine(c) && c.alive && MED[a[1]] && by?.own === peer.n) c.treat(a[1], by); return; }
      case 'ask': { const c = this.char(a[0]), by = this.char(a[1]); if (mine(c) && by?.own === peer.n) this.vitals(c, by, a[2] && typeof a[2] === 'object' ? a[2] : null); return; }
      case 'vit': { const c = this.char(a[0]), p = G.player; if (!c || c.own !== peer.n || this.char(a[1]) !== p || !Array.isArray(a[2]) || !Array.isArray(a[3])) return; c.vit = { pack: a[2].slice(0, 13).map(v => +v || 0), chart: /^\d{16}$/.test(a[5]) ? a[5] : '', report: a[3].slice(0, 9).map(r => [clip(String(r?.[0]).replace(/,/g, ' '), 44), r?.[1] | 0]) }; if (a[4] !== 0) { if (MED[a[4]]) p.startAid(a[4], c); else p.say(`Nothing you can do for ${c.name}`); } return; }
      case 'npc': if (this.host && G.mode === 'yard' && NPCS.includes(a[0])) G.npc(a[0], clamp(num(1), -40, 40), clamp(num(2), -40, 40)); return;
      case 'shout': if (this.host) { const c = this.char(a[0]); if (c?.own === peer.n && c.alive) G.shoutBy(c); } return;
      case 'respawn': if (this.host && G.mode === 'yard') G.placeHuman(peer); return;
    }
  }

  // ---- packets ----
  receive(from, p) {
    if (!p || typeof p !== 'object' || from === this.link.id) return; const now = performance.now(); let peer = this.players.get(from);
    if (this.host) {
      if (!peer) { if (!p.h) return; if (this.players.size >= 8) { if (!this.full.includes(from)) this.full.push(from); return; } let n = 1; while (this.byN(n)) n++; peer = { id: from, n, name: cleanName(p.h[0]), side: p.h[1] === 1 ? 1 : 0, last: now }; peer.fig = figure(p.h); this.players.set(from, peer); this.game.netJoined(peer); } else if (p.h) peer.fig = figure(p.h);
    } else if (p.w && (!this.hostId || this.hostId === from)) { this.hostId = from; this.heard = now; if (p.w.no?.includes(this.link.id)) return this.game.netLost('That game is full.'); this.world(p.w); peer = this.players.get(from); }
    if (!peer) return; peer.last = now; const off = now - p.t; if (Number.isFinite(off)) peer.off = peer.off === undefined || off < peer.off ? off : peer.off + Math.min(.6, (off - peer.off) * .02);
    if (p.a) for (const e of this.out) if (p.a[this.n] >= e.id) e.ok.add(peer.n);
    if (p.r !== this.rid || this.n < 0) return;
    if (p.t > (peer.t || 0)) { peer.t = p.t; if (p.s) this.readState(peer, p.s, p.t); }
    if (Array.isArray(p.e)) for (const s of p.e) { const e = typeof s === 'string' ? JSON.parse(s) : s; if (!(e[0] > (peer.ev || 0))) continue; peer.ev = e[0]; this.echo = true; try { this.handle(peer, e); } finally { this.echo = false; } }
  }
  // Everything the host decides, whole, every time
  world(w) {
    const G = this.game, row = w.p.find(r => r[0] === this.link.id); if (!row) return; this.n = row[1]; this.side = row[3];
    for (const [id, n, name, side] of w.p) { const o = this.players.get(id); if (o) { o.n = n; o.name = cleanName(name); o.side = side; } else this.players.set(id, { id, n, name: cleanName(name), side, last: performance.now() }); }
    for (const [id] of this.players) if (!w.p.some(r => r[0] === id)) this.players.delete(id);
    G.score = [w.s[0] | 0, w.s[1] | 0]; G.roundN = w.k | 0; G.netClock = w.c;
    if (w.r !== this.rid) { this.rid = w.r; G.hourNow = ['day', 'rain', 'night'].includes(w.hr) ? w.hr : 'day'; if (Array.isArray(w.wd)) G.airNow = [clamp(+w.wd[0] || 0, -20, 45), clamp(+w.wd[1] || 0, 0, 25), +w.wd[2] || 0]; G.newRound(['raid', 'hostage', 'yard', 'homicide', 'battle', 'front'].includes(w.m) ? w.m : 'yard'); }
    if (w.bz) { G.battle.size = clamp(w.bz[0] | 0, 1, 24); G.battle.uni = [uniOf(w.bz[1]), uniOf(w.bz[2])]; } const here = new Set(w.i); for (const c of [...G.chars]) if (!here.has(c.cid)) G.remove(c);
    for (const [cid, idx, team, own, name, x, z, yaw, part, seed, cm, build, uni, job] of w.h) if (!G.chars.some(c => c.cid === cid)) { const p = this.byN(own); if (!p && own !== 0) continue; G.spawn([0, 1, 2, 3, 4].includes(team) ? team : 0, +x, +z, +yaw, { own, cid, idx: clamp(idx | 0, 0, 63), name: clip(name, 12) || 'Nobody', player: own === this.n, uni: uniOf(uni), job: JOB_KEYS[job] || '', gun: own === this.n && G.opt.gun, side: G.opt.pistol, melee: G.opt.melee, fig: { seed: seed >>> 0, cm: clamp(cm | 0, 150, 215), build: clamp(build | 0, 0, 100), ...(own === this.n ? G.kitOn() : {}) }, part: ['', 'killer', 'gunman'][part] ?? '' }); }
    if (G.player && !here.has(G.player.cid)) G.player = null;
    this.echo = true; for (const i of w.g || []) { const g = G.map.glasses[i]; if (g && !g.broken) g.smash(); } this.echo = false;
    if (G.war && Array.isArray(w.b)) G.battle.unpack(w.b);
    if (w.o && !G.over) G.finishLook(w.o[0], clip(w.o[1], 60)); G.scoreText();
  }
  readState(peer, s, t) {
    const u = new Unpack(s), n = u.u8();
    for (let i = 0; i < n; i++) {
      const idx = u.u8(), tag = u.u8(), f = u.u8(), S = { t, f, blood: u.u8(), bleed: u.u8() / 40, yaw: u.i16() / 5000, pitch: u.i16() / 5000, mask: u.u16(), p: u.pos(), v: u.vel(), q: [], loose: [], curl: null }; for (let k = 0; k < 15; k++) S.q.push(u.quat()); const c8 = u.u8(), gv = u.u8(), gh = u.u8(), e0 = u.u8(), e1 = u.u8(); S.vest = { lv: gv >> 6, hp: (gv & 63) / 8 }; S.helm = { lv: gh >> 6, hp: (gh & 63) / 8 }; S.ex = { pain: (e0 >> 4) / 15, fear: (e0 & 15) / 15, effort: (e1 >> 4) / 15, daze: (e1 & 15) / 15 }; S.curl = [(c8 >> 4) / 15, (c8 & 15) / 15]; for (let k = 0; k < 15; k++) if (!(S.mask >> k & 1)) S.loose[k] = u.pos();
      const c = this.char(idx); if (!c || c.own !== peer.n || !c.remote || (c.cid & 255) !== tag) continue; const T = c.track ||= []; const o = T[T.length - 1]; if (o) c.beat = Math.max(t - o.t, (c.beat || 0) * .9); T.push(S); if (T.length > 10) T.shift();
    }
    while (u.o + 24 <= u.n) { const id = u.u16(), claim = u.u8(), kind = KINDS[u.u8()], type = u.u8(), f = u.u8(), holder = u.u8(), mag = u.u8(), att = u.u16(); this.apply(peer, { t, id, claim, kind, type, att, dark: !!(f & 64), held: !!(f & 1), left: !!(f & 2), stowed: !!(f & 4), hasMag: !!(f & 8), chambered: !!(f & 16), open: !!(f & 32), holder, mag, p: u.pos(), q: u.quat(), v: u.vel() }); }
  }
  packChar(k, c) {
    const yaw = Math.atan2(Math.sin(c.yaw), Math.cos(c.yaw)); let mask = 0; c.list.forEach((p, i) => { if (p.attached) mask |= 1 << i; });
    k.u8(c.idx); k.u8(c.cid & 255); k.u8((c.alive ? 1 : 0) | (c.state === 'up' ? 2 : 0) | (c.surrender ? 4 : 0) | (c.cuffed ? 8 : 0) | (c.follow ? 16 : 0) | (c.crouchV > .5 ? 32 : 0) | (c.adsV > .5 ? 64 : 0) | (c.conscious ? 128 : 0)); k.u8(c.blood); k.u8((c.bleeding || 0) * 40); k.i16(yaw * 5000); k.i16(c.pitch * 5000); k.u16(mask); k.pos(c.far ? c.parts.pelvis.p : c.parts.pelvis.body.translation()); k.vel(c.far ? c.fvel : c.parts.pelvis.body.linvel());
    for (const p of c.list) k.quat(c.far ? p.q : p.body.rotation()); k.u8(Math.round(clamp(c.hands.R.curl, 0, 1) * 15) << 4 | Math.round(clamp(c.hands.L.curl, 0, 1) * 15)); const E = c.mood01, n4 = v => Math.round(clamp(v, 0, 1) * 15); for (const s of ['vest', 'helm']) k.u8(c[s].lv << 6 | Math.min(63, Math.ceil(c[s].hp * 8))); k.u8(n4(E.pain) << 4 | n4(E.fear)); k.u8(n4(E.effort) << 4 | n4(E.daze)); c.list.forEach(p => { if (!p.attached) k.pos(p.body.translation()); });
  }
  packThing(k, o) {
    const item = o instanceof Item, kind = item ? o.kind : 'prop', type = !item ? 0 : kind === 'nade' ? NADES.indexOf(o.type) : kind === 'ball' ? BALL_KEYS.indexOf(o.type) : kind === 'med' ? MED_KEYS.indexOf(o.type) : kind === 'junk' ? JUNK_KEYS.indexOf(o.type) : kind === 'armor' ? ARMOR_KEYS.indexOf(o.type) : GUN_KEYS.indexOf(o.type), who = o.holder || o.wearer;
    k.u16(o.nid); k.u8(o.claimN); k.u8(KINDS.indexOf(kind)); k.u8(type); k.u8((o.holder ? 1 : 0) | (o.hand === 'L' ? 2 : 0) | (o.stowed ? 4 : 0) | (o.hasMag ? 8 : 0) | (o.chambered ? 16 : 0) | (o.open ? 32 : 0) | (o.lit === false || o.veh && o.lights ? 64 : 0)); k.u8(who?.idx ?? 0); k.u8(o.kind === 'mag' ? o.rounds : o.kind === 'armor' ? o.hp * 10 : o.mag || 0); k.u16(o.att && item ? code(o.att) : 0); k.pos(o.stowed ? who.pos() : o.body.translation()); k.quat(o.body.rotation()); k.vel(o.stowed ? _z : o.body.linvel());
  }
  snapshotWorld() { const G = this.game; return { r: this.rid, hr: G.hour, wd: G.airNow, m: G.mode, s: G.score, k: G.roundN, c: G.timed ? Math.max(0, Math.round(G.limit - G.modeT)) : 0, o: G.over ? [G.over.team, G.over.why] : 0, p: [...this.players.values()].map(p => [p.id, p.n, p.name, p.side]), i: G.chars.map(c => c.cid), bz: G.war ? [G.battle.size, ...G.battle.uni] : undefined, h: this.rows().map(c => [c.cid, c.idx, c.team, c.own, c.name, c.sp[0], c.sp[1], c.sp[2], ['', 'killer', 'gunman'].indexOf(c.part || ''), c.look.seed, c.look.cm, c.look.build, c.uni, JOB_KEYS.indexOf(c.job)]), g: G.map.glasses.filter(g => g.broken).map(g => g.id).slice(0, 40), no: this.full.length ? this.full : undefined, b: G.war ? G.battle.pack() : undefined }; }

  // Who everybody is. With a crowd that is too much to repeat every time, so newcomers first and the rest in turn
  rows() { const C = this.game.chars; if (C.length <= 14) return C; const t = this.game.time, young = C.filter(c => t - c.born < 1.2 || c.isHuman).slice(0, 9), rest = C.filter(c => !young.includes(c)), n = 11 - young.length; this.rowN = ((this.rowN || 0) + n) % rest.length; return [...young, ...Array.from({ length: Math.min(n, rest.length) }, (_, i) => rest[(this.rowN + i) % rest.length])]; }
  // Whose poses go into this packet: people first, then whoever has waited longest for how close they are to somebody watching
  whose() {
    const G = this.game, L = G.chars.filter(c => c.own === this.n); if (L.length <= 11) return L; const E = G.chars.filter(c => c.isHuman && c.own !== this.n).map(c => c.pos()); for (const c of L) { const p = c.pos(), d = E.reduce((m, e) => Math.min(m, Math.hypot(e.x - p.x, e.z - p.z)), 400); c.due = (c.due || 0) + (c.isHuman ? 1e3 : 1 / (1 + d / 22) + (c.alive ? .04 : 0) + (c.t < 1 ? 1 : 0)); }
    L.sort((a, b) => b.due - a.due); L.length = 11; for (const c of L) c.due = 0; return L;
  }

  update() {
    const now = performance.now(), slept = now - (this.ran || now); this.ran = now; if (slept > 1500) { if (this.heard) this.heard += slept; for (const p of this.players.values()) p.last += slept; } // this page was the one asleep: what the others sent meanwhile is still waiting to be read
    if (now < this.next) return; this.next = Math.max(now - 20, this.next + this.link.rate);
    for (const p of [...this.players.values()]) if (!p.me && p.id !== this.link.id && this.host && now - p.last > SILENT) this.leave(p.id);
    if (!this.host && now - (this.heard || this.born) > (this.heard ? SILENT : 15000)) return this.game.netLost(this.heard ? 'Lost the connection to the host.' : 'No game with that code.');
    for (const [k, o] of this.pulls) this.ev('pull', k >> 4, k & 15, r3(o[0]), r3(o[1]), r3(o[2]), r3(o[3])); this.pulls.clear();
    const pkt = { t: Math.round(now), r: this.rid, h: this.host ? undefined : [this.name, this.side, this.fig.seed, this.fig.cm, this.fig.build, this.fig.uni || 0], a: {} }; for (const p of this.players.values()) if (p.ev) pkt.a[p.n] = p.ev;
    if (this.host) pkt.w = this.snapshotWorld();
    if (this.n >= 0) {
      const others = [...this.players.values()].filter(p => p.n !== this.n).map(p => p.n); this.out = this.out.filter(e => now - e.t < 6000 && !others.every(n => e.ok.has(n)));
      const mine = this.whose(), k = new Pack(4000); k.u8(mine.length); for (const c of mine) this.packChar(k, c);
      let left = MAX - JSON.stringify(pkt).length - Math.ceil(k.o * 4 / 3) - 30; const e = [], cap = Math.max(700, left * .6); let used = 0; for (const o of this.out) { if (used + o.s.length + 1 > cap) break; used += o.s.length + 1; e.push(JSON.parse(o.s)); } pkt.e = e; left -= used;
      const own = [...this.things.values()].filter(o => o.own === this.n), hot = [], cold = []; for (const o of own) { const busy = o.holder || o.veh && o.seats[0] || !o.stowed && !o.body.isSleeping(); o.quiet = busy ? 0 : o.quiet + 1; (o.holder ? hot : o.quiet < 6 ? hot : cold).push(o); }
      hot.sort((a, b) => (b.holder ? 1 : 0) - (a.holder ? 1 : 0)); const room = Math.max(4, Math.min(60, Math.floor(left / 32))), held = hot.filter(o => o.holder || o.veh), loose = hot.filter(o => !o.holder && !o.veh), send = held.slice(0, room); this.turn++;
      for (let i = 0; i < loose.length && send.length < room - 1; i++) send.push(loose[(i + (loose.length > room ? this.turn * 7 : 0)) % loose.length]); for (let i = 0; i < 2 && cold.length && send.length < room + 1; i++) send.push(cold[(this.turn * 2 + i) % cold.length]);
      for (const o of new Set(send)) this.packThing(k, o); pkt.s = k.text(); this.size = JSON.stringify(pkt).length;
    }
    this.link.send(pkt);
  }
  leave(id) {
    if (!this.host) { if (id === this.hostId) this.game.netLost('The host left, so the game is over.'); return; }
    const p = this.players.get(id); if (!p || p.me) return; this.players.delete(id); this.game.netLeft(p);
    for (const o of this.things.values()) if (o.own === p.n) { if (o.holder || o.stowed) this.free(o); this.claim(o); }
  }
}
const _q2 = Q(), _z = V();
