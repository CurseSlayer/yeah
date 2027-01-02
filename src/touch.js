// Playing with fingers. A stick under the left thumb, the rest of the screen turns your head, and every button either works a hand or
// presses the key it stands for, so the rules live in one place. The two hand buttons also turn the view while they are held down.
import { V, STATIC, clamp } from './physics.js';

const $ = id => document.getElementById(id), R = 54, FAR = 1.45; // the stick's throw, and how far past it means running
export const COARSE = matchMedia('(pointer:coarse)').matches && !matchMedia('(any-pointer:fine)').matches;
const own = (p, s) => p.slots[s] || p.gun?.def.slot === s;
// name: [class, words, what it does, when it is there]. A string presses that key; the hold ones keep it down
const foot = g => !g.fpv && g.player?.alive && !g.player.ride, war = g => foot(g) && g.mode !== 'homicide', ride = g => g.player?.alive && !!g.player.ride && !g.fpv, scout = g => g.fpv && g.drones.on === 'scout', race = g => g.fpv && g.drones.on === 'race';
const PADS = {
  jump: ['p3', 'Jump', 'Space', foot], crouch: ['p4', g => g.crouch ? 'Stand' : 'Crouch', 'KeyC', foot], reload: ['p5', 'Reload', g => { const p = g.player; if (p.auto) return; p.autoReload(); }, g => foot(g) && g.player.gun?.def.slot < 3],
  kick: ['p6', g => g.player.gun?.def.stab ? 'Stab' : 'Kick', 'KeyV', g => foot(g) && !breath(g)], breath: ['p6 hold', 'Breath', 'ShiftLeft', g => foot(g) && breath(g)], swap: ['p7', 'Switch', g => next(g), g => foot(g) && [1, 2, 3].some(s => own(g.player, s))], nade: ['p8', g => `Grenade ${g.nadesLeft}`, 'Digit4', g => foot(g) && g.nadesLeft > 0],
  zin: ['p9', 'Zoom in', g => wheel(g, -1), g => zooms(g) || scout(g)], zout: ['p10', 'Zoom out', g => wheel(g, 1), g => zooms(g) || scout(g)],
  out: ['p3', 'Get out', 'KeyE', ride], seat: ['p5', 'Seat', 'KeyC', ride], chase: ['p4', 'View', 'KeyV', ride], lights: ['p6', 'Lights', 'KeyL', g => ride(g) && g.player.ride.i === 0], brake: ['p2 hold', 'Brake', 'Space', g => ride(g) && g.player.ride.i === 0],
  drop: ['p1', 'Drop', g => g.drones.button(0), scout], mark: ['p2', 'Mark', g => g.drones.button(2), scout], up: ['p3 hold', 'Up', 'Space', g => g.fpv], down: ['p4 hold', 'Down', 'KeyC', g => g.fpv], home: ['p5', 'Call back', 'KeyE', scout], eyes: ['p6', 'My eyes', 'KeyJ', scout], shell: ['p7', 'Mortar', 'KeyM', scout],
  blow: ['p1', 'Set off', g => g.drones.button(0), race], fast: ['p2 hold', 'Flat out', g => g.keys.sprint = 1, race], fall: ['p5', 'Let fall', 'KeyU', race],
};
const MORE = [
  ['Treat yourself', 'KeyH', foot], ['Go limp', 'KeyG', foot], ['Swap hands', 'KeyX', foot], ['Drop', 'KeyN', foot], ['Smoke', 'Digit5', g => foot(g) && g.gadgets.smokes > 0], ['Petrol bottle', 'Digit9', g => foot(g) && (g.fire.bottles > 0 || g.endless)], ['Trip mine', 'Digit0', g => foot(g) && (g.fire.mineLeft > 0 || g.endless)], ['Count rounds', 'Comma', g => foot(g) && g.player.gun?.def.slot < 3], ['Shout', 'KeyT', g => g.player?.alive],
  ['Lean left', g => { g.tilt = g.tilt === -1 ? 0 : -1; }, foot, g => g.tilt === -1], ['Lean right', g => { g.tilt = g.tilt === 1 ? 0 : 1; }, foot, g => g.tilt === 1], ['Work the action', 'KeyF', g => foot(g) && g.player.gun?.def.slot < 3], ['One reload step', g => { g.keyDown('KeyR'); g.keyUp('KeyR'); }, g => foot(g) && g.player.gun?.def.slot < 3],
  [g => g.player.gun?.fireAuto ? 'Single shots' : 'Automatic', 'KeyB', g => foot(g) && g.player.gun?.def.auto], ['Laser and torch', 'KeyL', g => foot(g) && (g.player.gun?.def.laser || g.player.gun?.def.torch)], [g => g.player.gun?.spentTube ? 'Load launcher' : 'Launcher', 'Digit8', g => foot(g) && !!g.player.gun?.def.tube], ['Goggles', 'KeyO', g => g.player?.alive, g => g.gadgets.nvOn], ['Cigarette', 'KeyI', foot, g => !!g.player?.cig],
  [g => 'Squad: ' + ({ follow: 'go there', hold: 'free' }[g.staff.now] || 'follow'), 'KeyZ', g => g.mode === 'front' && foot(g)], ['Drone', 'KeyJ', war], ['FPV drone', 'KeyU', war], ['Mortar', 'KeyM', war], ['X-ray last shot', 'Digit6', g => !!g.xray.last], [g => ['Slow motion', 'Bullet time', 'Normal speed'][g.cine.mode], 'KeyY', g => !g.net, g => g.cine.mode > 0], ['Shot camera', 'Digit7', g => !g.net, g => g.opt.cine > 0], ['Undo last', 'KeyZ', g => g.mode === 'yard'], ['New body', 'KeyK', g => g.mode === 'yard'],
];
const breath = g => g.player.adsV > .5 && g.optics.mag(g.player.gun) > 1.5;
const zooms = g => foot(g) && (g.player.adsV > .5 && g.player.gun?.def.lens?.zoom || !!g.player.gun?.beam);
const wheel = (g, d) => g.wheel(d * 100), next = g => { const p = g.player, c = p.gun?.def.slot ?? 0; for (let k = 1; k < 4; k++) { const s = (c + k - 1) % 3 + 1; if (s !== c && p.slots[s]) return g.keyDown('Digit' + s); } };

