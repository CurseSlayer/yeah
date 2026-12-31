// Things guns do that are not shooting: the launcher under the barrel, the bayonet, darts on wires, flares, the range finder, and the
// flash of a scope that is looking your way.
import * as THREE from 'three';
import { V, Q, clamp, lerp, rand, STATIC, PROP, HULL } from './physics.js';
import { Item } from './items.js';
import { GUNS } from './guns.js';
import { ROUNDS, flight } from './ballistics.js';
import { blot } from './soak.js';

const Y = V(0, 1, 0), _v = V(), _w = V(), _q = Q();
export const FLARE = { pop: 1.5, life: 32, sink: 2.3 }, REACH = 7.6;
export class Tools {
  constructor(game) {
    this.game = game; this.flares = []; this.wires = []; this.k = 0; this.way = V(0, 1, 0);
    const c = document.createElement('canvas'); c.width = c.height = 64; const x = c.getContext('2d'), g = x.createRadialGradient(32, 32, 0, 32, 32, 32); g.addColorStop(0, '#fff'); g.addColorStop(.12, 'rgba(255,240,220,.9)'); g.addColorStop(.35, 'rgba(255,200,160,.22)'); g.addColorStop(1, 'rgba(255,180,140,0)'); x.fillStyle = g; x.fillRect(0, 0, 64, 64);
    this.halo = new THREE.SpriteMaterial({ map: new THREE.CanvasTexture(c), blending: THREE.AdditiveBlending, depthWrite: false, transparent: true, toneMapped: false, fog: false }); this.glints = new Map();
    this.line = new THREE.LineBasicMaterial({ color: '#c8b98a' });
  }
  clear() { for (const f of this.flares) this.game.scene.remove(f.s); this.flares.length = 0; for (const w of this.wires) this.cut(w); this.wires.length = 0; for (const s of this.glints.values()) this.game.scene.remove(s); this.glints.clear(); this.calm(); this.game.hud?.set('range', ''); }

  // ---- the grenade launcher under the barrel ----
  tube(c) {
    const G = this.game, g = c.gun; if (!g?.def.tube) return c.say('No launcher under this gun'); if (c.acts.length || c.surrender || !c.conscious || c.sprintV > .6 || g.tubeT > 0) return; c.slugs ??= 6;
    if (g.spentTube) { if (!c.slugs) return c.say('No more grenades for the launcher'); g.tubeT = 2.4; G.audio.at('boltback', g.body.translation(), .6); return; }
    if (g.tubeLess) return; const d = g.def, q = Q().copy(g.body.rotation()), dir = V(0, 0, -1).applyQuaternion(q), at = g.world(V(0, d.gripY - .03, d.support.z - .22)), in1 = g.world(V(0, .03, -.05)), hit = G.phys.cast(in1, _v.subVectors(at, in1).normalize(), in1.distanceTo(at), STATIC), from = hit ? in1 : at, t = GUNS.thumper;
    const n = new Item(G, 'nade', 'slug', from, q); n.owner = c; n.fuse = 4.5; n.live = 0; n.body.setLinvel(V().copy(dir).multiplyScalar(74).add(c.vel), true); G.net?.shot(c, { type: 'thumper' }, from, dir, 0);
    const back = V().copy(dir).multiplyScalar(-2.2), R = V(1, 0, 0).applyQuaternion(q); g.v.add(back); g.w.addScaledVector(R, 5); g.body.setLinvel(g.v, true); g.body.setAngvel(g.w, true); c.parts.chest.v.addScaledVector(back, .2); if (c.isPlayer) c.pitch += .012; G.fx.muzzle(from, dir, t); G.audio.at('thump', from, 1); G.noise(c, from, 26); c.lastShot = G.time; g.spentTube = true; if (!G.endless) c.slugs--; c.say(c.slugs ? '8 loads the next grenade' : 'That was the last grenade', 1.6);
  }

