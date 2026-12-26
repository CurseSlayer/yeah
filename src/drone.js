// A small quadcopter only players have. It flies from its own camera while your body stands where you left it.
import * as THREE from 'three';
import { V, Q, clamp, lerp, rand, STATIC, PROP, SMALL, CHARS } from './physics.js';
import { Kit } from './mesh.js';
import { Item } from './items.js';

const LIFE = 110, RANGE = 165, REPLACE = 40, MASK = STATIC | PROP | SMALL | CHARS;
let geo, blade; const mat = () => new THREE.MeshStandardMaterial({ vertexColors: true, roughness: .6 });
function model() {
  if (!geo) {
    const k = new Kit(), d = '#24262a', g = '#4a4f55'; k.box(.1, .042, .17, g, 0, 0, 0).box(.07, .026, .1, d, 0, .03, .01).box(.03, .008, .03, '#b5342a', 0, .046, .03); k.ball(.02, '#0d0f12', 0, -.028, -.085, 1, 10).cyl(.011, .012, '#33507a', 0, -.028, -.104); for (const s of [-1, 1]) { k.box(.008, .06, .1, d, s * .05, -.05, 0).box(.008, .008, .16, d, s * .05, -.08, 0); for (const f of [-1, 1]) { k.box(.13, .014, .018, g, s * .09, .008, f * .075, 0, -s * f * .7, 0).ycyl(.017, .032, d, s * .135, .02, f * .115); } } geo = k.geo();
    blade = new THREE.CircleGeometry(.074, 20); blade.rotateX(-Math.PI / 2);
  }
  const G = new THREE.Group(), m = new THREE.Mesh(geo, mat()); m.castShadow = true; G.add(m); const disc = new THREE.MeshBasicMaterial({ color: '#3a3d40', transparent: true, opacity: .28, side: THREE.DoubleSide, depthWrite: false }); G.discs = []; for (const s of [-1, 1]) for (const f of [-1, 1]) { const b = new THREE.Mesh(blade, disc); b.position.set(s * .135, .038, f * .115); G.add(b); G.discs.push(b); }
  G.led = new THREE.Mesh(new THREE.SphereGeometry(.006, 6, 4), new THREE.MeshBasicMaterial({ color: '#ff3b20' })); G.led.position.set(0, .012, .088); G.add(G.led); return G;
}

const chips = (G, p) => { for (let i = 0; i < 7; i++) G.fx.particle(p, V(rand(-2, 2), rand(0, 2.5), rand(-2, 2)), .02, .05, rand(.3, .7), i % 2 ? '#2b2d30' : '#8d949b', .9, 1, 6); };
export class Drone {
  constructor(sys, n, team, p, yaw) { this.sys = sys; this.game = sys.game; this.n = n; this.team = team; this.p = p; this.v = V(0, 1.5, 0); this.yaw = yaw; this.pitch = -.15; this.tx = 0; this.tz = 0; this.hp = 30; this.alive = true; this.t = 0; this.to = p.clone(); this.g = model(); this.g.position.copy(p); this.game.scene.add(this.g); }
  dispose() { this.game.scene.remove(this.g); this.g.traverse(o => o.material?.dispose()); this.game.audio.hum(this, 0); this.gone = true; }
  look() { const g = this.g; g.position.copy(this.p); g.rotation.set(this.tx, this.yaw, this.tz, 'YXZ'); const on = this.alive && !this.landed; for (const d of g.discs) { d.visible = on; } g.led.visible = on && this.t % 1 < .5; }
  // Somebody shot it, or it flew into something
  hurt(d, by) { if (!this.alive) return; this.hp -= d; chips(this.game, this.p); this.game.audio.at('ping', this.p, .6); if (this.hp <= 0) this.down(by); else { this.v.add(V(rand(-3, 3), rand(-1, 1), rand(-3, 3))); this.glitch = 1; } }
  down(by) { if (!this.alive) return; this.alive = false; this.t = 0; this.spin = V(rand(-7, 7), rand(-12, 12), rand(-7, 7)); this.game.audio.at('crack', this.p, .7); this.sys.lost(this, by); }
  // Flying, or falling once it is broken
  step(dt, want) {
    const G = this.game, M = G.map; this.t += dt; const v = this.v;
    if (!this.alive) { if (!this.landed) { v.y -= 9.8 * dt; this.tx += this.spin.x * dt; this.yaw += this.spin.y * dt; this.tz += this.spin.z * dt; } }
    else {
      const s = Math.sin(this.yaw), c = Math.cos(this.yaw), ax = want.x * c + want.z * s, az = -want.x * s + want.z * c, k = 1 - Math.exp(-dt * 1.9), ox = v.x, oz = v.z; v.x = lerp(v.x, ax + Math.sin(this.t * .9) * .15, k); v.z = lerp(v.z, az + Math.cos(this.t * .7) * .15, k); v.y = lerp(v.y, want.y + Math.sin(this.t * 1.7) * .07, 1 - Math.exp(-dt * 3));
      const fx = (v.x - ox) / dt * .045 + v.x * .02, fz = (v.z - oz) / dt * .045 + v.z * .02; this.tx = lerp(this.tx, clamp(fx * s + fz * c, -.6, .6), dt * 6); this.tz = lerp(this.tz, clamp(-(fx * c - fz * s), -.6, .6), dt * 6);
      const roof = M.y(this.p.x, this.p.z) + 42; if (this.p.y > roof) v.y = Math.min(v.y, -1);
    }
    const L = v.length() * dt; if (L > 1e-5) { const d = V().copy(v).normalize(), h = G.phys.cast(this.p, d, L + .16, MASK); if (h) {
      const sp = -v.dot(h.n); if (this.alive) { if (sp > 3.4) this.hurt((sp - 3) * 6, null); v.addScaledVector(h.n, sp * 1.35).multiplyScalar(.6); this.glitch = Math.max(this.glitch || 0, .5); if (sp > 1) G.audio.at('tick', this.p, .5); } else if (h.n.y > .5) { if (sp > 1.4) { v.addScaledVector(h.n, sp * 1.3).multiplyScalar(.5); this.spin.multiplyScalar(.5); G.audio.at('thunk', this.p, .4); } else { this.landed = true; v.set(0, 0, 0); } } else v.addScaledVector(h.n, sp * 1.4).multiplyScalar(.5);
    } else this.p.addScaledVector(v, dt); }
    const g = M.y(this.p.x, this.p.z) + .1; if (this.p.y < g) { this.p.y = g; if (this.alive) v.y = Math.max(0, v.y); else { this.landed = true; v.set(0, 0, 0); } }
  }
}

