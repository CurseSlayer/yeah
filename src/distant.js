// People nobody is near. A full body costs a hundred and twenty careful steps a second; one that is only ever seen from far off gets
// twenty, posed directly instead of being held up by muscles. They still walk, aim, shoot, reload, bleed and stop bullets. The moment
// anything touches them, or a player comes close, they are handed back to the physics engine where they stand.
import { V, Q, clamp, lerp, smooth, rand, angDiff, ik2, freeBit } from './physics.js';

const EVERY = 6, _p = V(), _d = V(), _h = V(), _a = V(), _pole = V(), _q = Q(), _f = Q(), _qa = Q(), _qb = Q(), Zero = { x: 0, y: 0, z: 0 }, X = V(1, 0, 0), Y = V(0, 1, 0);
const put = (p, parent) => p.p.copy(p.a1).applyQuaternion(parent.q).add(parent.p).sub(_p.copy(p.a2).applyQuaternion(p.q)); // hang a limb on its joint
const own = c => ['R', 'L'].map(s => c.hands[s].item).filter(Boolean);

export const mayRest = c => !c.remote && !c.ride && !c.hung && c.state === 'up' && c.rise >= 1 && c.alive && c.conscious && !c.crawling && !c.acts.length && !c.auto && !c.surrender && !c.cuffed && c.t > 1 && c.game.time > (c.nearT || 0) && c.stagger < .3 && c.grounded && own(c).every(i => i.kind === 'gun') && !c.hands.R.grab && !c.hands.L.grab && c.list.every(p => p.attached);
// Somebody lying still, dead or senseless, needs nothing from the engine either
const still = c => { if (c.remote || c.ride || c.state !== 'down' || c.conscious || c.t < 2 || c.game.time < (c.nearT || 0) || c.limpOn && c.conscious || own(c).length) return c.stillN = 0; const v = [c.parts.pelvis, c.parts.head, c.parts.shinR, c.parts.farmL].every(p => { const l = p.body.linvel(); return l.x * l.x + l.y * l.y + l.z * l.z < .02; }); return c.stillN = v ? (c.stillN || 0) + 1 : 0; };
// Out of the physics engine's care
export function rest(c) {
  const F = c.game.phys, S = F.synced; c.far = true; F.away.add(c); c.fpos = V().copy(c.parts.pelvis.p); c.fvel = V().copy(c.vel); c.gait = rand(1); c.sinceF = 0; c.foot = { R: V(), L: V() }; for (const p of c.list) { F.enable(p.body, false); S.delete(p.body.syncEntry); p.fp = V().copy(p.p); p.fq = Q().copy(p.q); }
  c.lying = c.state === 'down'; for (const i of own(c)) { F.enable(i.body, false); S.delete(i.body.syncEntry); i.fp = V().copy(i.body.translation()); i.fq = Q().copy(i.body.rotation()); i.np = i.fp.clone(); i.nq = i.fq.clone(); }
}
export function wake(c) {
  const G = c.game, S = G.phys.synced; c.far = false; G.phys.away.delete(c); c.bit = freeBit(G.chars, c); const v = c.lying ? c.fvel.set(0, 0, 0) : c.fvel; const back = b => { G.phys.enable(b, true); b.setLinvel(v, true); b.setAngvel(Zero, true); S.add(b.syncEntry); G.phys.snap(b); };
  for (const p of c.list) { p.body.setTranslation(p.p, true); p.body.setRotation(p.q, true); back(p.body); p.v.copy(v); p.w.set(0, 0, 0); p.vs.copy(v); } for (const i of own(c)) { back(i.body); i.setGroups(); }
  if (c.lying) { c.lying = false; c.stillN = 0; c.nearT = Math.max(c.nearT || 0, G.time + 1); for (const p of c.list) if (!p.parent || p.attached) p.dirty = false; return c.setGroups(); }
  for (const s of 'RL') { const f = c.feet[s]; f.pos.copy(c.parts['foot' + s].p); f.prev.copy(f.pos); f.t = 1; f.yaw = c.bodyYaw; } c.vel.copy(v); c.grounded = true; c.balance = 1; if (c.auto) c.auto = false; c.setGroups();
}