export class Touch {
  constructor(game) {
    this.game = game; this.on = false; this.live = new Map(); this.aimed = {}; this.easy = 1; this.t = 0; const el = this.el = $('touch'); this.sayings = {};
    const make = (id, cls, parent = el) => { const b = document.createElement('button'); b.type = 'button'; b.tabIndex = -1; b.className = cls; if (id) b.id = id; parent.append(b); return b; };
    this.stick = document.createElement('div'); this.stick.id = 'stick'; this.stick.append(this.knob = document.createElement('i')); el.append(this.stick);
    this.hands = { R: make('padR', 'pad p1'), L: make('padL', 'pad p2') }; this.pads = {}; for (const k in PADS) { const b = this.pads[k] = make('', 'pad ' + PADS[k][0].split(' ')[0]); b.dataset.pad = k; } for (const s of 'RL') this.hands[s].dataset.hand = s;
    this.bar = document.createElement('div'); this.bar.id = 'bar'; el.append(this.bar); for (const [k, t] of [['spawn', 'Spawn'], ['body', 'Body'], ['more', 'More'], ['menu', 'Menu']]) { const b = make('', 'top', this.bar); b.dataset.top = k; b.textContent = t; } this.tap = make('tap', ''); this.tap.dataset.tap = 1; this.tap.hidden = true;
    this.tray = document.createElement('div'); this.tray.id = 'tray'; this.tray.hidden = true; el.append(this.tray); MORE.forEach((m, i) => { const b = make('', '', this.tray); b.dataset.more = i; });
    el.addEventListener('pointerdown', e => this.down(e)); el.addEventListener('pointermove', e => this.move(e)); for (const n of ['pointerup', 'pointercancel', 'lostpointercapture']) el.addEventListener(n, e => this.up(e));
    for (const n of ['touchstart', 'touchmove', 'touchend']) el.addEventListener(n, e => { if (e.cancelable) e.preventDefault(); }, { passive: false }); // no scrolling, no magnifier, and no pretend mouse afterwards
    addEventListener('gesturestart', e => { if (game.phase === 'play') e.preventDefault(); }, { passive: false });
    addEventListener('pointerdown', e => { if (e.pointerType === 'touch') { this.set(true); const a = game.audio.ctx; if (a && a.state !== 'running') a.resume?.(); } // phones silence a page that was in the background
      else if (e.pointerType === 'mouse' && e.isTrusted) this.set(false); }, true);
    document.addEventListener('visibilitychange', () => { if (document.hidden) { this.reset(); if (this.on && !game.net && game.phase === 'play') game.menu(true); } });
    addEventListener('orientationchange', () => setTimeout(() => { this.reset(); game.resize(); }, 350)); // some report the old size at first
    for (const b of document.querySelectorAll('.shut')) b.addEventListener('click', () => game.closePanels()); if (COARSE) this.set(true);
  }
  set(on) { if (this.on === on) return; this.on = on; document.body.classList.toggle('touch', on); this.reset(); this.game.hud.c = {}; this.game.hud.retell(); if (on) this.game.noLock = true; }
  reset() { for (const [id, r] of [...this.live]) this.end(id, r); for (const s of 'RL') if (this.aimed[s]) this.free(s); this.rest(); }