export class Drones {
  constructor(game) { this.game = game; this.all = new Map(); this.mine = null; this.charge = 1; this.wait = 0; this.on = false; this.zoom = 1; this.marks = new Map(); this.el = document.getElementById('fpv'); this.tag = new THREE.SpriteMaterial({ map: sign(), depthTest: false, depthWrite: false, transparent: true, sizeAttenuation: false, fog: false, toneMapped: false }); }
  me() { return this.game.net ? this.game.net.n : 0; }
  clear() { this.exit(); for (const d of this.all.values()) d.dispose(); this.all.clear(); this.mine = null; this.charge = 1; this.wait = 0; for (const s of this.marks.values()) s.s.removeFromParent(); this.marks.clear(); }
  can() { const G = this.game, p = G.player; return p?.alive && p.state === 'up' && !p.surrender && !p.cuffed && !p.acts.length && !p.aid; }
  // The J key: send it up, take over the camera again, or go back to your own eyes
  toggle() {
    const G = this.game, p = G.player; if (this.on) return this.exit(); if (!p?.alive || G.mode === 'homicide') return p?.say('No drone here'); if (!this.can()) return p.say('Not like this');
    if (this.mine?.alive) return this.enter(); if (this.wait > 0) return p.say(`Next drone in ${Math.ceil(this.wait)} seconds`); if (this.charge < .15) return p.say('The drone is still charging');
    const o = p.eye, f = p.flat, h = G.phys.cast(o, f, 1.1, MASK), up = G.phys.cast(o, V(0, 1, 0), .8, STATIC); if (h && h.t < .7 && !h.meta.char) return p.say('No room to launch it'); const at = V().copy(o).addScaledVector(f, .75); at.y += up ? -.1 : .25;
    this.mine?.dispose(); const d = this.mine = new Drone(this, this.me(), p.team, at, p.yaw); this.all.set(d.n, d); G.audio.at('ui', o, .6); this.enter(); this.send(true);
  }
  enter() { const G = this.game, p = G.player; G.closePanels(); G.release(); G.keys = {}; this.on = true; this.ret = false; this.zoom = 1; this.pose = [p.yaw, p.pitch]; p.pitch = -.35; p.hideHead(false); G.fpv = true; this.el.hidden = false; document.getElementById('hands').style.visibility = 'hidden'; }
  exit() { if (!this.on) return; const G = this.game, p = G.player; this.on = false; G.fpv = false; G.keys = {}; this.el.hidden = true; document.getElementById('hands').style.visibility = ''; G.post.u.noise.value = 0; if (p?.alive) { p.hideHead(true); p.pitch = this.pose[1]; } G.fovV = undefined; }
  lost(d, by) { const G = this.game; if (d === this.mine) { this.wait = REPLACE; this.charge = 1; this.exit(); this.send(true); G.player?.say(d.dry ? 'The battery is flat' : 'Drone lost', 3); } if (by) G.hud.feed([[by.name, by.isPlayer ? 'me' : 't' + by.team], [' shot down a drone']]); }
  key(code) { if (code === 'KeyE') { this.ret = !this.ret; this.game.audio.at('ui', this.game.cam.position, .3); } else if (code === 'KeyF') this.drop(); else return false; return true; }
  button(b) { if (b === 0) this.drop(); else if (b === 2) this.spot(); }
  turn(dir) { this.zoom = clamp(this.zoom * (dir > 0 ? .8 : 1.25), 1, 5); }
  drop() { const G = this.game, d = this.mine; if (G.nadesLeft <= 0) return G.hud.toast('No grenades left to drop'); G.nadesLeft--; const it = new Item(G, 'nade', 'frag', V(d.p.x, d.p.y - .2, d.p.z)); it.owner = G.player; it.fuse = 4; it.live = 0; it.body.setLinvel(V().copy(d.v), true); G.audio.at('pin', d.p, .5); G.hud.toast(G.nadesLeft ? 'Grenade away, one left' : 'Grenade away'); }
  // Point the camera at people and mark them for your side
  spot() { const G = this.game, d = this.mine, f = V(0, 0, -1).applyQuaternion(G.cam.quaternion); let n = 0; for (const c of G.chars) { if (!c.alive || c === G.player || !G.foes(G.player, c) && G.mode !== 'yard') continue; const to = V().subVectors(c.pos(), d.p), l = to.length(); if (l > 110 || to.divideScalar(l).dot(f) < Math.cos(.13 / this.zoom + .6 / l) || G.phys.cast(d.p, to, l - .4, STATIC)) continue; this.mark(c); G.net?.ev('mark', c.idx, c.cid); n++; } G.audio.at('ui', G.cam.position, n ? .8 : .25); if (!n) G.hud.toast('Nobody in the middle of the picture', 1); }
  mark(c) { const G = this.game; let m = this.marks.get(c); if (!m) { const s = new THREE.Sprite(this.tag); s.scale.setScalar(.022); s.renderOrder = 9; G.scene.add(s); this.marks.set(c, m = { s }); } m.t = 9; for (const b of G.bots) if (b.c.team !== c.team && b.c.alive && !b.target && G.foes(b.c, c) && b.c.pos().distanceTo(c.pos()) < 60) { b.last = c.pos().clone(); b.lost = 1.5; } }

