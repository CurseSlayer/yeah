// Bots drive the same physical body the player does: they only set look angles, move keys and mouse buttons.
import { V, clamp, rand, pick, angDiff, STATIC, PROP, CHARS, charBit } from './physics.js';
import { Tactics } from './tactics.js';

export const POINTS = { inside: [[-9, -10], [-5, -14], [0, -8], [-12.5, -7], [6, -11], [12, -9], [-9, -2.8], [2, -2.8], [11, -2.8], [0, 1.5], [-9, 0.6], [9.5, 1.8], [6.4, -6]], yard: [[-6, 7.5], [4, 8], [-12, 17], [0, 14], [11, 12], [8, 20], [-18, 5], [-19, -8]] };

export class Bot {
  constructor(game, c, skill = 1) { Object.assign(this, { game, c, skill, target: null, seen: 0, lost: 99, last: null, suspects: new Set(), path: null, pi: 0, goal: null, think: rand(.3), burst: 0, pause: 0, stuck: 0, err: V(), errT: 0, wait: 0, strafe: 1, strafeT: 0, nerve: rand(.3, 1), role: 'roam', aim: V(), idle: rand(6) }); c.bot = this; }

  sees(o) {
    const c = this.c, p = this.game.phys;
    for (const part of ['chest', 'head', 'pelvis']) {
      const t = o.parts[part].p, d = V().subVectors(t, c.eye), L = d.length(); d.divideScalar(L); if (L > this.range) return false;
      let excl = null, from = c.eye.clone(), left = L + .1;
      for (let i = 0; i < 3; i++) { const h = p.cast(from, d, left, STATIC | PROP | charBit(o.idx), excl); if (!h || h.meta.char === o) return true; if (h.meta.kind !== 'glass') break; excl = h.collider; from.addScaledVector(d, h.t); left -= h.t; }
    }
    return false;
  }
  get range() { return this.game.mode === 'battle' ? 92 : 48; }
  hear(p) { if (this.game.mode === 'battle' && (this.lost < 4 || Math.random() < .6)) return; if (!this.target && this.role !== 'dummy') { this.last = V(p.x, p.y, p.z); this.lost = 0; this.alert = 3; this.path = null; } }
  go(x, z) { const p = this.c.pos(); this.path = this.game.map.path(p.x, p.z, x, z); this.pi = 1; this.goal = [x, z]; }

