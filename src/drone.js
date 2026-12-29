// A small quadcopter only players have. It flies from its own camera while your body stands where you left it.
import * as THREE from 'three';
import { V, Q, clamp, lerp, rand, STATIC, PROP, SMALL, CHARS } from './physics.js';
import { Kit, loft, merge, METAL, POLY, GLOSS, PLAIN, CLOTH } from './mesh.js';
import { Item, itemMat } from './items.js';
import { rocketKit } from './gadgets.js';

const LIFE = 110, RANGE = 260, REPLACE = 40, RACE = { life: 50, wait: 28, big: 1.25 }, MASK = STATIC | PROP | SMALL | CHARS;
let geo, geoR, blade, bladeR;
function model() { // a folding camera drone: grey shell, arms out to the corners, a camera on a gimbal under the nose
  if (!geo) {
    const k = new Kit(), g = '#6d7277', d = '#2c3032';
    k.of(POLY).add(loft([[-.026, .03, .07, 0, .0, d], [-.02, .041, .086, 0, 0, g], [.004, .046, .094, 0, 0, g], [.02, .04, .084, 0, .004, g], [.03, .026, .06, 0, .012, g]], 22, .45), null, 0, 0, 0).box(.052, .02, .092, d, 0, .031, .022).box(.03, .003, .012, '#9a9da1', 0, .042, .05).of(GLOSS); for (const s of [-1, 1]) k.cyl(.0065, .004, '#0c1014', s * .02, .004, -.0935, .006, 14).cyl(.0065, .004, '#0c1014', s * .02, .004, .0935, .006, 14);
    k.of(METAL).box(.044, .006, .012, '#4b4d50', 0, -.026, -.06).box(.005, .026, .012, '#4b4d50', .022, -.036, -.06).of(POLY).ball(.0155, d, 0, -.043, -.064, [1, 1, 1.05], 16).of(GLOSS).cyl(.0098, .008, '#0a0d14', 0, -.043, -.079, .0098, 18).cyl(.0068, .001, '#33507a', 0, -.043, -.0836, .0068, 16);
    for (const s of [-1, 1]) for (const f of [-1, 1]) { const x = s * .135, z = f * .115; k.of(POLY).add(new THREE.CapsuleGeometry(.0085, .1, 4, 10).rotateX(Math.PI / 2), g, s * .087, .008, f * .092, 0, -s * f * 1.14 + (f > 0 ? Math.PI : 0), 0); k.ycyl(.0155, .02, d, x, .014, z, .0165, 18).ycyl(.0095, .045, g, x, -.018, z, .006, 12).of(METAL).ycyl(.0135, .012, '#77797c', x, .03, z, .012, 18).ycyl(.003, .01, '#33363a', x, .039, z, .003, 8).of(); }
    geo = k.of().geo(); blade = new THREE.CircleGeometry(.074, 28); blade.rotateX(-Math.PI / 2);
  } return craft(geo, blade, .135, .115, .041, [0, .012, .097]);
}
export function racer() { // carbon plates, bare motors, a battery held on with a strap, and a rocket warhead tied underneath
  if (!geoR) {
    const k = new Kit(), C = '#1b1d1f', R = '#b5342a';
    k.of(POLY); for (const s of [-1, 1]) k.box(.022, .006, .34, C, 0, -.004, 0, 0, s * .8, 0); k.box(.05, .003, .15, C, 0, -.002, 0).box(.046, .003, .14, C, 0, .03, 0); k.of(METAL); for (const s of [-1, 1]) for (const z of [-.06, .06]) k.ycyl(.003, .03, '#c9a227', s * .018, .014, z, .003, 8); k.of(PLAIN).box(.034, .012, .034, '#1f4a2c', 0, .012, .01).box(.03, .004, .03, '#26282b', 0, .022, .01);
    k.of(PLAIN).box(.036, .034, .1, '#26292e', 0, .05, .012).box(.0365, .012, .06, '#c98a1b', 0, .052, .012).of(CLOTH).box(.038, .037, .016, R, 0, .05, .02).of(METAL).box(.014, .018, .016, '#c98a1b', .012, .05, .068).of(POLY).cyl(.0018, .07, '#a3261b', .012, .04, .07, .0018, 6).cyl(.0018, .07, C, .006, .04, .07, .0018, 6);
    for (const s of [-1, 1]) k.box(.003, .03, .026, C, s * .013, .018, -.078, .5); k.of(PLAIN).box(.022, .022, .018, '#303338', 0, .02, -.082, .5).of(GLOSS).cyl(.0072, .012, '#0a0d14', 0, .0265, -.096, .0072, 14).of(POLY).ycyl(.0014, .1, C, -.014, .06, .082, .0014, 6).ycyl(.006, .014, R, -.014, .11, .082, .006, 10); k.g.at(-1);
    for (const s of [-1, 1]) for (const f of [-1, 1]) { const x = s * .118, z = f * .122; k.of(METAL).ycyl(.0135, .012, '#26282b', x, .006, z, .0135, 18).ycyl(.0142, .009, '#8f3a2a', x, .017, z, .0142, 18).ycyl(.0025, .014, '#c9a227', x, .028, z, .0025, 8).of(); }
    const w = rocketKit(); const g = merge(w.g); g.scale(.92, .92, .78); g.translate(0, -.05, -.02); k.g.push(g); k.of(CLOTH); for (const z of [-.06, .05]) k.box(.05, .055, .008, '#d8d4c4', 0, -.032, z); geoR = k.of().geo(); bladeR = new THREE.CircleGeometry(.064, 28); bladeR.rotateX(-Math.PI / 2);
  } return craft(geoR, bladeR, .118, .122, .031, [0, .05, .073]);
}
function craft(geo, blade, x, z, y, led) {
  const G = new THREE.Group(), m = new THREE.Mesh(geo, itemMat()); m.castShadow = true; m.userData.keep = true; G.add(m); const disc = new THREE.MeshBasicMaterial({ color: '#2a2d30', transparent: true, opacity: .24, side: THREE.DoubleSide, depthWrite: false }); G.discs = []; for (const s of [-1, 1]) for (const f of [-1, 1]) { const b = new THREE.Mesh(blade, disc); b.position.set(s * x, y, f * z); G.add(b); G.discs.push(b); }
  G.led = new THREE.Mesh(new THREE.SphereGeometry(.004, 6, 4), new THREE.MeshBasicMaterial({ color: '#ff3b20' })); G.led.position.set(...led); G.add(G.led); return G;
}