  // Bullets: called with every stretch of every round's flight
  shot(b, len) { if (b.ghost || !this.all.size) return; for (const d of this.all.values()) { if (!d.alive || b.owner && b.born < .02 && d === this.mine && this.on) continue; const x = d.p.x - b.p.x, y = d.p.y - b.p.y, z = d.p.z - b.p.z, t = clamp(x * b.d.x + y * b.d.y + z * b.d.z, 0, len); if (Math.hypot(b.d.x * t - x, b.d.y * t - y, b.d.z * t - z) > .16) continue; const k = b.dmg || 20; if (d.n === this.me()) d.hurt(k, b.owner); else { this.game.net?.ev('dhit', d.n, Math.round(k), b.owner?.idx ?? -1); chips(this.game, d.p); } } }
  send(now) { const N = this.game.net, d = this.mine; if (!N || !d || !now && (this.sT = (this.sT || 0) - 1 / 60) > 0) return; this.sT = .1; const r = v => +v.toFixed(2); N.ev('drone', d.alive ? 1 : 0, r(d.p.x), r(d.p.y), r(d.p.z), r(d.yaw), r(d.v.x), r(d.v.y), r(d.v.z), d.team); }
  // What another player's drone is doing
  told(n, a) { const num = i => Number.isFinite(a[i]) ? a[i] : 0, G = this.game; let d = this.all.get(n); const at = V(clamp(num(1), -250, 250), clamp(num(2), -20, 90), clamp(num(3), -250, 250)); if (a[0] === 2) { d?.dispose(); this.all.delete(n); return; } if (!d || d.gone || !d.alive && a[0]) { d?.dispose(); d = new Drone(this, n, num(8) ? 1 : 0, at, num(4)); this.all.set(n, d); } d.to = at; d.v.set(num(5), num(6), num(7)).clampLength(0, 30); d.yawTo = num(4); if (!a[0] && d.alive) d.down(null); }