  // ---- fingers ----
  down(e) {
    const G = this.game, p = G.player; e.preventDefault(); if (G.phase !== 'play' || G.panel) return; if (G.skip()) return; if (G.staff.tap(e.clientX, e.clientY)) return; const b = e.target.closest('button'), r = { x: e.clientX, y: e.clientY, x0: e.clientX, y0: e.clientY, t: performance.now() }; try { this.el.setPointerCapture(e.pointerId); } catch { /* already gone */ }
    if (!b) { if (!this.tray.hidden && !e.target.closest('#tray')) this.tray.hidden = true; const left = e.clientX < innerWidth * .42 && e.clientY > innerHeight * .24 && ![...this.live.values()].some(o => o.kind === 'stick'); r.kind = left ? 'stick' : 'look'; if (left) this.place(r.x0 = clamp(r.x, R + 14, innerWidth), r.y0 = clamp(r.y, 0, innerHeight - R - 14)); this.live.set(e.pointerId, r); if (left) this.steer(r); return; }
    r.b = b; b.classList.add('in'); const D = b.dataset; navigator.vibrate?.(8);
    if (D.hand) { r.kind = 'hand'; r.s = D.hand; if (!p) return; if (this.aimed[r.s]) { this.free(r.s); r.s = null; } else { p.press(r.s, true); r.ads = p.hands[r.s].ads; } }
    else if (D.pad) { const d = PADS[D.pad]; r.kind = 'pad'; if (d[0].includes('hold')) r.keep = D.pad; this.act(d[2]); }
    else if (D.top) { r.kind = 'pad'; if (D.top === 'menu') G.menu(true); else if (D.top === 'more') { this.tray.hidden = !this.tray.hidden; this.t = 0; } else { this.tray.hidden = true; G.keyDown(D.top === 'body' ? 'Tab' : 'KeyQ'); G.qT = -1e9; } }
    else if (D.more) { r.kind = 'more'; r.more = MORE[D.more]; }
    else if (D.tap) { r.kind = 'pad'; const c = this.chip; if (c?.hand) { r.kind = 'hand'; r.s = c.hand; r.least = 900; p?.press(r.s, true); } else if (c?.key) { G.keyDown(c.key); if (c.key === 'KeyR') G.keyUp(c.key); } }
    this.live.set(e.pointerId, r);
  }
  act(f) { if (typeof f === 'string') this.game.keyDown(f); else f(this.game); }
  move(e) {
    const r = this.live.get(e.pointerId), G = this.game; if (!r) return; const dx = e.clientX - r.x, dy = e.clientY - r.y; r.x = e.clientX; r.y = e.clientY; if (r.kind === 'stick') return this.steer(r);
    if (r.kind === 'look' || r.kind === 'hand' && r.b !== this.tap || r.kind === 'pad' && r.keep) G.turn(dx, dy, 3.1 * this.easy);
  }
  up(e) { const r = this.live.get(e.pointerId); if (r) this.end(e.pointerId, r, e.type === 'pointerup'); }
  end(id, r, meant) {
    this.live.delete(id); const G = this.game, p = G.player; r.b?.classList.remove('in'); if (r.kind === 'stick') { this.rest(); const k = G.keys; k.f = k.b = k.l = k.r = 0; if (![...this.live.values()].some(o => o.keep)) k.sprint = 0; }
    if (r.keep) { const f = PADS[r.keep][2]; if (typeof f === 'string') G.keyUp(f); else G.keys.sprint = 0; }
    if (r.kind === 'more' && meant && Math.hypot(r.x - r.x0, r.y - r.y0) < 24) { this.act(r.more[1]); if (!r.more[3]) this.tray.hidden = true; this.t = 0; }
    if (r.kind === 'hand' && r.s && p) { const ms = performance.now() - r.t; if (r.ads && ms < 320 && p.hands[r.s].ads) { this.aimed[r.s] = true; return; } if (r.least > ms) { const h = p.hands[r.s], s = r.s; const i = setInterval(() => { if (h.item || performance.now() - r.t > r.least || G.player !== p) { clearInterval(i); if (![...this.live.values()].some(o => o.s === s)) p.press(s, false); } }, 40); return; } p.press(r.s, false); } // a tap on "Aim" keeps it up until the next tap
  }
  free(s) { this.aimed[s] = false; this.game.player?.press(s, false); }