const chips = (G, p) => { for (let i = 0; i < 7; i++) G.fx.particle(p, V(rand(-2, 2), rand(0, 2.5), rand(-2, 2)), .02, .05, rand(.3, .7), i % 2 ? '#2b2d30' : '#8d949b', .9, 1, 6); };
export class Drone {
  constructor(sys, n, team, p, yaw) { this.sys = sys; this.game = sys.game; this.n = n; this.team = team; this.p = p; this.v = V(0, 1.5, 0); this.yaw = yaw; this.pitch = -.15; this.tx = 0; this.tz = 0; this.hp = 30; this.alive = true; this.t = 0; this.to = p.clone(); this.g = this.make(); this.g.position.copy(p); this.game.scene.add(this.g); }
  make() { return model(); }
  dispose() { this.game.scene.remove(this.g); this.g.traverse(o => { if (!o.userData.keep) o.material?.dispose(); }); this.game.audio.hum(this, 0); this.gone = true; }
  look() { const g = this.g; g.position.copy(this.p); g.rotation.set(this.tx, this.yaw, this.tz, 'YXZ'); const on = this.alive && !this.landed; for (const d of g.discs) { d.visible = on; } g.led.visible = on && this.t % 1 < .5; }
  // Somebody shot it, or it flew into something
  hurt(d, by) { if (!this.alive) return; this.hp -= d; chips(this.game, this.p); this.game.audio.at('ping', this.p, .6); if (this.hp <= 0) this.down(by); else { this.v.add(V(rand(-3, 3), rand(-1, 1), rand(-3, 3))); this.glitch = 1; } }
  down(by) { if (!this.alive) return; this.alive = false; this.t = 0; this.spin = V(rand(-7, 7), rand(-12, 12), rand(-7, 7)); this.game.audio.at('crack', this.p, .7); this.sys.lost(this, by); }
  // Flying, or falling once it is broken
  step(dt, want) {
    const G = this.game, M = G.map; this.t += dt; const v = this.v;
    if (!this.alive) { if (!this.landed) { v.y -= 9.8 * dt; this.tx += this.spin.x * dt; this.yaw += this.spin.y * dt; this.tz += this.spin.z * dt; } }
    else {
      const s = Math.sin(this.yaw), c = Math.cos(this.yaw), ax = want.x * c + want.z * s, az = -want.x * s + want.z * c, k = 1 - Math.exp(-dt * 1.9), ox = v.x, oz = v.z; v.x = lerp(v.x, ax + Math.sin(this.t * .9) * .15, k); v.z = lerp(v.z, az + Math.cos(this.t * .7) * .15, k); v.y = lerp(v.y, want.y + Math.sin(this.t * 1.7) * .07, 1 - Math.exp(-dt * 3)); { const A = G.air, h = A.share(clamp(this.p.y - M.y(this.p.x, this.p.z), .2, 40)) * dt * .16; v.x += (A.x - A.mean.x * A.speed * .6) * h; v.z += (A.z - A.mean.z * A.speed * .6) * h; } // it leans into a steady wind, but not into gusts
      const fx = (v.x - ox) / dt * .045 + v.x * .02, fz = (v.z - oz) / dt * .045 + v.z * .02; this.tx = lerp(this.tx, clamp(fx * s + fz * c, -.6, .6), dt * 6); this.tz = lerp(this.tz, clamp(-(fx * c - fz * s), -.6, .6), dt * 6);
      const roof = M.y(this.p.x, this.p.z) + 42; if (this.p.y > roof) v.y = Math.min(v.y, -1);
    }
    const L = v.length() * dt; if (L > 1e-5) { const d = V().copy(v).normalize(), h = G.phys.cast(this.p, d, L + .16, MASK); if (h) {
      const sp = -v.dot(h.n); if (this.alive) { if (sp > 3.4) this.hurt((sp - 3) * 6, null); v.addScaledVector(h.n, sp * 1.35).multiplyScalar(.6); this.glitch = Math.max(this.glitch || 0, .5); if (sp > 1) G.audio.at('tick', this.p, .5); } else if (h.n.y > .5) { if (sp > 1.4) { v.addScaledVector(h.n, sp * 1.3).multiplyScalar(.5); this.spin.multiplyScalar(.5); G.audio.at('thunk', this.p, .4); } else { this.landed = true; v.set(0, 0, 0); } } else v.addScaledVector(h.n, sp * 1.4).multiplyScalar(.5);
    } else this.p.addScaledVector(v, dt); }
    const g = M.y(this.p.x, this.p.z) + .1; if (this.p.y < g) { this.p.y = g; if (this.alive) v.y = Math.max(0, v.y); else { this.landed = true; v.set(0, 0, 0); } }
  }
}