  update(dt) {
    const G = this.game, d = this.mine, p = G.player, k = G.keys;
    if (this.wait > 0) this.wait -= dt; if (!d?.alive) this.charge = Math.min(1, this.charge + dt / 60);
    if (d && !d.gone && d.alive) {
      if (!p?.alive || p.surrender || p.cuffed) { d.dry = false; d.down(null); }
      else {
        const w = V(), far = d.p.distanceTo(p.eye); this.sig = clamp((RANGE - far) / 45, 0, 1); if (this.on) { d.yaw += G.look[0] / this.zoom; d.pitch = clamp(d.pitch + G.look[1] / this.zoom, -1.5, .5); G.look[0] = G.look[1] = 0; const s = k.sprint ? 14 : 7.5; w.set(((k.r || 0) - (k.l || 0)) * s, ((k.up || 0) - (k.dn || 0)) * 4, ((k.b || 0) - (k.f || 0)) * s); if (w.lengthSq() > .1) this.ret = false; if (p.state !== 'up' || !p.conscious) this.exit(); }
        if (this.ret) { const x = p.eye.x - d.p.x, z = p.eye.z - d.p.z, l = Math.hypot(x, z), hi = p.eye.y + (l > 4 ? Math.min(14, 3 + l * .4) : .5), up = clamp((hi - d.p.y) * 1.4, -4, 4), go = l > 4 && hi - d.p.y > 3 ? 1 : Math.min(9, l * 1.4), s = Math.sin(d.yaw), c = Math.cos(d.yaw), wx = x / (l || 1) * go, wz = z / (l || 1) * go; w.set(wx * c - wz * s, up, wx * s + wz * c); if (l < 1.1 && Math.abs(hi - d.p.y) < .8) { this.exit(); if (G.net) G.net.ev('drone', 2); d.dispose(); this.all.delete(d.n); this.mine = null; p.say('Drone packed away'); return; } }
        this.charge -= dt / LIFE; if (far > RANGE) d.down(null); else if (this.charge <= 0) { d.dry = true; d.down(null); } else d.step(dt, w); if (d.glitch) d.glitch = Math.max(0, d.glitch - dt * 1.6);
      }
    } else if (d && !d.gone) d.step(dt); this.send();
    for (const e of this.all.values()) { if (e !== d) { if (e.alive) { e.t += dt; e.to.addScaledVector(e.v, dt); e.p.lerp(e.to, Math.min(1, dt * 9)); e.yaw = lerp(e.yaw, e.yawTo ?? e.yaw, Math.min(1, dt * 9)); } else e.step(dt); } e.look(); G.audio.hum(e, e.alive ? (e === d && this.on ? .3 : 1) : 0, 1 + e.v.length() * .018 + Math.max(0, e.v.y) * .03); if (!e.alive && e.t > 25) { e.dispose(); this.all.delete(e.n); if (e === d) this.mine = null; } }
    for (const [c, m] of this.marks) { m.t -= dt; if (m.t <= 0 || !c.alive || !G.chars.includes(c)) { m.s.removeFromParent(); this.marks.delete(c); } else m.s.position.copy(c.eye).add({ x: 0, y: .42, z: 0 }); }
    if (this.on && d) this.panel(d, p);
  }
  panel(d, p) { const T = [`${Math.max(0, Math.round(this.charge * 100))}% battery`, `${Math.max(0, d.p.y - this.game.map.y(d.p.x, d.p.z)).toFixed(0)} m up`, `${d.p.distanceTo(p.eye).toFixed(0)} m away`, this.zoom > 1.05 ? `${this.zoom.toFixed(1)}x` : '', this.ret ? 'Coming back' : '', this.sig < .5 ? 'Weak signal' : '']; const s = T.filter(Boolean).join('   '); if (s !== this.was) this.el.firstElementChild.textContent = this.was = s; }
  camera(dt) { const G = this.game, c = G.cam, d = this.mine, g = d.glitch || 0; c.position.set(d.p.x, d.p.y - .06, d.p.z); c.rotation.set(d.pitch + rand(-1, 1) * g * .05, d.yaw, d.tz * .22 + rand(-1, 1) * g * .05, 'YXZ'); const fov = 2 * Math.atan(Math.tan(38 * Math.PI / 180) / this.zoom) * 180 / Math.PI; if (Math.abs(c.fov - fov) > .02) { c.fov = fov; c.updateProjectionMatrix(); } c.updateMatrixWorld(); d.g.visible = false; const u = G.post.u; u.noise.value = clamp(.1 + (1 - this.sig) * .9 + g * .6, 0, 1); u.time.value = G.time; u.blur.value = 0; u.sat.value = 1; G.post.zone(c.position, 1); G.muzzleDot = null; }
}
function sign() { const c = document.createElement('canvas'); c.width = c.height = 32; const x = c.getContext('2d'); x.translate(16, 16); x.rotate(Math.PI / 4); x.fillStyle = '#e8402a'; x.strokeStyle = '#fff'; x.lineWidth = 2.5; x.fillRect(-8, -8, 16, 16); x.strokeRect(-8, -8, 16, 16); return new THREE.CanvasTexture(c); }