export function farStep(c, dt) {
  if ((c.game.tick + c.idx) % EVERY) return; dt *= EVERY; if (c.lying) { c.t += dt; if (!c.alive && c.bleeding <= 0) return; c.ko = Math.max(0, c.ko - dt); c.downT += dt; c.vitals(dt); if (c.far && c.conscious) c.real(); return; } const G = c.game, M = G.map, P = c.parts, pel = P.pelvis, C = c.ctl, k = 1 - Math.exp(-dt * 9);
  for (const p of c.list) { p.fp.copy(p.p); p.fq.copy(p.q); } for (const i of own(c)) if (i.np) { i.fp.copy(i.np); i.fq.copy(i.nq); } c.sinceF = 0; c.t += dt;
  c.updateEye(); c.reflexes(dt); c.vitals(dt); if (!c.far) return; if (!c.conscious || !c.alive || c.crawling || c.surrender || c.cuffed) return c.real();
  c.stagger = Math.max(0, c.stagger - dt * 1.3); c.climb = Math.max(0, c.climb - dt * 6);

  // Where to
  let mx = C.mx, mz = C.mz; const ml = Math.min(1, Math.hypot(mx, mz)), l = Math.hypot(mx, mz); if (l > 1) { mx /= l; mz /= l; } const lame = c.legsOut, run = C.sprint && mz > .3 && !lame && c.crouchV < .4 && !C.ads;
  c.crouchV = lerp(c.crouchV, C.crouch ? 1 : 0, k * .8); c.leanV = lerp(c.leanV, C.lean, k); c.adsV = lerp(c.adsV, C.ads && c.gun ? 1 : 0, k * .7); c.sprintV = lerp(c.sprintV, run ? 1 : 0, k * .55); c.bend = 0;
  const sp = c.topSpeed(mz, lame, false), sy = Math.sin(c.yaw), cy = Math.cos(c.yaw), v = c.fvel, e = 1 - Math.exp(-dt * 4.5); v.x = lerp(v.x, (mx * cy - mz * sy) * sp, e); v.z = lerp(v.z, (-mx * sy - mz * cy) * sp, e); v.y = 0;
  const at = c.fpos; let x = at.x + v.x * dt, z = at.z + v.z * dt; if (!M.free(x, z)) { if (!M.free(at.x, at.z)) { const [i, j] = M.nearestFree(at.x, at.z), ax = M.nx0 + (i + .5) * M.C - at.x, az = M.nz0 + (j + .5) * M.C - at.z, a = Math.hypot(ax, az) || 1; x = at.x + ax / a * Math.min(a, 1.4 * dt); z = at.z + az / a * Math.min(a, 1.4 * dt); } else if (M.free(x, at.z)) z = at.z; else if (M.free(at.x, z)) x = at.x; else { x = at.x; z = at.z; } v.x = (x - at.x) / dt; v.z = (z - at.z) / dt; }
  const spd = Math.hypot(v.x, v.z), gy = M.y(x, z); c.groundY = Math.abs(gy - c.groundY) > 1 ? gy : lerp(c.groundY, gy, .6); at.set(x, c.groundY + c.hipHeight(ml, lame, false, 1), z); c.vel.copy(v);

  // How to hold it
  const dy = angDiff(c.yaw, c.bodyYaw), moving = ml > .1; c.bodyYaw += (moving || Math.abs(dy) > .75 ? dy : 0) * (1 - Math.exp(-dt * 8)); const T = c.posture(spd, 0, 0, 1, false, lame, true);
  pel.q.copy(T.pelvis); pel.p.copy(at); P.chest.q.copy(T.chest); put(P.chest, pel); P.head.q.copy(T.head); put(P.head, P.chest); c.updateEye();
  // Legs: each foot stands still on the ground for half of a stride and swings forward for the other half
  const L = .5 + .27 * spd, ox = spd > .15 ? v.x / spd : 0, oz = spd > .15 ? v.z / spd : 0, bx = Math.cos(c.bodyYaw), bz = -Math.sin(c.bodyYaw), was = c.gait; c.gait = (c.gait + spd * dt / (2 * L)) % 1; c.phase = c.gait * Math.PI * 2;
  for (const s of ['R', 'L']) {
    const g = s === 'R' ? 1 : -1, u = (c.gait + (g > 0 ? 0 : .5)) % 1, w = u < .5 ? smooth(u * 2) - .5 : 1.5 - u * 2, up = u < .5 && spd > .15 ? Math.sin(u * 2 * Math.PI) : 0, wide = (.124 + c.crouchV * .05) * g, st = spd > .15 ? 0 : -c.crouchV * .16 * g, F = _h.set(x + bx * wide + ox * w * L - Math.sin(c.bodyYaw) * st, 0, z + bz * wide + oz * w * L - Math.cos(c.bodyYaw) * st); if (spd <= .15) { const o = c.foot[s]; if (o.lengthSq() && Math.hypot(o.x - F.x, o.z - F.z) < .3) { F.x = o.x; F.z = o.z; } } F.y = M.y(F.x, F.z) + .045 * c.k + up * (.055 + spd * .034); c.foot[s].copy(F);
    _f.setFromAxisAngle(Y, c.bodyYaw); if (up) _f.multiply(_q.setFromAxisAngle(X, lerp(-.55, .3, u * 2) * up * Math.min(1, spd / 2))); const th = P['thigh' + s], sh = P['shin' + s], ft = P['foot' + s], ankle = _a.set(0, .045 * c.k, .03 * c.k).applyQuaternion(_f).add(F), hip = _d.copy(th.a1).applyQuaternion(pel.q).add(pel.p).clone(); _pole.set(-Math.sin(c.bodyYaw) + bx * g * .12, .15, -Math.cos(c.bodyYaw) + bz * g * .12); ik2(hip, ankle, c.thighL, c.shinL, _pole, -1, _qa, _qb); th.q.copy(_qa); put(th, pel); sh.q.copy(_qb); put(sh, th); ft.q.copy(_f); put(ft, sh);
  }
  if (spd > .3 && (was < .5) !== (c.gait < .5)) G.stepSound(c, at, spd);
  c.useHands(dt); if (!c.far) return; // the hands may have dropped something, and that wakes people up
  for (const p of c.list) { p.v.copy(v); p.w.set(0, 0, 0); p.vs.copy(v); } pel.body.setTranslation(pel.p, false);
}
export function farHold(c, it, tp, tq, h, dt) { it.v.copy(c.fvel); it.w.set(0, 0, 0); if (it.np) { it.np.copy(tp); it.nq.copy(tq); } it.body.setTranslation(tp, false); it.body.setRotation(tq, false); if (it.kind === 'gun') c.gunStep(it, h, dt); }
export function farArm(ua, fa, hd, q1, q2, q3) { ua.q.copy(q1); put(ua, ua.parent); fa.q.copy(q2); put(fa, ua); hd.q.copy(q3); put(hd, fa); }
// The same time and the same magazines as a real reload, without the handling
export function farLoad(c, dt) {
  const g = c.gun; if (!c.auto || !g) return; const d = g.def, n = d.mag ? 0 : Math.min(d.cap - g.mag, c.loose[g.type] || 0); c.farLoad = (c.farLoad || 0) + dt; if (c.farLoad < (d.mag ? 2.9 : 1 + n * .62) * (d.reload || 1)) return; c.auto = false;
  if (d.mag) { const l = c.spare[g.type]; if (l?.length) { if (g.hasMag && g.mag > 0) l.unshift(g.mag); g.mag = l.pop(); g.hasMag = true; } } else if (n > 0) { g.mag += n; c.loose[g.type] -= n; } g.jam = false; g.boltHeld = 0; g.lid = false; if (!g.chambered && g.mag > 0) { g.chambered = true; g.dry = false; if (!d.brk) g.mag--; } if (d.brk) g.open = false; c.game.audio.at(d.mag ? 'magin' : 'shellin', g.np || c.eye, .7);
}
// Drawn between the last two poses. How much of anybody is drawn also depends on how far off they are
export function farFrame(c, dt) {
  const G = c.game; if ((c.lodT = (c.lodT ?? 0) - dt) <= 0) { c.lodT = rand(.2, .3); const cam = G.cam, d = c.parts.pelvis.p.distanceTo(cam.position) * cam.fov / 78 / (G.player?.adsV > .5 ? G.optics.mag(G.player.gun) : 1), was = c.near; c.near = d < 26 / (G.light ? 1.6 : 1); if (was !== c.near) { for (const s of 'RL') c.hands[s].fingers.visible = c.near; if (c.face) c.face.mesh.visible = c.near; } const sh = d < 55; if (sh !== c.shade) { c.shade = sh; c.root.traverse(o => { if (o.isMesh) o.castShadow = sh; }); } }
  if (!c.far || c.lying && c.sinceF > .2) return; c.sinceF += dt; const a = clamp(c.sinceF * 20, 0, 1); for (const p of c.list) { p.mesh.position.lerpVectors(p.fp, p.p, a); p.mesh.quaternion.slerpQuaternions(p.fq, p.q, a); } for (const s of 'RL') { const i = c.hands[s].item; if (i?.np) { i.group.position.lerpVectors(i.fp, i.np, a); i.group.quaternion.slerpQuaternions(i.fq, i.nq, a); } }
}