  // ---- the stick ----
  place(x, y) { this.stick.style.left = x + 'px'; this.stick.style.top = y + 'px'; this.stick.classList.add('in'); }
  rest() { this.stick.removeAttribute('style'); this.stick.className = ''; this.knob.removeAttribute('style'); }
  steer(r) {
    const G = this.game, k = G.keys, x = r.x - r.x0, y = r.y - r.y0, l = Math.hypot(x, y) || 1, m = Math.min(1, l / R), v = m < .16 ? 0 : (m - .16) / .84, ux = x / l * v, uy = y / l * v, step = G.fpv && G.drones.on === 'race' ? a => (a > .45 ? 1 : 0) : a => a;
    this.knob.style.transform = `translate(${x / l * m * R}px,${y / l * m * R}px)`; k.f = step(Math.max(0, -uy)); k.b = step(Math.max(0, uy)); k.r = step(Math.max(0, ux)); k.l = step(Math.max(0, -ux)); const run = l > R * FAR && y < -Math.abs(x) * .6 || G.drones.on === 'scout' && l > R * FAR; if (![...this.live.values()].some(o => o.keep === 'breath' || o.keep === 'fast')) k.sprint = run ? 1 : 0; this.stick.classList.toggle('run', run);
  }

  // ---- words ----
  label(s) {
    const p = this.game.player; if (!p) return ''; if (p.ride) return s === 'R' ? 'Fire' : ''; const h = p.hands[s], it = h.item, g = p.gun, D = it?.def; if (D?.melee) return 'Swing'; if (D?.tool) return 'Carry'; if (it?.kind === 'gun') return 'Fire'; if (it) return it.kind === 'mag' ? 'Magazine' : 'Throw'; if (h.grab) return 'Let go';
    if (g?.def.tool && g.beam) return 'Freeze'; if (g && g.def.slot < 3 && g.hand !== s && (h.ads || p.freeSupport(g))) return h.ads ? 'Lower' : 'Aim'; return s === 'R' ? 'Right hand' : 'Left hand';
  }
  // The same sentence for somebody without a keyboard
  words(t) {
    if (!this.on || !t) return t; if (this.sayings[t]) return this.sayings[t]; const r = t.replace('Q opens the spawn menu, G goes limp, K gives you a new body', 'Spawn makes anything you like. Going limp and a new body are under More').replace(/Get close and press E to cuff/, 'Get close and tap to cuff them').replace('press E to cut', 'tap to cut').replace('T shouts for surrender', 'Shout, under More, calls for surrender').replace('3 draws your knife', 'Switch draws your knife').replace('2 draws your revolver', 'Switch draws your revolver').replace('Press K for a new body', '').replace('Z takes it back', 'Undo last takes it back').replace('Click something', 'Tap something')
      .replace(/hold (?:LMB|RMB), release to throw/, 'hold Throw, let go when it is wound up').replace(/, other button freezes it, wheel moves it/, ', Freeze fixes it in place, and the zoom buttons move it').replace(/wheel moves it, other button freezes it/, 'zoom moves it, Freeze fixes it'); return (this.sayings[t] = r);
  }
  // What the prompt line offers, as something to tap: "E  cuff Baton" presses E
  offer(t) {
    let m; if (!this.game.player?.alive) return this.game.mode === 'yard' && this.game.player ? { text: 'New body', key: 'KeyK' } : { text: '' }; if ((m = /^Hold (LMB|RMB) {2}(.*)$/.exec(t))) return { text: m[2], hand: m[1] === 'LMB' ? 'R' : 'L' };
    if ((m = /^([A-Z]) {2}(.*)$/.exec(t))) return { text: m[2].replace(', or hold R to do it all', '').replace(', Tab  look closer', ''), key: 'Key' + m[1] }; return { text: t };
  }
  prompt(t) { const c = this.chip = this.offer(t), x = c.text ? c.text[0].toUpperCase() + c.text.slice(1) : ''; if (this.said === x + !!(c.key || c.hand)) return; this.said = x + !!(c.key || c.hand); this.tap.textContent = x; this.tap.hidden = !x; this.tap.classList.toggle('plain', !c.key && !c.hand); }