  // ---- cold steel ----
  // Is there somebody close enough in front to run through?
  prey(c, far = 2.5) { let b = null, bd = far; for (const o of this.game.chars) { if (o === c || !o.alive || o.surrender || !(this.game.foes(c, o) || this.game.mode === 'yard')) continue; _v.subVectors(o.parts.chest.p, c.eye); const d = Math.hypot(_v.x, _v.z); if (d < bd && (_v.x * c.flat.x + _v.z * c.flat.z) / (d || 1) > .8) { b = o; bd = d; } } return b; }
  stab(c) { const g = c.gun; if (!g?.def.stab || g.stabT !== undefined || c.acts.length || c.state !== 'up' || !c.active || !(g.at = this.prey(c, 2.3))) return false; g.stabT = 0; g.struck = false; this.game.audio.at('whoosh', c.eye, .6); const f = c.flat; for (const p of c.list) if (p.attached) { p.body.setLinvel(V().copy(p.body.linvel()).addScaledVector(f, .9), true); p.v.addScaledVector(f, .9); } return true; }
  thrust(c, g, dt) {
    g.stabT += dt / .62; const u = g.stabT, G = this.game, o = g.at; if (u < .6 && !g.struck && o) { _v.subVectors(o.parts.chest.p, c.parts.chest.p).setY(0); const d = _v.length(); if (d > .95) { _v.multiplyScalar(clamp((d - .95) * 7, 0, 5) * dt * 7 / d); for (const p of c.list) if (p.attached) p.body.setLinvel(p.v.add(_v), true); } } if (u > .24 && u < .7 && !g.struck) for (const k of [-.16, -.07, .02, .12]) {
      const at = g.world(_v.set(0, g.def.muzzle0.y - .024, g.def.muzzle0.z + k), V()); let m = null; G.phys.overlap(at, .05, 0xffff & ~c.bit & ~HULL, x => { if (x.kind === 'limb' ? m?.kind !== 'limb' : !m) m = x; }); if (!m) continue; g.struck = true; const dir = V().copy(c.fwd);
      if (m.kind === 'limb') { m.char.hit(m.part, V().copy(at).addScaledVector(dir, -.06), dir, rand(42, 56), { owner: c, blade: true, pen: 1.7 }); m.char.blunt(m.part, at, dir, 8, c); G.audio.at('gore', at, .8); G.audio.at('punch', at, .6); if (G.gore) { g.gory = true; for (let i = 0; i < 4; i++) blot(g.gunMesh.geometry, 0, g.def.muzzle0.y - .024, g.def.muzzle0.z - .15 + i * .04, .035, .95, 0, false); } } else if (m.kind === 'glass') m.break(at, dir); else G.audio.at(m.surf === 'metal' ? 'ping' : 'thunk', at, .7); break;
    }
    if (u >= 1) g.stabT = undefined;
  }

  // ---- two darts on wires ----
  zap(c, g, from, dir) {
    const G = this.game, R = V().crossVectors(dir, Y).normalize(), low = V().copy(dir).applyAxisAngle(R, -.075), hits = [dir, low].map(d => { const w = V(rand(-1, 1), rand(-1, 1), rand(-1, 1)).multiplyScalar(.008).add(d).normalize(), h = G.phys.cast(from, w, REACH, 0xffff & ~HULL & ~c.bit), at = V().copy(from).addScaledVector(w, h ? h.t : REACH); return { h, at, who: h?.meta.char || null, part: h?.meta.part }; });
    const [a, b] = hits, who = a.who && a.who === b.who ? a.who : null, plate = who && who.vest.lv > 1 && hits.some(h => h.part === 'chest'); for (const h of hits) this.wire(c, g, h, who && !plate ? 5 : 1.6); G.audio.at('zing', from, .3);
    if (who && !plate) { G.audio.at('sting', a.at, 1); if (who.remote) G.net?.ev('zap', who.idx, c.idx); else this.shock(who, c); } else c.say(plate ? 'The plate stopped the darts' : a.who || b.who ? 'Only one dart hit. It takes two' : 'Both darts missed', 2);
  }
  shock(c, by) { if (c.far) c.real(); if (!c.alive || c.immortal && !c.isPlayer && c.bot === undefined) return; c.zapped = 5; c.zapBy = by; c.balance = 0; c.fall(5.4); c.stiff = Math.max(c.stiff || 0, 5); c.body.pain = Math.min(2, c.body.pain + .45); this.game.voice(c, 'pain'); c.say('Every muscle has locked', 3); if (Math.random() < .75) for (const s of 'RL') c.drop(s); }
  wire(c, g, h, t) { const o = new THREE.Line(new THREE.BufferGeometry().setAttribute('position', new THREE.BufferAttribute(new Float32Array(30), 3)), this.line); o.frustumCulled = false; this.game.scene.add(o); const p = h.who && h.who.parts[h.part]; this.wires.push({ o, g, p, at: p ? V().copy(h.at).sub(p.p).applyQuaternion(_q.copy(p.q).invert()) : h.at, t }); }
  cut(w) { this.game.scene.remove(w.o); w.o.geometry.dispose(); }