// Who gets the full treatment: whoever a player could walk up to, then the nearest of the rest
export const KEEP = 13;
export class Crowd {
  constructor(game) { this.game = game; this.t = 0; }
  eyes() { const G = this.game, E = G.chars.filter(c => c.isHuman).map(c => c.pos()); if (!G.player?.alive || G.fpv || G.debugCam) E.push(G.cam.position); return E; }
  update(dt) {
    if ((this.t -= dt) > 0) return; this.t = .2; const G = this.game; if (!G.war || G.chars.length <= KEEP) { for (const c of G.chars) if (c.far) wake(c); return; } const E = this.eyes(), L = [];
    for (const c of G.chars) { if (c.remote) continue; const p = c.pos(); c.gap = Math.min(...E.map(e => Math.hypot(e.x - p.x, e.z - p.z)), 999); if (c.state === 'down' && !c.conscious && !c.isHuman) { if (c.far) { if (c.gap < 9) wake(c); } else if (c.gap > 11 && still(c) > 4) rest(c); continue; } if (!c.isHuman) L.push(c); } L.sort((a, b) => a.gap - b.gap); let n = 0; const keep = G.light ? 8 : KEEP;
    for (const c of L) { const real = c.gap < (c.far ? 26 : 32) || c.gap < (c.far ? 62 : 72) && n < keep; if (real) { n++; if (c.far) { wake(c); c.nearT = G.time + 1.5; } } else if (!c.far && mayRest(c)) rest(c); else if (!c.far) n++; }
  }
}