  update(dt) {
    const c = this.c, ctl = c.ctl, g = this.game;
    ctl.mx = ctl.mz = 0; ctl.lean = 0; ctl.sprint = false;
    if (!c.alive || c.cuffed && !c.follow || c.surrender || this.role === 'dummy') { c.press('R', false); return this.role === 'dummy' && this.dummy(dt); }
    if (c.team === 2) return this.hostage(dt);
    if (c.part === 'killer' && this.game.mode === 'homicide') return this.stalk(dt);
    this.waver(dt); if (c.surrender) return; this.supprOn = false;
    if (c.state !== 'up') { this.spotTo = null; this.path = null; if (c.stage === 'out' || !c.conscious || !c.gun) { c.press('R', false); return; } this.floor = true; } else this.floor = false;

    this.think -= dt; this.lost += dt; this.alert = Math.max(0, (this.alert || 0) - dt);
    if (this.think <= 0) { // look around a few times a second
      this.think = rand(.12, .22); let best = null, bs = -1;
      for (const o of g.chars) {
        if (c.team === 3 && o !== c && !this.suspects.has(o) && o.alive && o.gun?.type === 'knife' && o.eye.distanceTo(c.eye) < 9 && this.sees(o)) { this.uneasy = (this.uneasy || 0) + .17; if (this.uneasy > 1.7) this.suspect(o); }
        if (!g.foes(c, o) || !o.alive || !o.conscious || o.surrender || o.cuffed) continue;
        const d = o.pos().distanceTo(c.eye), dir = V().subVectors(o.parts.chest.p, c.eye).normalize(), facing = dir.dot(c.fwd); if (facing < (d < 3.5 ? -.6 : .15) && !(this.alert > 0 && facing > -.4)) continue;
        if (!this.sees(o)) continue; const s = 100 - d + (o === this.target ? 8 : 0) - (o.state === 'down' ? 22 : 0); if (s > bs) { bs = s; best = o; }
      }
      if (best) { if (best !== this.target) { if (!this.target) this.seen = -best.pos().distanceTo(c.eye) * .012 * (best.crouchV > .5 ? 1.8 : 1); if (this.lost > 5 && Math.random() < .6) g.voice(c, 'contact'); } this.target = best; this.last = best.pos().clone(); this.lost = 0; }
      else if (this.target) { this.target = null; this.seen = 0; }
    }
    const t = this.target, gun = c.gun, d0 = t ? t.eye.distanceTo(c.eye) : 99; this.wasSupp = this.supprNext; this.supprNext = false; let look = null; if (c.team === 3 && !gun && !c.slots[2]) return this.timid(dt, t);
    if (t) {
      this.seen += dt; this.errT -= dt; const d = c.eye.distanceTo(t.pos());
      if (this.errT <= 0) { this.errT = rand(.3, .65); this.spot = Math.random() < .55 ? null : pick(['pelvis', 'pelvis', 'head']); const k = clamp((.48 - this.seen * .16) / this.skill, .07, .5) * (.35 + d * .055) * (1 + c.stagger * 2 + (t.vel.length() > 3 ? .5 : 0) + c.supp * .8 + c.jolt * 2 + (this.floor ? .6 : 0)) * (gun?.def.lens?.mag ? .75 : 1); this.err.set(rand(-k, k), rand(-k, k) * .8, rand(-k, k)); }
      look = V().copy(t.parts[t.vest.lv > 1 && t.vest.hp > 0 && this.spot || 'chest'].p).addScaledVector(t.vel, d / 700).add(this.err);
      if (gun) look.y += .1; // barrel rides below the eye
    } else if (this.last && this.lost < 7) look = V(this.last.x, this.last.y + .3, this.last.z);
    this.aimAt(look, dt, t ? 6.6 : 4);

    this.skyFire = false; if (!t && this.game.drones.all.size) this.lookUp(dt);
    // Trigger discipline: short bursts, only once the barrel has actually come round
    let fire = false; this.pause -= dt;
    if (gun && t && this.seen > .55 / this.skill + .15) {
      const muzzle = V(0, 0, -1).applyQuaternion(gun.body.rotation()), to = V().subVectors(look, gun.body.translation()), d = to.length(); to.normalize();
      if (muzzle.dot(to) > Math.cos(.035 + .22 / d) && this.pause <= 0) { if (gun.chambered) { fire = true; if (!gun.fireAuto) { this.click = !this.click; fire = this.click; if (fire) this.pause = gun.def.pump ? .15 : rand(.28, .55); } else { this.burst += dt; if (this.burst > rand(.18, .55)) { this.burst = 0; this.pause = rand(.4, 1); fire = false; } } } }
      const mate = g.phys.cast(gun.world(gun.def.muzzle), muzzle, d, CHARS & ~charBit(c.idx)); if (mate?.meta.char && !g.foes(c, mate.meta.char)) fire = false;
    }
    if (this.phase === 'hide' && this.inCover() && !this.spotTo && d0 > 5) fire = false; if (c.jolt > .55) fire = false;
    if (!t && this.wasSupp && gun?.chambered && look && !this.spotTo && this.phase === 'peek') { this.burst += dt; if (this.pause <= 0 && c.fwd.dot(V().subVectors(look, c.eye).normalize()) > .995) { fire = gun.fireAuto || (this.click = !this.click); if (this.burst > rand(.15, .4)) { this.burst = 0; this.pause = rand(.5, 1.3); } } const m = g.phys.cast(gun.world(gun.def.muzzle), c.fwd, 60, CHARS & ~charBit(c.idx)); if (m?.meta.char && !g.foes(c, m.meta.char)) fire = false; }
    if (this.skyFire) fire = this.skyFire; if (fire) this.shotT = g.time; c.press('R', fire);
    if (gun && !c.acts.length && !c.auto) {
      const single = gun.def.pump || gun.def.brk, loose = c.loose[gun.type] || 0;
      if (single ? (!gun.chambered && gun.mag > 0) || (!t && gun.mag < gun.def.cap && loose > 0) || !gun.mag : !gun.chambered || (!t && gun.hasMag && gun.mag < gun.def.cap * .3 && this.lost > 2 && c.spare[gun.type]?.length)) {
        const dry = single ? !gun.mag && !loose : !gun.mag && !c.spare[gun.type]?.length; if (dry && !gun.chambered) { if (gun.def.slot === 1 && c.slots[2]) c.draw(2); else this.unarmed = true; } else c.autoReload();
      }
    } else if (!gun && c.slots[2]) c.draw(2); else if (!gun) this.unarmed = true;
    if (!t && this.lost > 1.2 && !c.aid && (this.careT = (this.careT || 0) - dt) <= 0) { this.careT = 1; if (c.bleeding > .06 || c.body.best(c.med)) c.autoAid(); }

    // Movement
    const d = t ? c.pos().distanceTo(t.pos()) : 99; let run = false; ctl.ads = !!t && d > 5 && !!gun;
    if (c.aid) { ctl.crouch = true; return; } const away = this.dodge(); if (away) { this.push(away[0], away[1]); ctl.sprint = false; ctl.crouch = false; return; }
    if (this.throwing) this.throwStep(dt); else if (c.team < 2 && this.battleMove(dt, t, look)) run = ctl.sprint;
    else if (t) {
      this.strafeT -= dt; if (this.strafeT <= 0) { this.strafeT = rand(.6, 1.7); this.strafe = pick([-1, 0, 1, 1, -1]); this.duck = Math.random() < .3; }
      ctl.crouch = this.duck && d > 6; ctl.mx = this.strafe * .8; ctl.mz = this.unarmed ? 1 : d > 17 ? .7 : d < 4 ? -.6 : 0; ctl.lean = c.acts.length ? 0 : this.strafe * .5;
      if (this.unarmed) { run = d > 2; if (d < 1.4) { if (Math.random() < dt * 1.6) c.kick(); this.jab = !this.jab; c.press('L', this.jab); } }
      this.path = null;
    } else if (this.collect(dt)) ;
    else {
      ctl.crouch = false; ctl.ads = false;
      if (!this.path) {
        if (this.last && this.lost < 12 && this.role !== 'guard') { this.go(this.last.x, this.last.z); this.last = null; }
        else { this.idle -= dt; if (this.idle <= 0) { const n = this.nextGoal(); if (n) this.go(...n); this.idle = this.role === 'guard' ? rand(6, 14) : rand(1.2, 4.5); } else if (Math.random() < dt * .7) this.scan = c.yaw + rand(-1.3, 1.3); }
        if (!look && this.scan !== undefined) this.aimAt(V(c.eye.x - Math.sin(this.scan) * 5, c.eye.y - .2, c.eye.z - Math.cos(this.scan) * 5), dt, 2.5);
      } else run = this.follow(dt, look) && this.role !== 'guard' && this.lost > 8;
    }
    this.supprNext = this.supprOn; ctl.sprint = run; if (this.floor) { ctl.mx = ctl.mz = 0; ctl.sprint = false; return; }
    for (const o of g.chars) if (o !== c && o.alive && o.state === 'up') { const p = V().subVectors(c.pos(), o.pos()); p.y = 0; const l = p.length(); if (l < .85 && l > .01) { p.multiplyScalar((.85 - l) / l * 1.6); this.push(p.x, p.z); } }
  }
  // ---- strangers in a homicide ----
  suspect(o) { const c = this.c; if (!o || o === c || c.part === 'killer' || this.suspects.has(o) || !c.alive) return; this.suspects.add(o); this.last = o.pos().clone(); this.lost = 0; this.path = null; this.alert = 4; if (c.conscious) this.game.voice(c, 'contact'); }
  // Unarmed people wander about, look after themselves, and run from whoever frightens them
  timid(dt, t) {
    const c = this.c, g = this.game, near = t || [...this.suspects].find(o => o.alive && !o.cuffed && o.conscious && o.eye.distanceTo(c.eye) < 7); c.press('R', false); c.press('L', false); c.ctl.crouch = false;
    if (near && c.conscious) { this.flee = 5; c.aid = null; if (!this.path || (this.idle -= dt) < 0) { this.idle = rand(2, 3.5); const q = near.pos(), all = [...POINTS.inside, ...POINTS.yard].sort((a, b) => Math.hypot(b[0] - q.x, b[1] - q.z) - Math.hypot(a[0] - q.x, a[1] - q.z)); this.go(...pick(all.slice(0, 6))); } }
    else { this.flee = Math.max(0, (this.flee || 0) - dt); if (this.lost > 1.2 && !c.aid && (this.careT = (this.careT || 0) - dt) <= 0) { this.careT = 1; if (c.bleeding > .06 || c.body.best(c.med)) c.autoAid(); } if (c.aid) { c.ctl.crouch = true; return; } }
    if (this.path) { this.follow(dt, null); c.ctl.sprint = this.flee > 0; } else { this.idle -= dt; if (this.idle <= 0) { this.idle = rand(2, 7); if (Math.random() < .7) this.go(...pick(POINTS.inside)); else this.scan = c.yaw + rand(-1.5, 1.5); } if (this.scan !== undefined) this.aimAt(V(c.eye.x - Math.sin(this.scan) * 5, c.eye.y - .1, c.eye.z - Math.cos(this.scan) * 5), dt, 2.2); }
    this.spread();
  }
  // Something is buzzing overhead
  lookUp(dt) {
    const c = this.c, D = [...this.game.drones.all.values()].find(d => d.alive && d.team !== c.team); if (!D || c.team > 1 || c.state !== 'up' || !c.gun || c.gun.def.melee || c.acts.length || this.lost < 2) return; const d = D.p.distanceTo(c.eye);
    if ((this.skyT = (this.skyT || 0) - dt) <= 0) { this.skyT = .4; this.sky = d < 34 && !this.game.phys.cast(c.eye, V().subVectors(D.p, c.eye).normalize(), d, STATIC); this.skyE = V(rand(-1, 1), rand(-1, 1), rand(-1, 1)).multiplyScalar(d * .035 + D.v.length() * .06); } if (!this.sky) { this.skySeen = 0; return; }
    this.skySeen = (this.skySeen || 0) + dt; this.aimAt(V().copy(D.p).addScaledVector(D.v, d / 700).add(this.skyE), dt, 5); if (this.skySeen > 1.4) { this.pause -= dt; if (this.pause <= 0) { this.skyFire = c.gun.fireAuto || (this.click = !this.click); if (this.skyFire) this.burst += dt; if (this.burst > .3 || !c.gun.fireAuto) { this.burst = 0; this.pause = rand(.5, 1.2); } } }
  }
  spread() { const c = this.c; for (const o of this.game.chars) if (o !== c && o.alive && o.state === 'up') { const p = V().subVectors(c.pos(), o.pos()); p.y = 0; const l = p.length(); if (l < .8 && l > .01) { p.multiplyScalar((.8 - l) / l * 1.6); this.push(p.x, p.z); } } }
  // The murderer looks like everyone else until somebody is alone
  stalk(dt) {
    const c = this.c, g = this.game, knife = c.gun?.type === 'knife'; if (c.state !== 'up') { c.press('R', false); this.path = null; return; } c.ctl.crouch = false; this.lost += dt;
    if ((this.think -= dt) <= 0) {
      this.think = .5; const out = g.chars.filter(o => o !== c && o.alive && !o.cuffed), awake = out.filter(o => o.conscious); this.near = o => awake.filter(w => w !== o && w.eye.distanceTo(c.eye) < 11 && this.seesFrom(w)).length;
      const patience = Math.max(0, 1 - g.modeT / 110); let best = null, bs = 1e9; for (const o of awake) { const crowd = awake.filter(w => w !== o && w.pos().distanceTo(o.pos()) < 6).length, s = o.pos().distanceTo(c.pos()) + crowd * 9 * patience - (o === this.target ? 3 : 0) + (o.part === 'gunman' && o.gun ? 8 : 0); if (s < bs) { bs = s; best = o; } }
      this.target = best || out[0] || null; const t = this.target; if (t) { const d = t.pos().distanceTo(c.pos()); this.go_ = g.modeT > 14 && d < 5 && (this.near(t) <= (g.modeT > 150 ? 9 : g.modeT > 100 ? 2 : g.modeT > 50 ? 1 : 0) || this.hot > 0); }
    }
    this.hot = Math.max(0, (this.hot || 0) - dt); const t = this.target; c.press('R', false); if (!t || g.over) { if (knife) c.draw(3); return; }
    if (!knife && !c.slots[3] && (this.sought = (this.sought || 0) + dt) < 14) { // lost the blade: go back for it, or for anything else that will do
      if ((this.seek = (this.seek || 0) - dt) <= 0) { this.seek = .7; this.want = [...g.items].filter(i => i.def?.melee && !i.holder && !i.stowed && !i.dead).sort((a, b) => c.eye.distanceTo(a.body.translation()) - c.eye.distanceTo(b.body.translation()))[0]; if (this.want) { const p = this.want.body.translation(); this.go(p.x, p.z); } }
      const w = this.want; if (c.gun?.def.melee); else if (w && !w.holder && !w.dead) { const p = w.body.translation(), l = Math.hypot(p.x - c.pos().x, p.z - c.pos().z); if (l < 1.1) { c.ctl.crouch = true; if (c.handOk('R') && !c.hands.R.item) c.take(w, 'R'); } else if (this.path) this.follow(dt, null, .3); return; }
    }
    const d = Math.hypot(t.pos().x - c.pos().x, t.pos().z - c.pos().z), armed = c.gun?.def.melee; if (this.go_) { this.hot = Math.max(this.hot, 4); if (!knife && c.slots[3] && !c.acts.length) c.draw(3); } else if (knife && this.hot <= 0) c.draw(3);
    if (d < 5 && (this.go_ || this.hot > 0)) { this.path = null; this.aimAt(V().copy(t.parts.chest.p), dt, 8); if (d > .95) { c.ctl.mz = 1; c.ctl.sprint = d > 2; } if (d < 1.25 && (armed || !c.gun)) { this.jab = !this.jab; c.press('R', this.jab); } if (g.phys.cast(c.eye, V().subVectors(t.eye, c.eye).normalize(), d, STATIC)) { this.go(t.pos().x, t.pos().z); this.follow(dt, null); } return; }
    if (!this.path || (this.idle -= dt) < 0) { this.idle = 1.2; if (d > 2.4) this.go(t.pos().x, t.pos().z); } if (this.path && d > 2.2) this.follow(dt, null, 1); else this.aimAt(t.eye, dt, 2); this.spread();
  }
  seesFrom(w) { const d = V().subVectors(this.c.eye, w.eye), l = d.length(); return !this.game.phys.cast(w.eye, d.divideScalar(l || 1), l, STATIC); }
  push(wx, wz) { const y = this.c.yaw, s = Math.sin(y), k = Math.cos(y), ctl = this.c.ctl; ctl.mx += wx * k - wz * s; ctl.mz += -wx * s - wz * k; }
  aimAt(p, dt, rate) {
    const c = this.c; if (!p) { c.pitch += (0 - c.pitch) * Math.min(1, dt * 3); return; }
    const d = V().subVectors(p, c.eye), yaw = Math.atan2(-d.x, -d.z), pitch = Math.atan2(d.y, Math.hypot(d.x, d.z)), k = 1 - Math.exp(-dt * rate * this.skill), dy = angDiff(yaw, c.yaw) * k; c.yaw += clamp(dy, -dt * 7, dt * 7); c.pitch += clamp((pitch - c.pitch) * k, -dt * 5, dt * 5);
  }
  follow(dt, look, stop = .45) {
    if (!this.path) return false; const c = this.c, p = c.pos(), n = this.path[this.pi]; if (!n) { this.path = null; return false; }
    const dx = n[0] - p.x, dz = n[1] - p.z, l = Math.hypot(dx, dz); if (l < (this.pi === this.path.length - 1 ? stop : .5)) { this.pi++; return true; }
    this.push(dx / l, dz / l); if (!look) this.aimAt(V(c.eye.x + dx / l * 6, c.eye.y - .15, c.eye.z + dz / l * 6), dt, 5);
    if (Math.hypot(c.vel.x, c.vel.z) < .35) { this.stuck += dt; if (this.stuck > .9) { this.stuck = 0; if (Math.random() < .6) c.kick(); const o = this.goal; this.push(rand(-3, 3), rand(-3, 3)); if (o && Math.random() < .5) this.go(...o); else this.path = null; } } else this.stuck = Math.max(0, this.stuck - dt * 2);
    return l > 3 || !!this.path && this.pi < this.path.length - 1;
  }
  nextGoal() {
    const g = this.game, c = this.c; if (g.mode === 'battle') return this.frontGoal();
    if (this.post && this.role === 'guard') return Math.random() < .55 ? this.post : pick(POINTS.inside);
    if (this.role === 'escort' && g.player?.alive) { const p = g.player.pos(); return c.pos().distanceTo(p) > 3 ? [p.x + rand(-1.5, 1.5), p.z + rand(-1.5, 1.5)] : null; }
    const foes = g.chars.filter(o => g.foes(c, o) && o.conscious && !o.surrender && !o.cuffed);
    if (foes.length && Math.random() < .35 + Math.min(.5, g.modeT * .006)) { const f = pick(foes).pos(); return [f.x + rand(-4, 4), f.z + rand(-4, 4)]; } return pick(Math.random() < .75 ? POINTS.inside : POINTS.yard);
  }
  // Someone is shouting "hands up". Does this one fold?
  pressure(by) {
    const c = this.c; if (c.team > 1 || !c.alive || c.surrender || c.cuffed) return false; const mates = this.game.chars.filter(o => o.team === c.team && o !== c && o.alive && !o.surrender && !o.cuffed).length;
    let p = .06 + (100 - c.blood) * .006 + (c.hp.armR <= 0 || c.hp.armL <= 0 ? .3 : 0) + c.pain * .25 + (c.legsOut ? .3 : 0) + (mates === 0 ? .3 : mates === 1 ? .12 : 0) + (!c.gun || !c.gun.chambered ? .25 : 0) + (this.target ? 0 : .22) + (c.state === 'down' ? .35 : 0) + c.supp * .3 + (this.fold || 0) * .25; return Math.random() < p * (1.35 - this.nerve * .5);
  }
  hostage(dt) {
    const c = this.c, p = c.leader && this.game.chars.includes(c.leader) ? c.leader : this.game.player; c.ctl.crouch = false; if (!c.follow || c.state !== 'up') { if (p && c.state === 'up') this.aimAt(p.eye, dt, 2); return; }
    const t = p?.alive ? p : null; if (!t) return; const d = c.pos().distanceTo(t.pos()); this.idle -= dt; if (d > 2 && (!this.path || this.idle <= 0)) { this.go(t.pos().x, t.pos().z); this.idle = .8; } if (this.path && d > 1.7) this.follow(dt, null); else this.path = null; if (d < 1.7) this.aimAt(t.eye, dt, 3);
  }
  dummy(dt) { this.idle -= dt; if (this.idle <= 0) { this.idle = rand(2, 5); this.scan = this.c.yaw + rand(-1, 1); } if (this.scan !== undefined && this.c.state === 'up') this.aimAt(V(this.c.eye.x - Math.sin(this.scan) * 5, this.c.eye.y, this.c.eye.z - Math.cos(this.scan) * 5), dt, 2); if (this.c.bleeding > .06 && !this.c.aid && this.c.state === 'up' && (this.careT = (this.careT || 0) - dt) <= 0) { this.careT = 1; this.c.autoAid(); } }
}
Object.assign(Bot.prototype, Tactics);
