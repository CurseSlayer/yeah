// A body that another player's computer is simulating. Here it only replays the poses it is sent, but bullets, boots and hands still find it.
import { V, clamp } from './physics.js';

const _p = V(), _UP = V(0, 1, 0);

export function puppetStep(c, dt) {
  c.t += dt; const T = c.track; if (!T?.length) return;
  const t = c.game.net.playT(c.own, clamp((c.beat || 0) * 1.15 - 75, 0, 900)); /* the far ones are heard of less often, so they are shown later */ while (T.length > 1 && T[1].t <= t) T.shift();
  const a = T[0], b = T[1], span = b ? b.t - a.t : 1, k = b ? clamp((t - a.t) / span, 0, 1) : 0, late = b ? 0 : clamp((t - a.t) / 1000, 0, .12);
  if (a !== c.cur) { c.cur = a; flags(c, a); }
  if (c.ride) { c.placed = false; c.yaw += Math.atan2(Math.sin(a.yaw - c.yaw), Math.cos(a.yaw - c.yaw)) * Math.min(1, dt * 20); c.pitch += (a.pitch - c.pitch) * Math.min(1, dt * 20); const r = c.ride; c.game.motor.pose(c); if (r.v.T.seats[r.i].k === 'gun') c.game.motor.aim(c, r.v, dt); if (!c.alive) c.game.motor.leave(c); c.leak(dt, c.bleeding); return; }
  let jump = !c.placed; c.placed = true;
  c.list.forEach((p, i) => {
    p.q.copy(a.q[i]); if (b) p.q.slerp(b.q[i], k);
    if (!p.parent) { p.p.copy(a.p); if (b) { if (a.p.distanceTo(b.p) < 2.5) p.p.lerp(b.p, k); } else p.p.addScaledVector(a.v, late); }
    else if (a.loose[i]) { p.p.copy(a.loose[i]); if (b?.loose[i]) p.p.lerp(b.loose[i], k); }
    else p.p.copy(p.a1).applyQuaternion(p.parent.q).add(p.parent.p).sub(_p.copy(p.a2).applyQuaternion(p.q));
    // After a lag spike or a teleport, appear there: sweeping across the map would bowl everybody over
    if (!p.parent && !jump) jump = p.p.distanceTo(p.body.translation()) > .35;
    p.v.copy(a.v); p.w.set(0, 0, 0);
    if (jump) { p.body.setTranslation(p.p, true); p.body.setRotation(p.q, true); } p.body.setNextKinematicTranslation(p.p); p.body.setNextKinematicRotation(p.q);
  });
  if (jump) for (const p of c.list) c.game.phys.snap(p.body);
  c.vel.copy(a.v); let dy = a.yaw - c.yaw; dy = Math.atan2(Math.sin(dy), Math.cos(dy)); const e = Math.min(1, dt * 20); c.yaw += dy * e; c.pitch += (a.pitch - c.pitch) * e; c.bodyYaw = c.yaw; c.updateEye();
  if (c.state === 'up') for (const s of 'RL') { // footfalls, read off the feet
    const f = c.parts['foot' + s], y = f.p.y; if (y > .115 * c.k) c['hi' + s] = true; else if (c['hi' + s] && y < .085 * c.k) { c['hi' + s] = false; c.game.stepSound(c, f.p, Math.hypot(a.v.x, a.v.z)); }
  }
  if (!c.body.awake) c.body.outT += dt; c.leak(dt, c.bleeding);
}

function flags(c, a) {
  const f = a.f, was = c.state; c.state = f & 2 ? 'up' : 'down'; c.rise = 1; c.ko = f & 2 ? 0 : 1; c.body.awake = !!(f & 128); if (c.body.awake) c.body.outT = 0; c.surrender = !!(f & 4); c.cuffed = !!(f & 8); c.follow = !!(f & 16); c.crouchV = f & 32 ? 1 : 0; c.adsV = f & 64 ? 1 : 0;
  if (!(f & 1) && c.alive) { c.alive = false; c.deadT = c.t; }
  for (const s of ['vest', 'helm']) { const n = a[s], w = c[s]; if (w.lv !== n.lv) { c[s] = n; c.dress(s); } else w.hp = n.hp; } c.ex = a.ex;
  c.blood = a.blood; if (c.bleeding > .04 && a.bleed <= .04) for (const w of c.wounds) if (!w.done) { w.done = true; if (c.parts[w.part].attached && c.alive) c.wrap(w); }
  c.bleeding = a.bleed; c.hands.R.curl = a.curl[0]; c.hands.L.curl = a.curl[1];
  c.list.forEach((p, i) => { if (!(a.mask >> i & 1) && p.attached && p.parent && (a.mask >> c.list.indexOf(p.parent) & 1)) c.severLook(p, _UP); });
  if (was !== c.state || !c.grouped) { c.grouped = true; c.setGroups(); }
}