// The other kind: fast, fragile, one way. It goes where its nose points and bursts on whatever it meets
export class Racer extends Drone {
  constructor(...a) { super(...a); this.hp = 14; this.pitch = 0; this.roll = 0; this.boost = 0; this.race = true; this.v.set(0, 2.5, 0); }
  make() { return racer(); }
  get armed() { return this.t > .7; }
  look() { const g = this.g; g.position.copy(this.p); g.rotation.set((this.tx || 0) + clamp(this.pitch, -1.2, 1), this.yaw, this.roll, 'YXZ'); const on = this.alive && !this.landed; for (const d of g.discs) d.visible = on; g.led.visible = on; }
  hurt(d, by) { if (!this.alive) return; this.hp -= d; chips(this.game, this.p); this.game.audio.at('ping', this.p, .6); if (this.hp <= 0) this.down(by); else this.glitch = 1; }
  step(dt, w) {
    const G = this.game, v = this.v; this.t += dt; if (this.landed) return;
    if (!this.alive) { v.y -= 9.8 * dt; this.tx = (this.tx || 0) + this.spin.x * dt; this.yaw += this.spin.y * dt; this.roll += this.spin.z * dt; }
    else {
      const cp = Math.cos(this.pitch), s = Math.sin(this.yaw), c = Math.cos(this.yaw), sp = w.go, k = 1 - Math.exp(-dt * (w.go > 6 ? 2.1 : 2.8)), tx = -s * cp * sp + c * w.side * 8, ty = Math.sin(this.pitch) * sp + w.up * 6.5, tz = -c * cp * sp - s * w.side * 8;
      v.x = lerp(v.x, tx, k); v.y = lerp(v.y, ty, k); v.z = lerp(v.z, tz, k); { const A = G.air, h = A.share(clamp(this.p.y - G.map.y(this.p.x, this.p.z), .2, 60)) * dt * .7; v.x += A.x * h; v.z += A.z * h; } const turn = (this.yaw - (this.yawWas ?? this.yaw)) / Math.max(dt, .001); this.yawWas = this.yaw; this.roll = lerp(this.roll, clamp(turn * .32 - w.side * .3, -1, 1), Math.min(1, dt * 5)); this.tx = lerp(this.tx, -.12 - sp * .018, Math.min(1, dt * 5)); const roof = G.map.y(this.p.x, this.p.z) + 60; if (this.p.y > roof) v.y = Math.min(v.y, -1);
    }
    const L = v.length() * dt; if (L > 1e-5) { const d = V().copy(v).normalize(), h = G.phys.cast(this.p, d, L + .13, MASK); if (h) { this.p.addScaledVector(d, Math.max(0, h.t - .1)); if (h.meta.kind === 'glass' && this.alive) { h.meta.break(this.p, d); this.hurt(3); v.multiplyScalar(.8); return; } if (this.armed && (v.length() > 2.2 || !this.alive)) return this.sys.burst(this); if (!this.alive) { this.landed = true; return; } v.addScaledVector(h.n, -v.dot(h.n) * 1.5).multiplyScalar(.5); } else this.p.addScaledVector(v, dt); }
    const g = G.map.y(this.p.x, this.p.z) + .08; if (this.p.y < g) { this.p.y = g; if (this.armed && (v.length() > 2.2 || !this.alive)) return this.sys.burst(this); v.y = Math.abs(v.y) * .3; if (!this.alive) this.landed = true; }
  }
}