  // ---- every frame ----
  frame(dt) {
    const G = this.game, p = G.player; if (!this.on || G.phase !== 'play') { if (!this.el.hidden) { this.el.hidden = true; this.reset(); } return; } const hide = !!G.panel; if (this.el.hidden !== hide) { this.el.hidden = hide; if (hide) this.reset(); }
    for (const s of 'RL') if (this.aimed[s] && !p?.hands[s].ads) this.free(s); if (!p?.alive || p.ride || G.fpv) G.tilt = 0; if ((this.t -= dt) > 0) return; this.t = .1; this.easy = G.opt.assist ? this.near(p) : 1;
    for (const s of 'RL') { const b = this.hands[s], t = p?.alive && !G.fpv && (s === 'R' || !p.ride) && (!p.ride || p.ride.v.T.seats[p.ride.i].k === 'gun') ? this.label(s) : ''; b.hidden = !t; if (b.textContent !== t) b.textContent = t; b.classList.toggle('lit', !!this.aimed[s]); }
    for (const k in PADS) { const b = this.pads[k], [, w, , when] = PADS[k], show = !!p && !!when(G); if (b.hidden === show) b.hidden = !show; if (show) { const t = typeof w === 'function' ? w(G) : w; if (b.textContent !== t) b.textContent = t; } }
    if (!this.tray.hidden) MORE.forEach(([w, , when, lit], i) => { const b = this.tray.children[i], show = !!p && !!when(G); b.hidden = !show; if (show) b.textContent = typeof w === 'function' ? w(G) : w; b.classList.toggle('lit', !!lit?.(G)); });
    const q = this.bar.children[0], w = G.war ? 'Map' : 'Spawn'; q.hidden = !G.war && G.mode !== 'yard' || !p; if (q.textContent !== w) q.textContent = w; this.bar.children[1].hidden = !p?.alive || !!G.fpv; if (!p || G.fpv) this.prompt('');
  }
  // Thumbs are clumsier than a mouse: the view turns a little slower while it passes over somebody hostile whom you can see
  near(p) {
    const G = this.game; if (!p?.alive || G.fpv || p.ride || !(p.gun?.def.slot < 3)) return 1; const f = G.cam.getWorldDirection(_f), z = 78 / G.cam.fov; for (const c of G.chars) { if (c === p || !c.alive || c.surrender || c.cuffed || !G.foes(p, c)) continue; const to = _t.subVectors(c.parts.chest.p, G.cam.position), d = to.length(); if (d > 90 || d < .5) continue; to.divideScalar(d); if (Math.acos(clamp(to.dot(f), -1, 1)) < (.045 + .35 / d) / z && !G.phys.cast(G.cam.position, to, d - .4, STATIC)) return .55; } return 1;
  }
  // A phone gives the whole screen only when asked straight after a tap, and some never do
  async fill() { if (!this.on || !this.game.opt.full) return; const d = document.documentElement; try { if (!document.fullscreenElement) await d.requestFullscreen?.({ navigationUI: 'hide' }); await screen.orientation?.lock?.('landscape'); } catch { /* not allowed here */ } try { this.wake ||= await navigator.wakeLock?.request('screen'); this.wake?.addEventListener('release', () => { this.wake = null; }); } catch { /* the screen may dim */ } }
}
const _f = V(), _t = V();