  // ---- a sun on a parachute ----
  light(at, told) { const G = this.game, s = new THREE.Sprite(this.halo.clone()); s.material.color.set('#ffb48a'); G.scene.add(s); this.flares.push({ p: V().copy(at), t: 0, s, low: G.phys.cast(at, { x: 0, y: -1, z: 0 }, 300, STATIC)?.t ?? 60 }); if (this.flares.length > 4) G.scene.remove(this.flares.shift().s); G.audio.at('hiss', at, 1.2); if (!told) G.net?.ev('flare', +at.x.toFixed(1), +at.y.toFixed(1), +at.z.toFixed(1)); }
  glow(f) { return clamp(f.t / .7, 0, 1) * clamp((FLARE.life - f.t) / 4, 0, 1) * (.86 + .1 * Math.sin(f.t * 31) + .06 * Math.sin(f.t * 13.7)); }
  lit(p) { return this.flares.some(f => (f.p.x - p.x) ** 2 + (f.p.z - p.z) ** 2 < 8100 && this.glow(f) > .4); }
  calm() { const G = this.game, b = this.base; if (!b) return; G.sun.color.copy(b.c); G.sun.intensity = b.i; G.hemi.intensity = b.h; this.base = null; this.k = 0; }
  // While it burns, at night, the moon hands its shadows over to it
  shine(cam) {
    const G = this.game; let best = null, k = 0; for (const f of this.flares) { const d = f.p.distanceTo(cam), g = this.glow(f) * clamp(1.25 - d / 260, 0, 1); if (g > k) { k = g; best = f; } } if (!best || !G.dark || G.phase === 'menu') return this.calm();
    const b = this.base ||= { c: G.sun.color.clone(), i: G.sun.intensity, h: G.hemi.intensity }; this.k = k; const w = clamp(k * 3, 0, 1); this.way.subVectors(best.p, cam); this.way.y = Math.max(this.way.y, 6); this.way.normalize().multiplyScalar(w).addScaledVector(G.sunDir, 1 - w).normalize(); G.sun.color.copy(b.c).lerp(_c.set('#ffb78c'), w); G.sun.intensity = b.i + 3.4 * k; G.hemi.intensity = b.h + .85 * k;
  }
  get sun() { return this.base ? this.way : this.game.sunDir; }