export class Drones {
  constructor(game) { this.game = game; this.all = new Map(); this.mine = this.racer = null; this.charge = 1; this.wait = this.raceWait = 0; this.on = false; this.zoom = 1; this.marks = new Map(); this.el = document.getElementById('fpv'); this.tag = new THREE.SpriteMaterial({ map: sign(), depthTest: false, depthWrite: false, transparent: true, sizeAttenuation: false, fog: false, toneMapped: false }); }
  me() { return this.game.net ? this.game.net.n : 0; }
  clear() { this.exit(); for (const d of this.all.values()) d.dispose(); this.all.clear(); this.mine = this.racer = null; this.charge = 1; this.wait = this.raceWait = 0; for (const s of this.marks.values()) s.s.removeFromParent(); this.marks.clear(); }
  can() { const G = this.game, p = G.player; return p?.alive && p.state === 'up' && !p.surrender && !p.cuffed && !p.acts.length && !p.aid; }
  // The J key: send it up, take over the camera again, or go back to your own eyes
  toggle() {
    const G = this.game, p = G.player; if (this.on) return this.exit(); if (!p?.alive || G.mode === 'homicide') return p?.say('No drone here'); if (!this.can()) return p.say('Not like this');
    if (this.mine?.alive) return this.enter(); if (this.wait > 0) return p.say(`Next drone in ${Math.ceil(this.wait)} seconds`); if (this.charge < .15) return p.say('The drone is still charging');
    const o = p.eye, f = p.flat, h = G.phys.cast(o, f, 1.1, MASK), up = G.phys.cast(o, V(0, 1, 0), .8, STATIC); if (h && h.t < .7 && !h.meta.char) return p.say('No room to launch it'); const at = V().copy(o).addScaledVector(f, .75); at.y += up ? -.1 : .25;
    this.mine?.dispose(); const d = this.mine = new Drone(this, this.me(), p.team, at, p.yaw); this.all.set(d.n, d); G.audio.at('ui', o, .6); this.enter(); this.send(true);
  }
  // The U key: arm one and throw it into the air
  race() {
    const G = this.game, p = G.player; if (this.on) return this.on === 'race' ? this.ditch() : G.hud.toast('Come back to your own eyes first', 1.4); if (!p?.alive || G.mode === 'homicide') return p?.say('No drone here'); if (!this.can()) return p.say('Not like this'); if (this.raceWait > 0) return p.say(`Next FPV drone in ${Math.ceil(this.raceWait)} seconds`); if (this.racer) return;
    const o = p.eye, f = p.flat, h = G.phys.cast(o, f, 1.2, MASK), up = G.phys.cast(o, V(0, 1, 0), .9, STATIC); if (h && h.t < .9 && !h.meta.char || up) return p.say('No room to launch it'); const at = V().copy(o).addScaledVector(f, .8); at.y += .3;
    const d = this.racer = new Racer(this, this.me() + 100, p.team, at, p.yaw); d.life = 1; this.all.set(d.n, d); G.audio.at('ui', o, .6); this.enter('race'); this.send(true);
  }
  ditch() { const d = this.racer; if (d?.alive) { d.t = Math.max(d.t, 1); d.down(null); } }
  burst(d) { if (d.gone) return; const G = this.game, at = V().copy(d.p), mine = d === this.racer; if (mine) { const o = G.player; G.net?.ev('boom', +at.x.toFixed(2), +at.y.toFixed(2), +at.z.toFixed(2), o?.idx ?? -1, RACE.big); G.net?.ev('drone', 2, 0, 0, 0, 0, 0, 0, 0, 0, 1); this.gone(at); } this.all.delete(d.n); d.dispose(); if (mine) G.boomAt(at, G.player, RACE.big); }
  gone(at) { this.racer = null; this.raceWait = RACE.wait; if (this.on === 'race') { this.cut = .5; this.cutAt = at; this.exit(); } }
  enter(kind = 'scout') { const G = this.game, p = G.player; G.closePanels(); G.release(); G.keys = {}; this.on = kind; this.ret = false; this.zoom = 1; this.pose = [p.yaw, p.pitch]; p.pitch = -.35; p.hideHead(false); this.el.lastElementChild.textContent = G.touch.on ? '' : kind === 'race' ? 'The mouse steers, W and S speed, A D Space C slide, Shift flat out. LMB sets it off, U lets it fall' : 'LMB drop a grenade, RMB mark people, M mortar, wheel zoom, E call it back, J your own eyes'; this.el.className = kind; G.fpv = true; this.el.hidden = false; document.getElementById('hands').style.visibility = 'hidden'; }
  exit() { if (!this.on) return; const G = this.game, p = G.player; this.on = false; G.fpv = false; G.keys = {}; this.el.hidden = true; document.getElementById('hands').style.visibility = ''; G.post.u.noise.value = 0; if (p?.alive) { p.hideHead(true); p.pitch = this.pose[1]; } G.fovV = undefined; }
  lost(d, by) { const G = this.game; if (d === this.racer) { G.player?.say(d.dry ? 'The battery is flat' : 'Picture lost', 2); if (this.on === 'race') this.exit(); this.send(true); } if (d === this.mine) { this.wait = REPLACE; this.charge = 1; this.exit(); this.send(true); G.player?.say(d.dry ? 'The battery is flat' : 'Drone lost', 3); } if (by) G.hud.feed([[by.name, by.isPlayer ? 'me' : 't' + by.team], [d.race ? ' shot down an FPV drone' : ' shot down a drone']]); }
  key(code) { if (this.on === 'race') { if (code === 'KeyE') this.ditch(); else if (code === 'KeyF') this.fire(); return true; } if (code === 'KeyE') { this.ret = !this.ret; this.game.audio.at('ui', this.game.cam.position, .3); } else if (code === 'KeyF') this.drop(); else return false; return true; }
  fire() { const d = this.racer; if (d?.alive && d.armed) this.burst(d); }
  button(b) { if (this.on === 'race') { if (b === 0) this.fire(); return; } if (b === 0) this.drop(); else if (b === 2) this.spot(); }
  turn(dir) { this.zoom = clamp(this.zoom * (dir > 0 ? .8 : 1.25), 1, 5); }
  drop() { const G = this.game, d = this.mine; if (G.nadesLeft <= 0) return G.hud.toast('No grenades left to drop'); G.nadesLeft--; const it = new Item(G, 'nade', 'frag', V(d.p.x, d.p.y - .2, d.p.z)); it.owner = G.player; it.fuse = 4; it.live = 0; it.body.setLinvel(V().copy(d.v), true); G.audio.at('pin', d.p, .5); G.hud.toast(G.nadesLeft ? 'Grenade away, one left' : 'Grenade away'); }
  // Point the camera at people and mark them for your side
  spot() { const G = this.game, d = this.mine, f = V(0, 0, -1).applyQuaternion(G.cam.quaternion); let n = 0; for (const c of G.chars) { if (!c.alive || c === G.player || !G.foes(G.player, c) && G.mode !== 'yard') continue; const to = V().subVectors(c.pos(), d.p), l = to.length(); if (l > 110 || to.divideScalar(l).dot(f) < Math.cos(.13 / this.zoom + .6 / l) || G.phys.cast(d.p, to, l - .4, STATIC)) continue; this.mark(c); G.net?.ev('mark', c.idx, c.cid); n++; } G.audio.at('ui', G.cam.position, n ? .8 : .25); if (!n) G.hud.toast('Nobody in the middle of the picture', 1); }
  mark(c) { const G = this.game; let m = this.marks.get(c); if (!m) { const s = new THREE.Sprite(this.tag); s.scale.setScalar(.022); s.renderOrder = 9; G.scene.add(s); this.marks.set(c, m = { s }); } m.t = 9; for (const b of G.bots) if (b.c.team !== c.team && b.c.alive && !b.target && G.foes(b.c, c) && b.c.pos().distanceTo(c.pos()) < 60) { b.last = c.pos().clone(); b.lost = 1.5; } }

  // Bullets: called with every stretch of every round's flight
  shot(b, len) { if (b.ghost || !this.all.size) return; for (const d of this.all.values()) { if (!d.alive || b.owner && b.born < .02 && (d === this.mine || d === this.racer) && this.on) continue; const x = d.p.x - b.p.x, y = d.p.y - b.p.y, z = d.p.z - b.p.z, t = clamp(x * b.d.x + y * b.d.y + z * b.d.z, 0, len); if (Math.hypot(b.d.x * t - x, b.d.y * t - y, b.d.z * t - z) > .16) continue; const k = b.dmg || 20; if (d.n % 100 === this.me()) d.hurt(k, b.owner); else { this.game.net?.ev('dhit', d.n, Math.round(k), b.owner?.idx ?? -1); chips(this.game, d.p); } } }
  send(now) { const N = this.game.net, d = this.racer || this.mine; if (!N || !d || !now && (this.sT = (this.sT || 0) - 1 / 60) > 0) return; this.sT = .1; const r = v => +v.toFixed(2); N.ev('drone', d.alive ? 1 : 0, r(d.p.x), r(d.p.y), r(d.p.z), r(d.yaw), r(d.v.x), r(d.v.y), r(d.v.z), d.team, d.race ? 1 : 0, r(d.pitch)); }
  // What another player's drone is doing
  told(n, a) { const num = i => Number.isFinite(a[i]) ? a[i] : 0, G = this.game, R = num(9) === 1; if (R) n += 100; let d = this.all.get(n); const at = V(clamp(num(1), -420, 420), clamp(num(2), -20, 90), clamp(num(3), -420, 420)); if (a[0] === 2) { d?.dispose(); this.all.delete(n); return; } if (!d || d.gone || !d.alive && a[0]) { d?.dispose(); d = new (R ? Racer : Drone)(this, n, num(8) ? 1 : 0, at, num(4)); this.all.set(n, d); } d.to = at; d.v.set(num(5), num(6), num(7)).clampLength(0, 36); d.yawTo = num(4); if (R) d.pitch = clamp(num(10), -1.6, 1.6); if (!a[0] && d.alive) d.down(null); }