  // ---- every step ----
  update(dt) {
    const G = this.game, p = G.player; for (const c of G.chars) if (c.zapped > 0) { c.zapped -= dt; if (!c.far && Math.random() < dt * 40) for (const n of ['chest', 'uarmR', 'uarmL', 'thighR', 'thighL']) { const o = c.parts[n]; if (o.attached) o.body.applyTorqueImpulse({ x: rand(-1, 1) * o.mass * .012, y: rand(-1, 1) * o.mass * .012, z: rand(-1, 1) * o.mass * .012 }, true); } if (c.zapped <= 0 && c.alive && c.conscious && !c.isPlayer && c.bot && c.team !== 4 && !c.surrender && c.zapBy?.alive && c.zapBy.pos().distanceTo(c.pos()) < 9 && Math.random() < .5) G.yieldUp(c, c.zapBy, true); }
    const g = p?.gun; if (g?.tubeT > 0) { const was = g.tubeT; g.tubeT -= dt; if (was > 1.2 && g.tubeT <= 1.2) G.audio.at('shellin', g.body.translation(), .8); if (g.tubeT <= 0) { g.spentTube = false; G.audio.at('boltfwd', g.body.translation(), .7); p.say('Launcher loaded', 1.2); } }
    for (let i = this.flares.length - 1; i >= 0; i--) { const f = this.flares[i], A = G.air; f.t += dt; const u = A.share(clamp(f.low, 1, 60)); if (f.low > .4) { f.low -= FLARE.sink * dt; f.p.y -= FLARE.sink * dt; f.p.x += A.x * u * .8 * dt; f.p.z += A.z * u * .8 * dt; } if ((f.puff = (f.puff || 0) - dt) < 0) { f.puff = .09; G.fx.particle(f.p, V(A.x * u, rand(.3, 1), A.z * u), .15, rand(.6, 1.2), rand(1.4, 2.4), '#b9b1a6', .2, 1, .1); if (Math.random() < .3) G.fx.particle(f.p, V(rand(-1, 1), -1, rand(-1, 1)), .03, .01, .8, '#ff9a5a', 1, .3, -5); } if (f.t > FLARE.life) { G.scene.remove(f.s); this.flares.splice(i, 1); } }
    for (let i = this.wires.length - 1; i >= 0; i--) { const w = this.wires[i]; w.t -= dt; if (w.t <= 0 || w.g.dead || !w.g.holder) { this.cut(w); this.wires.splice(i, 1); } }
    if ((this.rT = (this.rT || 0) - dt) < 0) { this.rT = .2; this.measure(p); this.glint(p); }
  }
  // How far it is, and what the fall of the bullet and the wind will do on the way
  measure(p) {
    const G = this.game, g = p?.gun, d = g?.def; if (!d?.range || !p.alive || p.adsV < .6 || G.fpv) return G.hud.set('range', ''); const m = g.world(d.muzzle), dir = V(0, 0, -1).applyQuaternion(_q.copy(g.body.rotation())), h = G.phys.cast(m, dir, 700, 0xffff & ~HULL & ~p.bit); if (!h) return G.hud.set('range', 'out of range'); const R = ROUNDS[d.load]; if (!R) return G.hud.set('range', `${Math.round(h.t)} m`);
    const f = flight(R, d.speed, G.air, h.t), side = (G.air.x * -dir.z + G.air.z * dir.x) * f.lag, cm = v => (Math.abs(v) < 1 ? Math.round(Math.abs(v) * 100) + ' cm' : Math.abs(v).toFixed(1) + ' m'); G.hud.set('range', `${h.t < 20 ? h.t.toFixed(1) : Math.round(h.t)} m, lands ${cm(f.drop)} low${Math.abs(side) > .02 ? `, ${cm(side)} ${side > 0 ? 'right' : 'left'}` : ''}`);
  }
  // Glass that is pointed at you catches the light, and gives the marksman away
  glint(p) {
    const G = this.game, seen = new Set(); if (p && !G.dark && !G.wet) for (const c of G.chars) { const o = c.gun?.def.lens; if (c === p || !c.alive || !o?.fr || (o.mag || 1) < 2.4 || c.adsV < .5) continue; const at = c.gun.world(_v.set(0, o.y, o.front - .01), V()), to = _w.subVectors(G.cam.position, at), d = to.length(); if (d < 28 || c.fwd.dot(to.divideScalar(d)) < .992) continue; const h = G.phys.cast(at, to, d - .5, STATIC | PROP); if (h && h.t < d - 1.5) continue; seen.add(c); let s = this.glints.get(c); if (!s) { s = new THREE.Sprite(this.halo.clone()); G.scene.add(s); this.glints.set(c, s); } s.position.copy(at).addScaledVector(to, .1); s.scale.setScalar(d * .02 * rand(.5, 1.5) * (.6 + o.fr * 25)); }
    for (const [c, s] of this.glints) if (!seen.has(c)) { G.scene.remove(s); s.material.dispose(); this.glints.delete(c); }
  }
  draw() {
    const G = this.game, cam = G.cam.position; for (const f of this.flares) { const k = this.glow(f), d = f.p.distanceTo(cam); f.s.position.copy(f.p); f.s.scale.setScalar(k * (2.2 + d * .07)); }
    for (const w of this.wires) { const a = w.g.def.muzzle, A = _v.copy(a).applyQuaternion(w.g.group.quaternion).add(w.g.group.position), B = _w.copy(w.at); if (w.p) B.applyQuaternion(w.p.mesh.quaternion).add(w.p.mesh.position); const P = w.o.geometry.attributes.position, l = A.distanceTo(B); for (let i = 0; i < 10; i++) { const u = i / 9; P.setXYZ(i, lerp(A.x, B.x, u), lerp(A.y, B.y, u) - Math.sin(u * Math.PI) * l * .05, lerp(A.z, B.z, u)); } P.needsUpdate = true; }
    this.shine(cam);
  }
}
const _c = new THREE.Color();