  update(dt) {
    const G = this.game, d = this.mine, p = G.player, k = G.keys;
    const R = this.racer; if (this.raceWait > 0) this.raceWait -= dt; if (this.cut > 0) this.cut -= dt;
    if (R && R.alive) {
      if (!p?.alive || p.surrender || p.cuffed || p.state !== 'up' || !p.conscious) this.ditch(); else {
        R.yaw += G.look[0] * 1.15; R.pitch = clamp(R.pitch + G.look[1] * 1.15, -1.5, 1.2); G.look[0] = G.look[1] = 0; const far = R.p.distanceTo(p.eye); if ((this.sigT = (this.sigT || 0) - dt) < 0) { this.sigT = .15; const to = V().subVectors(p.eye, R.p), l = to.length(); this.shade = G.phys.cast(R.p, to.divideScalar(l || 1), l - .5, STATIC) ? clamp(.25 + far / 400, 0, .6) : 0; }
        this.sig = lerp(this.sig ?? 1, clamp((RANGE + 40 - far) / 60, 0, 1) * (1 - this.shade), Math.min(1, dt * 4)); R.life -= dt / RACE.life; if (R.life <= 0) { R.dry = true; R.down(null); } else if (far > RANGE + 40) R.down(null); else R.step(dt, { go: k.sprint && k.f ? 29 : k.f ? 20 : k.b ? 2 : 10, side: (k.r || 0) - (k.l || 0), up: (k.up || 0) - (k.dn || 0) }); if (R.glitch) R.glitch = Math.max(0, R.glitch - dt * 1.6);
      }
    } else if (R && !R.gone) { R.step(dt); if (this.racer === R && (R.landed || R.t > 9 && R.p.y < -10)) { this.all.delete(R.n); R.dispose(); G.net?.ev('drone', 2, 0, 0, 0, 0, 0, 0, 0, 0, 1); this.gone(); } }
    if (this.wait > 0) this.wait -= dt; if (!d?.alive) this.charge = Math.min(1, this.charge + dt / 60);
    if (d && !d.gone && d.alive) {
      if (!p?.alive || p.surrender || p.cuffed) { d.dry = false; d.down(null); }
      else {
        const w = V(), far = d.p.distanceTo(p.eye); this.sig = clamp((RANGE - far) / 45, 0, 1); if (this.on === 'scout') { d.yaw += G.look[0] / this.zoom; d.pitch = clamp(d.pitch + G.look[1] / this.zoom, -1.5, .5); G.look[0] = G.look[1] = 0; const s = k.sprint ? 14 : 7.5; w.set(((k.r || 0) - (k.l || 0)) * s, ((k.up || 0) - (k.dn || 0)) * 4, ((k.b || 0) - (k.f || 0)) * s); if (w.lengthSq() > .1) this.ret = false; if (p.state !== 'up' || !p.conscious) this.exit(); }
        if (this.ret) { const x = p.eye.x - d.p.x, z = p.eye.z - d.p.z, l = Math.hypot(x, z), hi = p.eye.y + (l > 4 ? Math.min(14, 3 + l * .4) : .5), up = clamp((hi - d.p.y) * 1.4, -4, 4), go = l > 4 && hi - d.p.y > 3 ? 1 : Math.min(9, l * 1.4), s = Math.sin(d.yaw), c = Math.cos(d.yaw), wx = x / (l || 1) * go, wz = z / (l || 1) * go; w.set(wx * c - wz * s, up, wx * s + wz * c); if (l < 1.1 && Math.abs(hi - d.p.y) < .8) { this.exit(); if (G.net) G.net.ev('drone', 2); d.dispose(); this.all.delete(d.n); this.mine = null; p.say('Drone packed away'); return; } }
        this.charge -= dt / LIFE; if (far > RANGE) d.down(null); else if (this.charge <= 0) { d.dry = true; d.down(null); } else d.step(dt, w); if (d.glitch) d.glitch = Math.max(0, d.glitch - dt * 1.6);
      }
    } else if (d && !d.gone) d.step(dt); this.send();
    for (const e of this.all.values()) { if (e !== d && e !== this.racer) { if (e.alive) { e.t += dt; e.to.addScaledVector(e.v, dt); e.p.lerp(e.to, Math.min(1, dt * 9)); e.yaw = lerp(e.yaw, e.yawTo ?? e.yaw, Math.min(1, dt * 9)); } else { e.step(dt); if (e.gone) continue; } } e.look(); G.audio.hum(e, e.alive ? ((e === d || e === this.racer) && this.on ? .3 : 1) : 0, (e.race ? 1.35 : 1) + e.v.length() * .018 + Math.max(0, e.v.y) * .03); if (!e.alive && e.t > 25) { e.dispose(); this.all.delete(e.n); if (e === d) this.mine = null; } }
    for (const [c, m] of this.marks) { m.t -= dt; if (m.t <= 0 || !c.alive || !G.chars.includes(c)) { m.s.removeFromParent(); this.marks.delete(c); } else m.s.position.copy(c.eye).add({ x: 0, y: .42, z: 0 }); }
    if (this.on === 'race' && this.racer) this.dash(this.racer, p); else if (this.on && d) this.panel(d, p);
  }
  dash(d, p) { const s = [`${(3.3 + d.life * .9).toFixed(1)} V`, `${(d.v.length() * 3.6).toFixed(0)} km/h`, `${Math.max(0, d.p.y - this.game.map.y(d.p.x, d.p.z)).toFixed(0)} m up`, `${d.p.distanceTo(p.eye).toFixed(0)} m out`, d.armed ? 'ARMED' : 'arming', d.life < .2 ? 'LAND NOW' : ''].filter(Boolean).join('   '); if (s !== this.was) this.el.firstElementChild.textContent = this.was = s; }
  panel(d, p) { const T = [`${Math.max(0, Math.round(this.charge * 100))}% battery`, `${Math.max(0, d.p.y - this.game.map.y(d.p.x, d.p.z)).toFixed(0)} m up`, `${d.p.distanceTo(p.eye).toFixed(0)} m away`, this.zoom > 1.05 ? `${this.zoom.toFixed(1)}x` : '', this.ret ? 'Coming back' : '', this.sig < .5 ? 'Weak signal' : '']; const s = T.filter(Boolean).join('   '); if (s !== this.was) this.el.firstElementChild.textContent = this.was = s; }
  camera(dt) { const G = this.game, c = G.cam, R = this.on === 'race' && this.racer, d = R || this.mine, g = d.glitch || 0; if (R) { c.position.copy(d.p).add(V(0, .035, -.09).applyQuaternion(_dq.setFromEuler(_de.set(d.pitch, d.yaw, 0)))); c.rotation.set(d.pitch + rand(-1, 1) * (g * .05 + d.v.length() * .00012), d.yaw, d.roll + rand(-1, 1) * g * .05, 'YXZ'); } else { c.position.set(d.p.x, d.p.y - .06, d.p.z); c.rotation.set(d.pitch + rand(-1, 1) * g * .05, d.yaw, d.tz * .22 + rand(-1, 1) * g * .05, 'YXZ'); } const fov = R ? 96 : 2 * Math.atan(Math.tan(38 * Math.PI / 180) / this.zoom) * 180 / Math.PI; if (Math.abs(c.fov - fov) > .02) { c.fov = fov; c.updateProjectionMatrix(); } c.updateMatrixWorld(); d.g.visible = false; const u = G.post.u; u.noise.value = clamp((R ? .17 : .1) + (1 - this.sig) * .9 + g * .6, 0, 1); u.time.value = G.time; u.blur.value = 0; u.sat.value = 1; G.post.zone(c.position, 1); G.muzzleDot = null; }
}
const _dq = Q(), _de = new THREE.Euler(0, 0, 0, 'YXZ');
function sign() { const c = document.createElement('canvas'); c.width = c.height = 32; const x = c.getContext('2d'); x.translate(16, 16); x.rotate(Math.PI / 4); x.fillStyle = '#e8402a'; x.strokeStyle = '#fff'; x.lineWidth = 2.5; x.fillRect(-8, -8, 16, 16); x.strokeRect(-8, -8, 16, 16); return new THREE.CanvasTexture(c); }
