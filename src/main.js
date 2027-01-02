import * as THREE from 'three';
import { Tools } from './tools.js';
import { mark } from './soak.js';
import { Phys, DT, V, Q, STATIC, PROP, HULL, SMALL, MAXC, clamp, lerp, rand, pick } from './physics.js';
import { GameMap, patchShaders, EXTRACT } from './map.js';
import { Field } from './field.js';
import './dress.js';
import { Front } from './front.js';
import { Staff } from './staff.js';
import { Crowd } from './distant.js';
import { Battle } from './battle.js';
import { Character, ZONE_NAME } from './character.js';
import { Item, Ballistics, GUNS, LONG, SIDE, HAND } from './items.js';
import { MED_KEYS, CAUSE } from './health.js';
import { Bench } from './bench.js';
import { randomFit } from './attach.js';
import { SpawnMenu } from './sandbox.js';
import { Fire } from './fire.js';
import { Medic } from './medic.js';
import { Bot, POINTS } from './bot.js';
import { FX } from './fx.js';
import { Audio } from './audio.js';
import { HUD } from './hud.js';
import { Post } from './post.js';
import { Eyes } from './senses.js';
import { Sky, HOURS } from './sky.js';
import { Motor } from './vehicles.js';
import { lod } from './lod.js';
import { Touch, COARSE } from './touch.js';
import { plain } from './surface.js';
import { Optics } from './optics.js';
import { Gadgets } from './gadgets.js';
import { Drones } from './drone.js';
import { XRay } from './xray.js';
import { Cinema } from './cinema.js';
import { Net, cleanName } from './net.js';
import { Air, ROUNDS, flight, blast, TORN } from './ballistics.js';
import { connect, newCode, cleanCode, warmUp } from './links.js';

export const TITLE = 'Routine Entry';
const $ = id => document.getElementById(id);
const NAMES = { 0: ['Volkov', 'Orlov', 'Belkin', 'Sokol', 'Zaitsev', 'Medved'], 0.5: ['Bely', 'Chernov', 'Dorin', 'Efimov', 'Frolov', 'Gusev', 'Ivlev', 'Karpov', 'Lapin', 'Morozov', 'Nikitin', 'Osipov', 'Petrov', 'Rogov', 'Savin', 'Titov', 'Ushakov', 'Vlasov', 'Yashin', 'Zimin'], 1.5: ['Arkan', 'Bugai', 'Chubar', 'Dyadya', 'Fomka', 'Grach', 'Hmel', 'Kabluk', 'Lapot', 'Mirny', 'Nemoy', 'Pugach', 'Rumyan', 'Sedoy', 'Tikhiy', 'Ukrop', 'Vatnik', 'Yozhik', 'Zubilo', 'Moryak'], 1: ['Gvozd', 'Kosoy', 'Ryzhiy', 'Baton', 'Lysiy', 'Shuba', 'Tolya'], 2: ['Accountant'], 3: ['Irina', 'Pavel', 'Galya', 'Misha', 'Zoya', 'Denis', 'Rita', 'Kostya', 'Lena', 'Borya'], 4: ['Dummy', 'Test dummy', 'Spare dummy', 'Old dummy'] };
const KEYS = { KeyW: 'f', KeyS: 'b', KeyA: 'l', KeyD: 'r', ShiftLeft: 'sprint', ShiftRight: 'sprint', AltLeft: 'lean', Space: 'up', KeyC: 'dn', ControlLeft: 'dn' };
// Who starts where: [response group, crew]
const BASE = [[[-16.2, 17.2], [-18, 16], [-19.5, 23], [-17, 19], [-15.8, 22]], [[-8, -8], [-6, -11], [0, -6.5], [6, -11], [11.5, -8]]];
const YARD = [[13.8, 11], [18, 8], [23, 11], [12.6, 22], [21, 24.5], [24.5, 18], [16.5, 25], [25, 23]];
const LOADOUT = [['rifle', 'burst', 'smg', 'shotgun', 'shorty', 'malina', 'xrifle', 'duo'], ['brick', 'rifle', 'twins', 'lmg', 'hunter', 'wasp', 'snail', 'linden']];
const RACK = ['liana', 'tur', 'pan', 'slon', 'flamer', 'kvartet', 'drema', 'taser', 'axe', 'malina', 'beam', 'flare'];
const FACE = { head: .035, chest: .11, pelvis: .08, uarm: .022, farm: .017, hand: .008, thigh: .06, shin: .04, foot: .015 }; // how much of each part faces a blast, square metres
const DEFAULTS = { play: 'solo', name: '', code: '', pistol: 'pistol', melee: 'knife', bots: true, mode: 'yard', side: 0, gun: 'rifle', cm: 188, build: 38, seed: 0, uni: 0, crowd: 0, vest: 2, helm: 0, att: {}, gore: 2, yield: 1, last: 1, jam: 1, eyes: true, hour: 'day', wind: 'any', calc: 1, xray: 2, cine: 0, sens: 1, vol: .7, lines: 720, fov: 78, dot: true, hold: true, detail: 'auto', assist: true, full: true, pads: 1 };

class Game {
  async init() {
    await Phys.init(); patchShaders();
    this.opt = { ...DEFAULTS }; try { Object.assign(this.opt, JSON.parse(localStorage.getItem('re-opt') || '{}')); } catch { /* storage may be blocked */ }
    this.time = 0; this.acc = 0; this.chars = []; this.bots = []; this.items = new Set(); this.shy = new Set(); this.nades = []; this.phase = 'menu'; this.modeT = 0; this.keys = {}; this.look = [0, 0]; this.crouch = false; this.cidN = 0; this.roundTime = 330; for (const [k, l] of [['gun', LONG], ['pistol', SIDE], ['melee', HAND]]) if (!l.includes(this.opt[k])) this.opt[k] = l[0]; if (!this.opt.seed) this.opt.seed = 1 + (Math.random() * 1e6 | 0); this.opt.att = { ...this.opt.att };
    this.tilt = 0; this.ease = COARSE ? .8 : 1; this.slow = { t: 0, n: 0, good: 0, need: 3, skip: true };
    const r = this.renderer = new THREE.WebGLRenderer({ canvas: $('view'), antialias: false, powerPreference: 'high-performance' }); r.shadowMap.enabled = true; r.shadowMap.type = THREE.PCFShadowMap; r.toneMapping = THREE.NoToneMapping;
    this.scene = new THREE.Scene(); this.scene.fog = new THREE.Fog('#a8926f', 26, 125); this.cam = new THREE.PerspectiveCamera(this.opt.fov, 1, .025, 260); this.cam.rotation.order = 'YXZ'; this.cam.layers.enable(0);
    this.eyes = new Eyes(this); this.post = new Post(r); this.phys = new Phys(); this.audio = new Audio(); this.audio.game = this; this.audio.vol = this.opt.vol; this.sky();
    this.air = new Air(); this.tick = 0; this.crowd = new Crowd(this); this.staff = new Staff(this); this.works = this.map = new GameMap(this); this.battle = new Battle(this); this.fx = new FX(this); this.hud = new HUD(this); this.xray = new XRay(this); this.cine = new Cinema(this); this.shots = new Ballistics(this); this.spawner = new SpawnMenu(this); this.medic = new Medic(this); this.optics = new Optics(this); this.drones = new Drones(this); this.motor = new Motor(this); this.gadgets = new Gadgets(this); this.tools = new Tools(this);
    this.touch = new Touch(this); this.input(); this.detail(); this.resize(); addEventListener('resize', () => this.resize());
    this.newRound('backdrop'); for (let i = 0; i < 30; i++) this.step();
    this.lastF = performance.now(); r.setAnimationLoop(t => this.loop(t)); setInterval(() => { if (document.hidden && this.net) this.loop(performance.now()); }, 50); $('load').remove(); this.menu(true);
  }
  // Who shoots at whom. In a homicide everybody looks the same, so it depends on what each one has seen
  foes(a, b) {
    if (a === b) return false; if (this.mode === 'homicide') return a.part === 'killer' || !!a.bot?.suspects.has(b);
    if (this.mode === 'yard') return a.mood === 'enemy' ? b.mood !== 'enemy' && b.team < 2 : a.mood === 'friend' ? b.mood === 'enemy' : !!a.bot?.suspects.has(b); return a.team !== b.team && b.team !== 2;
  }
  get timed() { return this.mode === 'raid' || this.mode === 'homicide' || this.war; }
  get limit() { return this.mode === 'homicide' ? 300 : this.mode === 'battle' ? 900 : this.mode === 'front' ? 1800 : this.roundTime; }
  get war() { return this.mode === 'battle' || this.mode === 'front'; }
  get maxPeople() { return this.mode === 'front' ? this.battle.size * 2 + (this.net ? 6 : this.light ? 5 : 14) : this.mode === 'battle' ? MAXC : 8; }
  // The battlefields are only built the first time somebody goes there
  setMap(mode) {
    const war = this.war, m = mode === 'battle' ? this.ground ||= new Field(this) : mode === 'front' ? this.wide ||= new Front(this) : this.works; for (const o of [this.works, this.ground, this.wide]) o?.activate(o === m); this.map = m;
    this.heavens.set(!!war, this.hourNow || 'day'); $('flags').hidden = !war;
  }
  get gore() { return this.opt.gore; }

  sky() {
    const s = this.scene; this.heavens = new Sky(this); this.fire = new Fire(this);
    this.lamps = [0, 1].map(() => { const l = new THREE.SpotLight('#fff3d6', 0, 24, .36, .55, 1.4); s.add(l, l.target); return l; }); // always there, so switching a torch on never rebuilds a shader
  }
  // Phones and weak computers draw the same things more simply: one look at the grain instead of three, smaller shadows, thinner grass
  get light() { const d = this.opt.detail; return d === 'light' || d !== 'full' && this.touch.on; }
  detail() {
    document.documentElement.style.setProperty('--pad', this.opt.pads || 1); const l = this.light; if (this.wasLight === l) return; this.wasLight = l; lod.k = l ? 2 : 1; plain(l); this.post.simple(l); this.optics.simple(l); const S = this.sun.shadow; S.mapSize.set(l ? 1024 : 2048, l ? 1024 : 2048); S.map?.dispose(); S.map = null; for (const g of [this.ground, this.wide]) if (g) g.sown = undefined;
    this.scene.traverse(o => { for (const m of [o.material].flat()) if (m?.isMeshStandardMaterial) m.needsUpdate = true; });
  }
  resize() { const w = innerWidth, h = innerHeight; this.renderer.setPixelRatio(Math.min(devicePixelRatio, 1.5)); this.renderer.setSize(w, h, false); this.cam.aspect = w / h; this.cam.fov = this.opt.fov; this.cam.updateProjectionMatrix(); this.post.resize(w, h, this.opt.lines, this.ease, this.touch?.on ? this.renderer.getPixelRatio() : 1); }

  // ---- input ----
  input() {
    const cv = $('view');
    addEventListener('keydown', e => { if (this.phase === 'menu') return; if (['Space', 'Tab', 'AltLeft'].includes(e.code) || e.altKey) e.preventDefault(); if (!e.repeat) this.keyDown(e.code); });
    addEventListener('keyup', e => { if (e.code === 'AltLeft') e.preventDefault(); if (e.code === 'KeyQ' && this.spawner.on && e.timeStamp - this.qT > 320) this.spawner.open(false); this.keyUp(e.code); });
    addEventListener('blur', () => { this.keys = {}; this.release(); });
    document.addEventListener('mousemove', e => { if (this.phase === 'menu' || this.panel || this.cine.on || !document.pointerLockElement && !this.noLock) return; this.turn(e.movementX, e.movementY); });
    cv.addEventListener('mousedown', e => { if (this.phase === 'menu') return; e.preventDefault(); if (this.panel) return this.closePanels(); if (!document.pointerLockElement) { this.lock(); if (!this.noLock) return; } if (this.skip()) return; if (this.fpv) return this.drones.button(e.button); if (e.button === 0) this.player?.press('R', true); if (e.button === 2) this.player?.press('L', true); });
    addEventListener('mouseup', e => { if (e.button === 0) this.player?.press('R', false); if (e.button === 2) this.player?.press('L', false); });
    addEventListener('contextmenu', e => e.preventDefault());
    addEventListener('wheel', e => this.wheel(e.deltaY), { passive: true });
    document.addEventListener('pointerlockchange', () => { if (document.pointerLockElement && (this.phase !== 'play' || this.panel)) return this.unlock(); if (!document.pointerLockElement && this.letting) { this.letting = false; if (this.phase === 'play' && !this.panel) this.lock(); return; } if (!document.pointerLockElement && this.phase === 'play' && !this.noLock && !this.panel) this.menu(true); });
  }
  // Keys come from a keyboard or from the buttons in touch.js
  keyDown(code) {
    if (this.phase === 'menu') return; if (this.skip()) return;
      const k = KEYS[code]; if (k) this.keys[k] = 1;
      const p = this.player; if (code === 'Escape' && this.panel) return this.closePanels(); if (code === 'Escape' || code === 'KeyP') return this.menu(true); if (code === 'KeyQ') { const on = !this.spawner.on; this.closePanels(); if (this.mode === 'yard') { this.spawner.open(on); this.qT = performance.now(); } else if (this.war) this.staff.open(!this.staff.on); return; } if (this.staff.key(code)) return; if (code === 'Digit6') return this.xray.again(); if (code === 'KeyY') return this.cine.cycle(); if (code === 'Digit7') return this.cine.shots(); if (code === 'KeyZ' && this.mode === 'yard') return this.spawner.undo(); if (code === 'KeyK' && this.mode === 'yard') return this.net && !this.net.host ? this.net.ev('respawn') : this.respawn(); if (!p || !p.alive) return; if (code === 'KeyK' && p.body.arrest && p.body.outT > 3) { p.body.organs.brain = 0; return p.die(p.body.why || 'heart'); }
      if (p.ride && ['KeyC', 'KeyV', 'KeyX', 'Space', 'KeyF', 'KeyR', 'KeyN', 'KeyG', 'KeyL', 'Digit1', 'Digit2', 'Digit3', 'Digit4', 'Digit5'].includes(code)) { if (code === 'KeyL' && p.ride.i === 0) { const v = p.ride.v; v.lights = !v.lights; this.audio.at('dry', p.eye, .5); } if (code === 'KeyV') this.chase = !this.chase; if (code === 'KeyC' || code === 'KeyX') this.motor.swap(p); return; }
      if (code === 'KeyO') return this.gadgets.goggles(); if (code === 'KeyZ' && this.war) return this.staff.order(); if (code === 'KeyM') return this.gadgets.mortar(); if (code === 'KeyU' && !p.ride) return this.drones.race();
      if (code === 'KeyJ') return this.drones.toggle(); if (this.fpv && (this.drones.key(code) || !['KeyT', 'Tab'].includes(code))) return;
      switch (code) {
        case 'Tab': { const on = !this.medic.on; this.closePanels(); this.medic.open(on); break; } case 'KeyE': this.help(); break; case 'KeyC': this.crouch = !this.crouch; break; case 'Space': if (this.crouch) this.crouch = false; else p.jump(); break; case 'KeyV': p.kick(); break; case 'KeyX': p.swap(); break; case 'KeyF': p.rack(); break; case 'KeyR': this.rT = this.time; break;
        case 'KeyN': if (p.gun && !p.hands[p.offHand()].item) p.drop(p.gun.hand); else if (p.hands.L.item?.kind !== 'gun') p.drop('L'); else p.drop('R'); break; case 'KeyB': if (p.gun?.def.auto) { p.gun.fireAuto = !p.gun.fireAuto; this.audio.at('dry', p.eye, .5); } break; case 'KeyH': if (p.aid) p.aid = null; else p.autoAid(); break;
        case 'KeyT': this.shout(); break; case 'KeyL': if (p.gun?.def.laser || p.gun?.def.torch) { p.gun.lit = !p.gun.lit; this.audio.at('dry', p.eye, .4); } else p.say('No laser or torch on this gun'); break; case 'KeyG': p.ragdoll(); break; case 'Digit1': p.draw(1); break; case 'Digit2': p.draw(2); break; case 'Digit3': p.draw(3); break; case 'Digit4': this.grenade(); break; case 'Digit5': this.grenade('smoke'); break; case 'Digit9': this.grenade('petrol'); break; case 'Digit0': this.fire.place(p); break; case 'Comma': p.peek(); break; case 'Digit8': this.tools.tube(p); break; case 'KeyI': this.gadgets.key(); break;
      }
  }
  // Any key or click moves on from the shot camera or from a full-screen x-ray
  skip() { if (this.cine.on) { this.cine.skip(); return true; } if (this.xray.on?.big) { this.xray.stop(); return true; } return false; }
  keyUp(code) { const k = KEYS[code]; if (k) this.keys[k] = 0; if (code === 'KeyR' && this.rT !== undefined && this.player?.alive) { if (this.time - this.rT < .3) { const p = this.player, g = p.gun; if (g?.def.mag && !g.hasMag && p.hands[p.offHand()].item?.kind !== 'mag') p.takeMag(); else p.loadMag(); } this.rT = undefined; } }
  turn(dx, dy, s = 1) { const k = .0021 * s * this.opt.sens * this.optics.slow(this.player?.gun, !this.fpv && this.player?.ctl.ads); this.look[0] -= clamp(dx, -300, 300) * k; this.look[1] -= clamp(dy, -300, 300) * k; }
  wheel(dy) { const p = this.player; if (!p || this.panel) return; if (this.fpv) return this.drones.turn(dy); if (p.adsV > .5 && p.gun?.def.lens?.zoom) return this.optics.turn(dy); if (p.gun?.beam) p.gun.beam.dist = clamp(p.gun.beam.dist - Math.sign(dy) * .35, 1.1, 22); for (const s of ['R', 'L']) { const h = p.hands[s]; if (h.reaching) h.ext = clamp(h.ext - Math.sign(dy) * .06, .3, .72); } }
  // The spawn menu and the body screen need the mouse; the game keeps running behind them
  cursor(on) { this.panel = on; if (on) { this.release(); this.unlock(); } else if (this.phase === 'play') this.lock(); }
  closePanels() { if (this.spawner.on) this.spawner.open(false); if (this.medic.on) this.medic.open(false); }
  release() { for (const s of ['R', 'L']) this.player?.press(s, false); }
  // Letting go of the mouse takes the browser a moment; a request made meanwhile waits for it
  unlock() { if (document.pointerLockElement && !this.letting) { this.letting = true; document.exitPointerLock(); } }
  async lock() { if (this.touch.on) { this.noLock = true; return; } if (document.pointerLockElement || this.letting || this.asking) return; this.asking = true; try { const r = $('view').requestPointerLock(); if (r?.then) await r; this.noLock = false; } catch { this.noLock = true; } this.asking = false; }

  menu(on) {
    const m = $('menu'); if (on) { this.phase = 'menu'; this.cine.end(); this.xray.stop(); this.closePanels(); this.keys = {}; this.release(); this.unlock(); } else this.phase = 'play';
    m.hidden = !on; $('hud').hidden = on; $('resume').hidden = !(on && this.mode && this.mode !== 'backdrop' && !(this.over && !this.net)); $('leave').hidden = !(on && this.net); for (const i of ['start', 'host', 'join']) $(i).disabled = !!this.net || !!this.joining; this.netText();
  }
  async begin(resume) {
    this.readForm(); this.touch.fill(); this.detail(); this.audio.start(); this.audio.setVol(this.opt.vol); this.resize(); if (resume) { this.menu(false); await this.lock(); return; }
    this.score = [0, 0]; this.roundN = 1; this.report = { kills: 0, arrests: 0, shots: 0, hits: 0, wrong: 0, goals: 0 };
    if (this.opt.play !== 'solo') { if (this.joining) return; this.joining = true; for (const i of ['start', 'host', 'join']) $(i).disabled = true; const ok = await this.goOnline(this.opt.play === 'host').catch(e => { this.status(e.message); return false; }); this.joining = false; for (const i of ['start', 'host', 'join']) $(i).disabled = !!this.net; if (!ok) return; } else {
      const m = this.opt.mode; if (m === 'battle' && !this.ground || m === 'front' && !this.wide) { if (this.joining) return; this.joining = true; $('start').disabled = true; this.status('Laying out the battlefield. This takes a moment the first time'); await new Promise(r => { requestAnimationFrame(() => setTimeout(r, 30)); setTimeout(r, 400); }); this.joining = false; $('start').disabled = false; this.status(); }
      this.newRound(this.opt.mode);
    }
    this.menu(false); await this.lock();
  }

  // ---- playing with others ----
  status(t) { $('status').textContent = t || ''; }
  async goOnline(host) {
    const code = host ? newCode() : cleanCode(this.opt.code), name = cleanName(this.opt.name); if (code.length !== 5) { this.status('Type the five-letter code the host gave you.'); return false; }
    this.status(host ? 'Opening a game' : 'Looking for that game'); const link = await connect(code, host); if (!link) return false;
    this.net = new Net(this, link, { host, code, name, side: this.opt.side, fig: this.fig() }); this.netWas = this.mode;
    if (host) { this.newRound(this.opt.mode); this.status(); return true; }
    this.netGone = null; const t = performance.now(); while (this.net && this.net.rid < 0 && performance.now() - t < 16000) await new Promise(r => setTimeout(r, 60)); // the host's first packet starts the round
    if (this.net?.rid >= 0) { this.status(); return true; } if (this.net) this.netLost('No game with that code.'); return false;
  }
  netLost(why) { if (!this.net) return; const n = this.net; this.net = null; n.close(); this.mode = null; this.newRound('backdrop'); this.menu(true); this.status(why); }
  netText() { const n = this.net, k = n ? n.players.size : 0; const t = n ? `Code ${n.code}, ${k} ${k === 1 ? 'player' : 'players'}` : ''; if (this.netT === t) return; this.netT = t; this.set('netline', t); $('room').textContent = n ? n.code : ''; $('roombox').hidden = !n; $('roster').textContent = n ? [...n.players.values()].map(p => p.name).join(', ') : ''; }
  // Somebody arrived: they step into a bot's boots, or wait for the next round
  netJoined(p) {
    this.hud.toast(`${p.name} joined`); this.audio.at('ui', this.cam.position, 1); if (this.mode === 'yard') return this.placeHuman(p); if (this.over) return; if (this.war) return this.battle.joined(p); const team = this.mode === 'homicide' ? 3 : this.mode === 'hostage' ? 0 : p.side;
    const b = this.bots.find(b => b.c.team === team && b.c.alive && !b.c.cuffed && !b.c.surrender && b.c.state === 'up'); if (b) { const c = b.c, at = c.pos().clone(), yaw = c.yaw; this.remove(c); this.spawn(team, at.x, at.z, yaw, { own: p.n, player: true, name: p.name, part: c.part }); }
    else if (this.mode !== 'homicide' && this.modeT < 60 && this.chars.length < 8) this.spawn(team, ...BASE[team][1], team ? 2.4 : -2.3, { own: p.n, player: true, name: p.name });
  }
  netLeft(p) { this.hud.toast(`${p.name} left`); for (const c of [...this.chars]) if (c.own === p.n) this.remove(c); this.check(); }
  placeHuman(p) {
    for (const c of [...this.chars]) if (c.own === p.n && c.isHuman) this.remove(c); while (this.chars.length >= this.maxPeople) { const d = this.chars.find(c => c.bot); if (!d) return; this.remove(d); }
    const me = this.net && p.n !== this.net.n, at = YARD[p.n % YARD.length]; this.spawn(p.side, ...at, -2.3, { own: p.n, player: true, name: p.name, gun: !me && this.opt.gun, ...(me ? {} : { side: this.opt.pistol, melee: this.opt.melee }) }); this.spawner.rules();
  }
  humans() { return this.net ? [...this.net.players.values()] : [{ n: 0, name: 'You', side: this.opt.side, fig: this.fig() }]; }
  fig() { const { seed, cm, build, uni } = this.opt; return { seed, cm, build, uni }; }
  kitOn() { return this.mode === 'homicide' ? { vest: 0, helm: 0 } : { vest: this.opt.vest, helm: this.opt.helm }; } // nobody dresses for a murder

  readForm() { const f = new FormData($('form')); Object.assign(this.opt, { mode: f.get('mode'), side: +f.get('side'), gun: f.get('gun'), pistol: f.get('pistol'), melee: f.get('melee'), play: f.get('play'), name: f.get('name').trim().slice(0, 12), code: f.get('code'), bots: f.has('bots'), gore: +f.get('gore'), yield: +f.get('yield'), last: +f.get('last'), jam: +f.get('jam'), eyes: f.has('eyes'), hour: f.get('hour'), wind: f.get('wind'), calc: +f.get('calc'), xray: +f.get('xray'), cine: +f.get('cine'), sens: +f.get('sens'), vol: +f.get('vol'), lines: +f.get('lines'), fov: +f.get('fov'), dot: f.has('dot'), detail: f.get('detail'), assist: f.has('assist'), full: f.has('full'), pads: +f.get('pads'), crowd: +f.get('crowd'), uni: +f.get('uni') || 0, cm: +f.get('cm'), build: +f.get('build'), vest: +f.get('vest'), helm: +f.get('helm') }); if (this.net) this.net.fig = this.fig(); this.cine.label(); this.save(); }
  save() { try { localStorage.setItem('re-opt', JSON.stringify(this.opt)); } catch { /* fine */ } }
  fillForm() {
    const f = $('form'); this.bench = new Bench(this); f.addEventListener('input', e => { if (e.target.name === 'vol') this.audio.setVol(+e.target.value); });
    const page = n => { for (const s of document.querySelectorAll('#pages>section')) s.hidden = s.dataset.page !== n; for (const b of document.querySelectorAll('#nav [data-page]')) b.toggleAttribute('aria-current', b.dataset.page === n); this.bench.page(n); };
    for (const b of document.querySelectorAll('#nav [data-page]')) b.addEventListener('click', () => page(b.dataset.page)); page('play');
    f.elements.code.addEventListener('input', e => { e.target.value = cleanCode(e.target.value); }); for (const k in this.opt) { const e = f.elements[k]; if (!e) continue; if (e.type === 'checkbox') e.checked = this.opt[k]; else e.value = this.opt[k]; } f.elements.play.value = 'solo'; this.bench.fill();
  }

  // ---- helping others ----
  patient(p) { // whoever is within reach and in front of you
    let best = null, bs = 2.1; for (const c of this.chars) { if (c === p || !c.alive) continue; const to = V().subVectors(c.parts.chest.p, p.eye); const d = Math.hypot(to.x, to.z); if (d < bs && (to.x * p.flat.x + to.z * p.flat.z) / (d || 1) > .35) { bs = d; best = c; } } return best;
  }
  help() { const p = this.player; if (p.ride) return this.motor.leave(p); if (this.nearCaptive(p)) return this.shout(); if (p.aid) { p.aid = null; return; } const c = this.patient(p), v = p.state === 'up' && !p.cuffed && !p.surrender && (!c || !(c.bleeding > .08) && c.conscious) && this.motor.near(p); if (v) return this.motor.enter(p, v); if (!c) return p.say('Nobody within reach'); p.autoAid(c); }
  askVitals(c, act) { if (c.remote) this.net?.ev('ask', c.idx, this.player.idx, act ? this.player.med : 0); }
  // What the sandbox can put on its feet
  npc(type, x, z) {
    const human = this.chars.find(c => c.isHuman) || this.player; while (this.chars.length >= this.maxPeople) { const d = this.chars.find(c => !c.isHuman && !c.alive) || this.chars.find(c => !c.isHuman); if (!d) return null; this.remove(d); }
    const mood = { heavy: 'enemy', big: 'dummy', small: 'dummy' }[type] || type, gun = type === 'heavy' ? pick(['belt', 'lmg', 'autoshot', 'pan', 'liana', 'tur']) : pick(['rifle', 'smg', 'malina', 'carbine', 'shotgun', 'drum', 'bullpup', 'pdw', 'shorty', 'burst', 'brick', 'xrifle', 'snail', 'duo', 'linden']), yaw = human ? Math.atan2(-(human.pos().x - x), -(human.pos().z - z)) : 0, c = this.spawn({ dummy: 4, enemy: 1, friend: 0, civilian: 3, corpse: 3 }[type] ?? (mood === 'enemy' ? 1 : 4), x, z, yaw, { role: mood === 'dummy' || type === 'corpse' ? 'dummy' : type === 'friend' ? 'escort' : 'roam', gun: mood === 'enemy' || type === 'friend' ? gun : null, fig: { heavy: { cm: 200, build: 78, vest: 3, helm: 3 }, big: { cm: 206, build: 100 }, small: { cm: 162, build: 0 } }[type] });
    if (c) { c.mood = mood; if (type === 'corpse') { c.mourned = true; c.die('blood'); this.net?.ev('die', c.idx, -1, 'blood'); } } return c;
  }
  splat(it, d) { const at = V().copy(it.body.translation()); if (this.net && !this.net.claim(it)) return; it.dispose(); this.fx.blood(at, V(0, 1, 0), 22, 3.5); this.fx.gibs(at, d, 9); this.audio.at('gore', at, .8); }
  setGravity(g) { this.phys.world.gravity = { x: 0, y: -g, z: 0 }; this.phys.g = g; }

  // ---- rounds ----
  spawn(team, x, z, yaw, o = {}) {
    const [i, j] = this.map.nearestFree(x, z), M = this.map, pos = V(M.nx0 + (i + .5) * M.C, 0, M.nz0 + (j + .5) * M.C), used = new Set(this.chars.map(c => c.idx)); let idx = 0; while (used.has(idx)) idx++; idx = o.idx ?? idx; if (idx >= this.maxPeople && o.idx === undefined) return null; pos.y = M.y(pos.x, pos.z) + .035;
    const own = o.own ?? this.net?.n ?? 0, remote = !!this.net && own !== this.net.n, c = new Character(this, { idx, team, pos, yaw, remote, job: o.job || '', name: o.name || pick((this.war && NAMES[team + .5] ? [...NAMES[team], ...NAMES[team + .5]] : NAMES[team]).filter(n => !this.chars.some(c => c.name === n))) || 'Nobody', ...(o.fig || (o.player || remote ? this.humans().find(h => h.n === own)?.fig : null)), ...(o.player && !remote ? this.kitOn() : {}), uni: o.uni || (o.player && this.humans().find(h => h.n === own)?.fig?.uni) || (this.war ? this.battle.uni[team] : 0) || 0 }); c.born = this.time; c.own = own; c.cid = o.cid ?? ++this.cidN; c.part = o.part || ''; c.sp = [+x.toFixed(2), +z.toFixed(2), +yaw.toFixed(2)]; c.isHuman = !!o.player; c.voicePitch = rand(.82, 1.25); this.chars.push(c);
    if (remote) { c.bleeding = 0; if (team === 4) c.mood = 'dummy'; return c; } const side = o.side || 'pistol'; if (this.mode === 'homicide') { for (const k of MED_KEYS) c.med[k] = k === 'bandage' ? 2 : 0; if (c.part === 'killer') { c.give('knife', true); c.med.adrenaline = 1; } if (c.part === 'gunman') c.give('revolver', true); } else if (o.melee) c.give(o.melee, true); if (this.mode === 'homicide'); else if (o.gun) { const att = k => (o.player ? this.opt.att[k] : randomFit(k, .3)); c.give(side, true, att(side)); c.give(o.gun, false, att(o.gun)); } else if (o.pistol) c.give(side); if (!o.player) { const b = new Bot(this, c, o.skill || rand(.75, 1.1)); b.role = o.role || 'roam'; b.post = o.post; this.bots.push(b); } else this.setPlayer(c); return c;
  }
  setPlayer(c) { this.player = c; c.isPlayer = true; c.hideHead(true); this.view = { roll: 0, p: V().copy(c.eye) }; this.nadesLeft = this.gadgets.smokes = this.fire.bottles = this.fire.mineLeft = this.mode === 'homicide' ? 0 : 2; this.gadgets.nvOn = false; this.crouch = false; this.look = [0, 0]; this.hud.el.dead.hidden = true; if (this.mode === 'homicide') { this.myPart = c.part; const t = { killer: ['You are the murderer', '3 draws your knife. Get people alone. Leave nobody standing'], gunman: ['You are armed', '2 draws your revolver. Find the murderer, and be sure before you shoot'], '': ['You are a bystander', 'Somebody here is a murderer. Stay together, find something to fight with'] }[c.part]; this.hud.announce(t[0], 4.5); this.set('goal', t[1]); } }
  clear() { if (this.net) this.net.muted = true; this.closePanels(); this.spawner.made.length = 0; this.myPart = null; this.hud.quiet(); this.eyes.reset(); this.player = null; for (const c of this.chars) c.dispose(); this.chars.length = 0; this.bots.length = 0; for (const i of [...this.items]) i.dispose(); this.nades.length = 0; this.shots.list.length = 0; this.cine.clear(); this.xray.clear(); this.gadgets.clear(); this.tools.clear(); this.fire.clear(); this.staff.reset(); this.fx.clear(); this.map.reset(); this.setMap(this.mode); if (this.war) this.battle.ready(); this.look = [0, 0]; this.crouch = false; if (this.net) this.net.startRound(); }
  // Weather for a round: how warm it is, how hard it blows and which way. Whoever hosts decides
  breeze(w = 'any') { const h = this.hourNow, r = rand, s = w === 'any' ? { day: () => r(1, 6), rain: () => r(4, 11), night: () => r(.4, 4) }[h]() : [.2, r(2, 4), r(6, 9), r(12, 16)][+w] ?? 2; this.airNow = [Math.round({ day: r(14, 25), rain: r(5, 11), night: r(0, 8) }[h]), +s.toFixed(1), +r(0, 6.283).toFixed(2)]; this.air.set(...this.airNow); }
  // Wind and drag on something thrown, kicked or launched. A: its face in square metres
  push(b, A, Cd) { const v = b.linvel(), p = b.translation(), s = this.air.share(clamp(p.y - (this.war ? this.map.y(p.x, p.z) : 0), .1, 60)), x = v.x - this.air.x * s, y = v.y, z = v.z - this.air.z * s, k = -.5 * this.air.rho * Math.hypot(x, y, z) * Cd * A * DT; b.applyImpulse({ x: x * k, y: y * k, z: z * k }, true); }
  // A bang close to the ears leaves them ringing. dB: a metre from the source
  ears(at, dB) { const p = this.player; if (!p?.alive || this.fpv) return; const L = dB - 20 * Math.log10(Math.max(1, p.eye.distanceTo(at))) - [0, 0, 4, 9][p.helm.lv]; if (L > 141) p.body.deaf = Math.min(1, p.body.deaf + (L - 141) / 20 * .034); }
  readout(o) { if (this.cine.on) return; if (this.opt.calc === 2 || this.opt.calc === 1 && this.mode === 'yard') this.hud.readout(o); }
  newRound(mode) {
    if (mode === 'backdrop') this.hourNow = 'day'; else if (!this.net || this.net.host) this.hourNow = this.opt.hour === 'any' ? pick(['day', 'day', 'rain', 'night']) : this.opt.hour; if (!this.net || this.net.host) this.breeze(mode === 'backdrop' ? 1 : this.opt.wind); else this.air.set(...this.airNow || [19, 2, 1]); this.mode = mode; this.drones.clear(); this.clear(); this.modeT = 0; this.over = null; this.deathT = 0; this.hostage = null; this.works.ring.visible = mode === 'hostage'; this.hud.el.dead.hidden = true; this.nadesLeft = 2; const net = this.net, lead = !net || net.host;
    if (net?.host) net.rid++;
    const human = (p, team, at, yaw) => this.spawn(team, ...at, yaw, { own: p.n, player: true, name: p.name, gun: (!net || p.n === net.n) && this.opt.gun, side: this.opt.pistol, melee: this.opt.melee });
    if (this.war) return this.battle.start(lead, human);
    if (lead) { new Item(this, 'ball', 'football', V(20, .2, 17)); new Item(this, 'ball', 'basketball', V(14.6, .2, 15.2)); new Item(this, 'ball', 'medicine', V(-11, .7, 1.6)); }
    if (mode === 'backdrop') { this.spawn(0, -18.5, 15.5, -2.2, { gun: 'rifle', role: 'dummy' }); this.gadgets.smoke(this.chars[0], true); this.spawn(0, -17, 14.6, -2.6, { gun: 'marksman', role: 'dummy' }); this.spawn(1, -16.4, 17.4, .6, { gun: 'lmg', role: 'dummy' }); return; }
    if (mode === 'yard') {
      this.hud.announce('Sandbox', 2); this.set('goal', 'Q opens the spawn menu, G goes limp, K gives you a new body');
      if (lead) {
        const H = this.humans(); H.forEach(p => human(p, p.side, YARD[p.n % YARD.length], -2.3)); [[20, 9, 4], [22.5, 14, 4], [16.5, 21, 4]].slice(0, net && !this.opt.bots ? 0 : Math.max(0, Math.min(3, 7 - H.length))).forEach(([x, z, t]) => this.spawn(t, x, z, 1.2, { role: 'dummy' }));
        RACK.forEach((g, i) => new Item(this, 'gun', g, V(11.4 + (i % 2) * .85, .3, 12.4 + (i >> 1) * .9), Q().setFromEuler(new THREE.Euler(0, 0, Math.PI / 2))));
      }
      this.spawner.rules();
    } else if (mode === 'homicide') {
      this.set('goal', ''); if (lead) {
        const H = this.humans(), n = !net || this.opt.bots || H.length < 3 ? 8 : H.length, spots = [...POINTS.inside].sort(() => Math.random() - .5), k = Math.random() * n | 0, g = (k + 1 + (Math.random() * (n - 1) | 0)) % n;
        for (let i = 0; i < n; i++) { const part = i === k ? 'killer' : i === g ? 'gunman' : '', p = H[i]; this.spawn(3, ...spots[i], rand(6.28), p ? { own: p.n, player: true, name: p.name, part } : { part, skill: rand(.38, .55) }); }
        const put = (kind, type, i) => { const [x, z] = spots[i % spots.length], [a, b] = this.map.nearestFree(x + rand(-1.5, 1.5), z + rand(-1.5, 1.5)); new Item(this, kind, type, V(this.map.nx0 + (a + .5) * .4, .12, this.map.nz0 + (b + .5) * .4), Q().setFromEuler(new THREE.Euler(0, rand(6.28), kind === 'gun' ? Math.PI / 2 : 0))); };
        ['pipe', 'pipe', 'axe', 'pocket'].forEach((t, i) => put('gun', t, 8 + i)); ['bandage', 'bandage', 'bandage', 'tourniquet', 'clot', 'blood', 'morphine', 'adrenaline', 'splint', 'needle'].forEach((t, i) => put('med', t, i + 3));
      }
    } else {
      const raid = mode === 'raid', want = [[], []]; if (lead) for (const p of this.humans()) { const t = raid ? p.side : 0; (want[t].length < 4 ? want[t] : raid && want[1 - t].length < 4 ? want[1 - t] : []).push(p); }
      if (lead) for (const t of [0, 1]) {
        const H = want[t], full = !net || this.opt.bots, n = !raid && t === 1 ? Math.min(4, 7 - Math.max(3, want[0].length)) : full ? Math.max(0, (raid ? 4 : 3) - H.length) : 0; // empty places go to bots
        const kit = LOADOUT[t], k0 = Math.random() * 2 | 0; for (let i = 0; i < n; i++) { const at = BASE[t][i + (H.length ? 1 : 0)]; this.spawn(t, ...at, t ? rand(6.28) : -2.3, { gun: kit[(i + k0 * (this.roundN % 3)) % kit.length], role: t ? (i < 2 ? 'guard' : 'roam') : i === 0 ? 'escort' : 'roam', post: at, skill: t ? rand(.7, .98) : rand(.8, 1.05) }); }
        H.forEach((p, i) => human(p, t, i ? BASE[t][Math.min(4, n + i)] : BASE[t][0], t ? 2.4 : -2.5));
      }
      if (raid) { this.hud.announce(`Round ${this.roundN}`, 2.4); this.set('goal', this.mySide() === 0 ? 'Clear the works. T shouts for surrender' : 'Hold the works against the response group'); }
      else { if (lead) { const h = this.hostage = this.spawn(2, 12.6, -11.4, 1.2, { role: 'hostage' }); h.cuffed = true; } this.hud.announce('Bring the accountant out alive', 3); this.set('goal', 'Find the captive, press E to cut them loose, walk them to the van'); }
    }
    this.scoreText(); this.audio.at('whistle', this.player?.eye || this.cam.position, .35);
  }
  mySide() { return this.net ? this.player?.team ?? this.net.side : this.opt.side; }
  set(k, t) { if (k === 'goal') this.goalT = t; this.hud.set(k, t); }
  scoreText() { this.set('score', this.mode === 'raid' ? `Response ${this.score[0]}   Crew ${this.score[1]}` : this.mode === 'yard' ? this.report.goals ? `Goals ${this.report.goals}` : 'Sandbox' : this.mode === 'homicide' ? 'Homicide' : this.war ? this.battle.score() : 'Hostage recovery'); }
  respawn() { this.placeHuman(this.humans().find(p => !this.net || p.n === this.net.n)); }
  remove(c) { const i = this.chars.indexOf(c); if (i < 0) return; this.chars.splice(i, 1); this.bots = this.bots.filter(b => b.c !== c); if (this.player === c) this.player = null; if (this.hostage === c) this.hostage = null; for (const b of this.bots) b.suspects.delete(c); c.dispose(); }
  grenade(type = 'frag') { const p = this.player, sm = type === 'smoke'; const bt = type === 'petrol'; if ((bt ? this.fire.bottles : sm ? this.gadgets.smokes : this.nadesLeft) <= 0 && !(bt && this.endless)) return p.say(bt ? 'No petrol bottles left' : sm ? 'No smoke left' : 'No grenades left'); const s = !p.hands.L.item && p.handOk('L') ? 'L' : !p.hands.R.item && p.handOk('R') ? 'R' : null; if (!s || p.acts.length) return p.say('Free a hand first'); if (bt) this.fire.bottles -= this.endless ? 0 : 1; else if (sm) this.gadgets.smokes--; else this.nadesLeft--; p.take(new Item(this, 'nade', type, p.at('hand' + s, 0, 0, 0)), s); p.say(`${bt ? 'Petrol bottle' : sm ? 'Smoke' : 'Grenade'} in your ${s === 'L' ? 'left' : 'right'} hand: hold ${s === 'L' ? 'RMB' : 'LMB'}, release to throw`); }

  // Dust and grit out of every ceiling near a blast
  shed(at, big) { const o = this.cam.position, d = o.distanceTo(at); if (d > 26) return; for (let i = 0; i < 7; i++) { const a = rand(6.283), r = rand(.3, 4.5), h = this.phys.cast(V(o.x + Math.cos(a) * r, o.y, o.z + Math.sin(a) * r), { x: 0, y: 1, z: 0 }, 6, STATIC); if (!h) continue; const p = V(o.x + Math.cos(a) * r, o.y + h.t - .03, o.z + Math.sin(a) * r), k = clamp(1.3 - d / 24, .2, 1) * big; for (let j = 0; j < 5 * k; j++) this.fx.particle(p, V(rand(-.2, .2), rand(-.7, -.1), rand(-.2, .2)), .04, rand(.2, .5), rand(1, 2.2), '#a59d8c', .4, 1.5, -.5); for (let j = 0; j < 4 * k; j++) this.fx.particle(p, V(rand(-.4, .4), rand(-1, 0), rand(-.4, .4)), .014, .012, .8, '#7c7466', .9, .1, -9); } }

  shout() { const p = this.player; if (!p.conscious || this.time - (this.lastShout || -9) < .7) return; this.lastShout = this.time; if (this.net && !this.net.host) { if (!this.nearCaptive(p)) this.voice(p, 'shout'); this.net.ev('shout', p.idx); } else this.shoutBy(p); }
  tell(c, t, s) { if (c === this.player) this.hud.toast(t, s); else if (c.remote) this.net?.ev('toast', c.idx, t); }
  // Everybody close enough to have to run is told
  warn(at, r, t, but) { for (const c of this.chars) if (c !== but && (c === this.player || c.remote) && c.alive && c.pos().distanceTo(at) < r) this.tell(c, t, 2.5); }
  nearCaptive(p) { return this.chars.find(c => { if (c === p || !c.alive || !(c.team === 2 && !c.follow || c.surrender && !c.cuffed)) return false; const to = V().subVectors(c.pos(), p.pos()), d = to.length(); return d <= 2.2 && to.normalize().dot(p.flat) >= .3; }); }
  shoutBy(p) { // the host decides what a shout achieves
    const c = this.nearCaptive(p);
    if (c?.team === 2) { c.follow = true; c.cuffed = true; c.leader = p; this.audio.at('tape', c.pos(), .8); this.voice(c, 'calm'); this.tell(p, 'They are loose and following you. Get to the van'); return; }
    if (c) return this.cuff(p, c);
    if (!p.remote) this.voice(p, 'shout'); this.noise(p, p.eye, 14); let any = false;
    for (const b of this.bots) { const c = b.c; if (c.team === p.team || c.team === 2) continue; const d = c.pos().distanceTo(p.pos()); if (d < 13 && b.sees(p) && b.pressure(p)) { this.yieldUp(c, p); any = true; } } if (!any && this.mode !== 'yard') this.tell(p, '"Hands up!"', 1.2);
  }
  cuff(p, c) { c.cuffed = true; c.surrender = false; this.audio.at('tape', c.pos(), 1); this.report3('cuff', p, c); this.net?.ev('feed', 'cuff', p.idx, c.idx); this.check(); }
  yieldUp(c, by = this.player, own) { for (const s of ['R', 'L']) c.drop(s); c.cancelActs(); c.surrender = true; c.ctl.crouch = true; setTimeout(() => this.voice(c, 'yield'), 350); if (by && c.team !== by.team) this.tell(by, own ? `${c.name} throws down the gun. Get close and press E to cuff` : `${c.name} gives up. Get close and press E to cuff`); else if (this.player && c.team === this.player.team) this.hud.toast(`${c.name} has given up`); this.check(); }
  report3(kind, a, b) { if (kind !== 'cuff' || !a || !b) return; if (a === this.player) this.report.arrests++; this.hud.feed([[a.name, a.isPlayer ? 'me' : 't' + a.team], [' detained '], [b.name, 't' + b.team]]); }

  // ---- events from bodies ----
  noise(c, p, r = 34) { if (r > 12) this.map.dress.birds.scare(p, r > 50 ? 130 : r > 30 ? 75 : 30); const strangers = this.mode === 'homicide'; for (const b of this.bots) if (b.c !== c && (strangers ? r > 10 && b.c.part !== 'killer' : this.foes(b.c, c) || b.c.mood === 'civilian') && b.c.eye.distanceTo(p) < r) b.hear(p); }
  voice(c, kind) { if (this.time - (c.lastV || -9) < .5) return; c.lastV = this.time; if (c.face) c.face.talk = 1; if (!c.body?.cut) this.audio.at('voice', c.eye, .55, { kind, pitch: c.voicePitch || 1 }); }
  stepSound(c, p, spd) { if (this.time < .5) return; const wade = this.map.deep?.(p.x, this.map.y(p.x, p.z), p.z) || 0; if (wade > .08) { c.bloodySoles = 0; this.audio.at('splash', p, clamp(.25 + spd * .16, 0, 1)); this.fx.splash(V(p.x, this.map.surface(p.x, p.z), p.z), .5 + spd * .25); return; } this.audio.at('step', p, clamp(.16 + spd * .1, 0, .75) * (c.crouchV > .5 ? .4 : 1)); if (spd > 4 && Math.random() < .3) this.noise(c, p, 7); if (this.gore && this.fx.isWet(p)) { c.bloodySoles = 1; if (spd > 3.4 && Math.random() < .3 && !c.remote) { c.balance -= rand(.3, .8); c.stagger = Math.min(1, c.stagger + .3); this.audio.at('step', p, .8); } } else if (c.bloodySoles > 0) { this.fx.footprint(p, c.bodyYaw, c.bloodySoles); c.bloodySoles -= .13; } }
  onHit(c, by) { if (by === this.player && c !== by) this.report.hits++; if (by && by !== c && (this.mode === 'homicide' || this.mode === 'yard')) for (const b of this.bots) { const w = b.c; if (w.team !== 3 || w === by || !w.conscious || b.suspects.has(c) && Math.random() < .8) continue; if (w === c || w.eye.distanceTo(by.eye) < 13 && b.sees(by)) b.suspect(by); } if (by && c.bot) c.bot.hear(by.eye); if (c.surrender && by) c.punished = by; }
  onDeath(c, by, told) {
    if (c.mourned) return; c.mourned = true; if (!told) this.net?.ev('die', c.idx, by?.idx ?? -1, c.cause);
    if (by && by !== c && by.part === 'gunman' && c.part !== 'killer' && this.mode === 'homicide' && !by.remote) { this.tell(by, `${c.name} was innocent. Your hands shake and the gun falls`, 4); for (const s of 'RL') by.drop(s); if (by.bot) by.bot.suspects.clear(); }
    const quiet = this.mode === 'homicide' && !this.over, cause = c.cause === 'blood' ? ' bled out' : null; if (quiet) { if (this.player?.alive && this.player !== c && this.player !== by && this.player.eye.distanceTo(c.pos()) > 9); else this.hud.feed([[c.name, c.isPlayer ? 'me' : 't3'], [' is dead']]); } else if (cause || !by) this.hud.feed([[c.name, c.isPlayer ? 'me' : 't' + c.team], [cause || ' died']]); else this.hud.feed([[by.name, by.isPlayer ? 'me' : 't' + by.team], [by === c ? ' blew up' : ' killed '], [by === c ? '' : c.name, c.isPlayer ? 'me' : 't' + c.team]]);
    if (by === this.player && c !== by && by) { if (this.mode === 'yard' || this.mode === 'homicide') this.report.kills++; else if (c.surrender || c.cuffed || c.team === by.team || c.team === 2) { this.report.wrong++; this.hud.toast(c.team === 2 ? 'You shot the captive' : c.team === by.team ? 'That was your own man' : 'They had surrendered. This goes in the report'); } else this.report.kills++; }
    if (c.isPlayer) { this.deathT = this.time; c.hideHead(false); this.hud.el.dead.hidden = false; this.closePanels(); $('deadwhy').textContent = CAUSE[c.cause] || 'Died of a wound to the ' + (ZONE_NAME[c.cause] || 'body'); $('deadkey').textContent = this.touch.words(this.war ? 'You go back in with the next group' : this.mode === 'yard' ? 'Press K for a new body' : this.mode === 'homicide' ? 'The others carry on without you' : 'Your team carries on'); } this.check();
  }
  check() {
    if (this.over || this.mode === 'yard' || this.mode === 'backdrop' || this.net && !this.net.host) return; const fit = c => c.alive && !c.cuffed && !c.surrender && (c.conscious || c.body.outT < 12), left = t => this.chars.filter(c => c.team === t && fit(c)).length;
    if (this.mode === 'homicide') { const k = this.chars.find(c => c.part === 'killer'), who = k ? `${k.name} was the murderer` : 'The murderer has gone'; if (!k || !fit(k)) this.finish(0, who + ', and is stopped'); else if (!this.chars.some(c => c !== k && fit(c))) this.finish(1, who + '. Nobody is left'); return; }
    if (this.war) return this.battle.check();
    if (this.mode === 'raid') { if (!left(1)) this.finish(0, 'The works is clear'); else if (!left(0)) this.finish(1, 'The response group is down'); }
    else if (!this.hostage?.alive) this.finish(1, 'The captive is dead'); else if (!left(0)) this.finish(1, 'Nobody left to bring them home');
  }
  finish(team, why) { if (this.over) return; if (this.mode === 'raid') this.score[team]++; this.finishLook(team, why); }
  finishLook(team, why) { this.over = { team, why, t: this.time }; const won = this.mode === 'homicide' ? (this.myPart === 'killer') === (team === 1) : team === this.mySide() || this.mode === 'hostage' && team === 0; this.hud.announce(why, 4.5); this.audio.at(won ? 'goal' : 'whistle', this.cam.position, .5); this.scoreText(); }
  next() {
    if (this.net) { if (!this.net.host) return; if (this.mode === 'raid' && Math.max(...this.score) < 3) this.roundN++; else if (this.mode === 'homicide') this.roundN++; else { this.roundN = 1; this.score = [0, 0]; } return this.newRound(this.mode); }
    if (this.mode === 'homicide') { this.roundN++; return this.newRound('homicide'); }
    const raidOver = this.mode === 'raid' && Math.max(...this.score) >= 3; if (this.mode === 'raid' && !raidOver) { this.report.shots += this.player?.shots || 0; this.roundN++; this.newRound('raid'); return; }
    this.report.shots += this.player?.shots || 0; const r = this.report, won = this.mode === 'raid' ? this.score[this.opt.side] >= 3 : this.war ? this.over.team === this.opt.side : this.over.team === 0; $('rtitle').textContent = won ? 'Closed, successful' : 'Closed, unsuccessful'; $('rwhy').textContent = this.mode === 'raid' ? `Rounds: response ${this.score[0]}, crew ${this.score[1]}` : this.over.why;
    const rows = [['Shots fired', r.shots], ['Hits', r.hits], ['Killed', r.kills], ['Detained alive', r.arrests], ['Improper killings', r.wrong]]; $('rrows').replaceChildren(...rows.map(([a, b]) => { const tr = document.createElement('tr'), x = document.createElement('th'), y = document.createElement('td'); x.textContent = a; y.textContent = b; tr.append(x, y); return tr; })); $('report').hidden = false; this.over.done = true; this.menu(true);
  }

  explode(it) {
    if (it.boom) return; this.net?.claim(it); it.boom = true; const at = V().copy(it.body.translation()), owner = it.owner || it.lastHolder; it.dispose(); if (it.type === 'smoke') return this.gadgets.puffOut(at); if (it.type === 'flare') return this.tools.light(at); if (it.type === 'petrol') return this.fire.burst(at, owner); this.fire.near(at, 3.5); const big = it.type === 'rocket' ? 1.35 : it.type === 'slug' ? .9 : 1; this.net?.ev('boom', +at.x.toFixed(2), +at.y.toFixed(2), +at.z.toFixed(2), owner?.idx ?? -1, big); this.boomAt(at, owner, big);
  }
  // So much TNT and so many splinters. The wave does what its pressure does, and every splinter is a bullet of its own: it slows in the
  // air, and armour may stop it. How many find somebody is a matter of how big they look from there
  boomAt(at, owner, big = 1) {
    const kg = .2 * big ** 3, many = 800 * big; this.fire.near(at, 3); this.shed(at, big);
    this.fx.explosion(at, big); this.audio.at(at.distanceTo(this.cam.position) > 60 ? 'far' : 'boom', at, 1.4 * Math.min(1.3, big)); if (owner) this.noise(owner, at, 60); this.shake = Math.max(this.shake || 0, clamp(1.6 - at.distanceTo(this.cam.position) / 12, 0, 1.3));
    for (const c of this.chars) { const d0 = c.pos().distanceTo(at); if (d0 > 28) continue; const open = this.phys.cast(at, V().subVectors(c.parts.chest.p, at).normalize(), Math.max(.01, c.parts.chest.p.distanceTo(at) - .3), STATIC); const k = open && open.meta.kind !== 'glass' ? .15 : 1;
      if (c.remote) { if (d0 < 5 * k) this.fx.blood(c.parts.chest.p, V().subVectors(c.parts.chest.p, at).normalize(), 12, 3); continue; }
      const kPa = blast(kg, d0) * (k < 1 ? .4 : 1), B = c.body; if (c.isPlayer) B.deaf = Math.min(1, B.deaf + clamp(kPa / 75, 0, .9)); if (c.alive && !c.immortal && kPa > 60) { for (const s of ['lungR', 'lungL']) B.organs[s] = Math.max(.1, B.organs[s] - (kPa - 60) / 520 * rand(.5, 1.2)); if (kPa > 160) { B.inner += kPa / 700; B.swell = Math.min(1, B.swell + kPa / 1500); } c.dmgBy = owner || c.dmgBy; }
      for (const p of c.list) { // splinters
        if (!p.attached) continue; const dir = V().subVectors(p.p, at), d = Math.max(.35, dir.length()); dir.divideScalar(d); let n = many * FACE[p.name.replace(/[RL]$/, '')] * c.len ** 2 / (12.57 * d * d) * (k < 1 ? .05 : 1), v = 0; for (let i = 0; i < 4 && Math.random() < 1 - Math.exp(-n); i++, n *= .6) { v ||= flight(ROUNDS.frag, 1300, this.air, d).v; const L = c.chord(p, p.p, dir); c.hit(p.name, V().copy(p.p).addScaledVector(dir, -L).add(V(rand(-1, 1), rand(-1, 1), rand(-1, 1)).multiplyScalar(L * .5)), dir, 0, { owner, quiet: true, round: 'frag', v }); if (!p.attached) break; }
      }
      if (d0 < 9) for (const p of c.list) { const dir = V().subVectors(p.p, at), d = Math.max(.3, dir.length()); dir.divideScalar(d); const f = Math.max(0, 1 - d / 8) ** 2 * k; { const K = p.mass * f * Math.min(1.5, big); c.shove(.06, true); p.body.applyImpulse({ x: dir.x * 5.5 * K, y: (clamp(dir.y, -.3, .35) * 4 + 1.1) * K, z: dir.z * 5.5 * K }, true); } if (!c.alive || d > 6.5) continue; if (k < 1 || !p.attached || !/arm|thigh|shin|hand|foot|head/.test(p.name)) continue; const at1 = blast(kg, d), lim = p.name === 'head' ? TORN.head : /thigh/.test(p.name) ? TORN.thigh : TORN.limb; const luck = Math.random(), head = p.name === 'head', off = head ? at1 > lim ? .6 : 0 : .85 * clamp((at1 - 450) / (lim * .8 - 450), 0, 1) ** .8; // what is nearest the bomb goes first
        if (luck < off) c.sever(p.name, dir, owner); else if (head && at1 > TORN.piece && luck < .75 && c.bite(V().copy(dir).negate().applyQuaternion(Q().copy(p.body.rotation()).invert()), rand(.03, .055), dir, owner)) continue; else if (!head && at1 > 450 && luck < off + .18 && c.dangle(p.name, dir, owner)) continue; else if (at1 > TORN.broken && Math.random() < .55) c.smash(p, V().copy(dir).applyQuaternion(Q().copy(p.body.rotation()).invert()).multiplyScalar(-.05), dir, clamp(at1 / lim, .3, 1), owner); }
      if (!c.far && d0 < 8 && k === 1) for (let i = 0; i < 5; i++) { const p = c.list[Math.random() * c.list.length | 0]; if (p.attached) mark(c, p, V().copy(p.p).addScaledVector(V().subVectors(at, p.p).normalize(), .12), rand(.1, .2), rand(.3, .75) * (1 - d0 / 11), 2, false); }
      if (d0 < 5.5 * k) { c.balance = 0; c.fall(rand(1.6, 3)); if (c.alive && !c.immortal) c.body.knock(Math.min(.75, kPa / 210)); } }
    for (const i of this.items) { const d = V().copy(i.body.translation()).distanceTo(at); if (i.type === 'fuel' && !i.boom && d < 4.5) { i.fuse = Math.min(i.fuse ?? 9, .12 + d * .06); i.owner = owner; } else if (i.type === 'melon' && d < 3.5) this.splat(i, V(0, 1, 0)); }
    for (const v of this.map.vehicles || []) { const d = V().copy(v.body.translation()).distanceTo(at); if (d < 5.5 * big && v.hp > 0 && v.mineToDrive) v.hurt((v.T.armor ? 170 : 300) * big * (1 - d / (5.5 * big)) ** .7, owner); }
    for (const o of [...this.map.props, ...[...this.items].filter(i => !i.stowed)]) { if (this.net && o.own !== this.net.n) continue; const d = V().copy(o.body.translation()).sub(at), l = Math.max(.4, d.length()); if (l < 7) o.body.applyImpulse(d.multiplyScalar(o.body.mass() * 11 * (1 - l / 7) ** 2 / l).add({ x: 0, y: o.body.mass() * 2.5 * (1 - l / 7), z: 0 }), true); }
    this.phys.overlap(at, 5, STATIC, m => { if (m.kind === 'glass') m.break(at, V(0, 0, 1)); });
  }

  // What comes out of the back of a rocket launcher is nothing to stand behind
  backblast(from, dir, by, told) { const at = V().copy(from).addScaledVector(dir, -1.3); this.audio.at('rocket', from, 1.2); for (let i = 0; i < 20; i++) this.fx.particle(at, V().copy(dir).multiplyScalar(-rand(2, 11)).add({ x: rand(-1.4, 1.4), y: rand(-.4, 1.2), z: rand(-1.4, 1.4) }), .12, rand(.7, 1.7), rand(.7, 1.9), i % 4 ? '#b0aba0' : '#8b8375', .5, 2.6, .3); for (let i = 0; i < 5; i++) this.fx.particle(at, V().copy(dir).multiplyScalar(-rand(4, 12)), .25, .08, .09, '#ffb65c', 1, 2); if (told) return; for (const c of this.chars) { if (c === by || !c.alive) continue; const to = V().subVectors(c.parts.chest.p, at), d = to.length(); if (d < 3.4 && to.divideScalar(d).dot(dir) < -.75) { c.blunt('chest', c.parts.chest.p, V().copy(dir).negate(), 34 * (1 - d / 5), by); c.balance = 0; if (!c.remote) c.fall(1.5); } } }

  // ---- simulation ----
  step() {
    for (const it of this.shy) if (this.time > it.shyT) { this.shy.delete(it); if (!it.dead) it.setGroups(); }
    this.time += DT; this.tick++; this.air.tick(DT); this.motor.step(DT); for (const c of this.chars) c.step(DT); if (!this.cine.fine) this.shots.step(DT); this.net?.step(); this.phys.step(); if (this.net) this.net.simT += DT * 1000;
    for (const it of [...this.items]) {
      if (this.net && it.own !== this.net.n) continue;
      if (it.kind === 'nade' && !it.holder && !it.stowed && !it.body.isSleeping()) { const v = it.body.linvel(); if (v.x * v.x + v.y * v.y + v.z * v.z > 4) this.push(it.body, it.type === 'rocket' ? .006 : it.type === 'slug' ? .00126 : .003, it.type === 'rocket' ? .3 : it.type === 'slug' ? .35 : .8); }
      if (it.live != null) { const v = it.body.linvel(), w = it.lv; it.live += DT; if (w && it.live > .05 && Math.hypot(v.x - w.x, v.y - w.y, v.z - w.z) > 4) it.fuse = 0; it.lv = { x: v.x, y: v.y, z: v.z }; } // a launched one goes off where it lands
      if ((it.kind === 'nade' || it.type === 'fuel') && it.fuse != null && !it.boom) { it.fuse -= DT; if (it.fuse <= 0) this.explode(it); continue; }
      if (it.kind === 'ball' && !it.holder && !it.body.isSleeping()) this.ballStep(it); if (!it.stowed && it.body.translation().y < -14) it.dispose();
    }
  }
  ballStep(b) {
    const v = b.body.linvel(), p = b.body.translation(), pv = b.pv || V(), dv = Math.hypot(v.x - pv.x, v.y - pv.y, v.z - pv.z); if (dv > 1.3) this.audio.at(b.type === 'medicine' ? 'thud' : 'ball', p, clamp(dv * .07, .08, .8)); b.pv = V(v.x, v.y, v.z);
    const w = b.body.angvel(), m = b.def.mass, L = 0.00045 / m * 120 * DT; // spin bends the flight
    if (b.type !== 'medicine' || p.y > .4) this.push(b.body, Math.PI * b.def.r ** 2, .25); if (p.y > .3) b.body.setLinvel({ x: v.x + (w.y * v.z - w.z * v.y) * L, y: v.y + (w.z * v.x - w.x * v.z) * L, z: v.z + (w.x * v.y - w.y * v.x) * L }, true);
    const o = b.pp || p, h = this.map.hoop; if (this.mode === 'yard' && this.time - (b.scored || -9) > 1.5) {
      if (o.y > h.y && p.y <= h.y && Math.hypot(p.x - h.x, p.z - h.z) < h.r) { b.scored = this.time; this.point('Basket'); } for (const g of this.map.goals) if (Math.abs(p.x - g.x) < g.w / 2 && p.y < 2 && (p.z - g.z) * g.s > b.def.r && (o.z - g.z) * g.s <= b.def.r) { b.scored = this.time; this.point('Goal'); } } b.pp = { x: p.x, y: p.y, z: p.z };
  }
  point(t, told) { if (!told) this.net?.ev('goal', t); this.report.goals++; this.scoreText(); this.hud.announce(t, 1.6); this.audio.at('goal', this.cam.position, .6); }

  update(dt) {
    if (this.mode !== 'backdrop') this.drones.update(dt); this.gadgets.update(dt); this.tools.update(dt); this.fire.update(dt); const p = this.player, k = this.phase === 'menu' || this.fpv ? {} : this.keys, lean = k.lean; this.modeT += dt;
    if (p) {
      if (p.alive) { p.yaw += this.look[0]; p.pitch = clamp(p.pitch + this.look[1], -1.45, 1.4); const c = p.ctl; c.mx = lean ? 0 : (k.r || 0) - (k.l || 0); c.mz = (k.f || 0) - (k.b || 0); c.sprint = !!k.sprint; c.breath = !!k.sprint && c.ads; if (c.sprint && c.mz > 0) this.crouch = false; c.crouch = this.crouch; c.hand = !!k.up; c.lean = lean ? (k.r || 0) - (k.l || 0) : this.tilt || 0; if (this.rT !== undefined && this.time - this.rT > .3) { this.rT = undefined; p.autoReload(); } if (this.endless && p.gun?.def.slot < 3 && !p.acts.length) { const g = p.gun; if (g.hasMag && g.mag > 0) g.mag = g.def.cap; (p.spare[g.type] ||= []).length || p.spare[g.type].push(g.def.cap); if (g.def.round) p.loose[g.type] = Math.max(8, p.loose[g.type] || 0); } }
      this.look[0] = this.look[1] = 0;
      this.talkTarget = null; if (p.alive && p.state === 'up') for (const c of this.chars) if (c !== p && c.alive && c.pos().distanceTo(p.pos()) < 2.2) { if (c.team === 2 && !c.follow) this.talkTarget = 'E  cut the captive loose'; else if (c.surrender) this.talkTarget = `E  cuff ${c.name}`; }
      if (p.alive && !this.talkTarget && !p.aid && (p.state === 'up' || p.armsLive)) { const c = this.patient(p); if (c && (c.bleeding > .08 || !c.conscious)) this.talkTarget = `E  help ${c.name}${c.conscious ? '' : ', who is out cold'}`; }
    }
    if (this.war) this.battle.update(dt); this.crowd.update(dt); this.frameN = (this.frameN || 0) + 1; for (const b of [...this.bots]) { b.lag = (b.lag || 0) + dt; if (b.c.far && (this.frameN + b.c.idx) % 4 && b.lag < .09) continue; const t = b.lag; b.lag = 0; b.update(t); } for (const c of this.chars) c.tickHands(dt);
    const lead = !this.net || this.net.host; if (lead && !this.over && (this.chkT = (this.chkT || 0) - dt) <= 0) { this.chkT = 1; this.check(); } if (lead && this.mode === 'hostage' && !this.over && this.hostage?.alive && this.hostage.pos().distanceTo(V(EXTRACT.x, this.hostage.pos().y, EXTRACT.z)) < 3.5) this.finish(0, 'Captive recovered');
    if (this.timed && !this.over) { const left = lead ? this.limit - this.modeT : this.netClock || 0; this.set('clock', `${Math.max(0, left / 60 | 0)}:${String(Math.max(0, left % 60 | 0)).padStart(2, '0')}`); if (lead && left <= 0) { if (this.war) this.battle.timeUp(); else if (this.mode === 'raid') this.finish(1, 'Out of time'); else this.finish(0, `Help arrives. ${this.chars.find(c => c.part === 'killer')?.name || 'Somebody'} was the murderer`); } } else if (!this.timed) this.set('clock', '');
    if (this.over && !this.over.done && this.time - this.over.t > 5.5) this.next();
    this.acc = Math.min(this.acc + dt, DT * 7); if (this.net) { this.net.simT = performance.now() - Math.floor(this.acc / DT) * DT * 1000; this.netText(); } while (this.acc >= DT) { this.step(); this.acc -= DT; } if (this.cine.fine && dt > 0) this.shots.step(dt);
    this.net?.update();
  }

  orbit(a) { const c = this.cam, t = this.time * .2, o = a.parts.chest.mesh.position, d = V(Math.sin(t) * 2.8, 1.1, Math.cos(t) * 2.8), dn = d.length(); const h = this.phys.cast(o, d.clone().divideScalar(dn), dn, STATIC); c.position.copy(o).addScaledVector(d.divideScalar(dn), h ? Math.max(.4, h.t - .2) : dn); c.lookAt(o); }
  camera(dt) {
    const c = this.cam, p = this.player; if (this.cine.on) return this.cine.camera(dt); if (this.debugCam) { c.position.copy(this.debugCam[0]); c.lookAt(this.debugCam[1]); this.post.zone(c.position, 1); return; } if (this.fpv && (this.drones.mine || this.drones.racer)) return this.drones.camera(dt);
    if (!p && this.net && this.chars.length) { this.orbit(this.chars.find(o => o.alive && o.team === this.net.side) || this.chars[0]); this.post.zone(c.position, dt); this.muzzleDot = null; return; }
    if (!p) { const t = this.time * .12; c.position.set(-20.4 + Math.sin(t) * .5, 1.55, 17.6); c.lookAt(-15.6, 1.2, 14.1); this.post.zone(c.position, 1); return; }
    const head = p.parts.head.mesh, q = _q.copy(head.quaternion), e = _e.setFromQuaternion(q, 'YXZ'), eye = _v.set(0, .012, -.07).applyQuaternion(q).add(head.position);
    if (p.ride) { const e2 = this.motor.eye(p); if (this.chase) this.motor.chase(p, c); else { c.position.copy(e2 || eye); const u = V(0, 1, 0).applyQuaternion(p.ride.v.obj.quaternion), side = u.x * Math.cos(p.yaw) - u.z * Math.sin(p.yaw); c.quaternion.setFromEuler(_e2.set(p.pitch, p.yaw, clamp(-Math.asin(clamp(side, -1, 1)) * .5, -.3, .3), 'YXZ')); /* half of the car's roll as seen from where you look */ } if (this.chase !== this.wasChase || !this.wasRide) { this.wasChase = this.chase; this.wasRide = true; p.hideHead(!this.chase); } if (c.fov !== this.opt.fov) { c.fov = this.fovV = this.opt.fov; c.updateProjectionMatrix(); } }
    else if (p.alive && p.state === 'up') {
      if (this.wasRide) { this.wasRide = false; p.hideHead(true); } this.loose = lerp(this.loose ?? 0, 1 - p.rise, Math.min(1, dt * 7)); const L = this.loose; c.position.copy(eye); _q2.setFromEuler(_e2.set(p.pitch + clamp(e.x - p.pitch * .85, -.5, .5) * .18, p.yaw, clamp(e.z, -.6, .6) * .5, 'YXZ')); c.quaternion.copy(_q2).slerp(q, L);
      this.fovV = lerp(this.fovV ?? this.opt.fov, this.optics.fov(this.opt.fov, p.adsV, p.gun) + p.sprintV * 3, Math.min(1, dt * 12)); if (Math.abs(c.fov - this.fovV) > .02) { c.fov = this.fovV; c.updateProjectionMatrix(); }
    } else if (p.armsLive) { // on the floor but in control: look where you like from wherever your head is
      c.position.copy(eye); this.loose = Math.max(0, (this.loose ?? 1) - dt * 1.6); _q2.setFromEuler(_e2.set(p.pitch, p.yaw, clamp(e.z, -.9, .9) * .4, 'YXZ')); c.quaternion.slerp(_q2.slerp(q, this.loose * .8), Math.min(1, dt * 16)); if (c.fov !== this.opt.fov) { c.fov = this.fovV = this.opt.fov; c.updateProjectionMatrix(); }
    } else if (p.alive || this.time - this.deathT < 2.6) { this.loose = 1; c.position.copy(eye); c.quaternion.slerp(q, Math.min(1, dt * 14)); }
    else this.orbit(this.chars.find(o => o.team === p.team && o.alive && o !== p) || p);
    if (this.shake > .01) { this.shake *= Math.exp(-dt * 3.5); c.rotation.x += rand(-1, 1) * this.shake * .035; c.rotation.z += rand(-1, 1) * this.shake * .04; }
    this.post.zone(c.position, dt); const u = this.post.u; u.sat.value = lerp(u.sat.value, clamp(p.body.consc * 1.3 - .1, .12, 1), dt * 3); u.blur.value = lerp(u.blur.value, clamp(.75 - p.body.consc, 0, 1) * 1.1 + p.body.conc * .5 + (this.shake || 0) + (p.state === 'down' ? .35 : 0) + p.stagger * .3, Math.min(1, dt * 6)); u.time.value = this.time;
    this.muzzleDot = null; c.updateMatrixWorld(); const g = p.gun; if (g && (g.def.slot < 3 || g.def.tool) && p.alive && (p.state === 'up' || p.armsLive)) { const d = V(0, 0, -1).applyQuaternion(g.group.quaternion), m = V().copy(g.def.muzzle).applyQuaternion(g.group.quaternion).add(g.group.position), h = this.phys.cast(m, d, 60, 0xffff & ~HULL & ~p.bit); m.addScaledVector(d, h ? h.t : 60).project(c); if (m.z < 1) this.muzzleDot = [(m.x * .5 + .5) * innerWidth, (-m.y * .5 + .5) * innerHeight]; }
  }

  // What being hurt is like from the inside: a pounding heart, a world gone quiet, a sentence about what is wrong
  feelings(dt) {
    const p = this.player, B = p.body, out = !p.alive || !p.conscious; this.audio.muffle(!p.alive ? 1 : out ? .12 : 1 - B.conc * .45 - Math.max(0, .6 - B.consc) - B.deaf * .55); if (p.alive && B.deaf > .22) this.audio.ringing(B.deaf); if (!p.alive) return this.hud.feel('');
    const loud = clamp((B.pulse - 105) / 70, 0, .7) + clamp((62 - B.blood) / 50, 0, .6) + (out ? .3 : 0); if (B.pulse > 5 && loud > .06 && (this.heartT = (this.heartT || 0) - dt) <= 0) { this.heartT = 60 / B.pulse; this.audio.at('heart', this.cam.position, loud); }
    this.hud.feel(out ? B.cut ? '' : B.arrest ? 'Your heart has stopped' : 'Everything is far away' : B.para > 1 ? 'You cannot move' : Math.max(B.airR, B.airL) > .55 ? 'You cannot get a breath' : B.sac > 90 ? 'Something is squeezing your heart' : B.o2 < 72 ? 'You need air' : B.temp < 34.5 ? 'You are freezing' : B.blood < 52 ? 'You feel cold' : B.felt > .95 ? 'It hurts too much to think' : B.blood < 68 ? 'You feel light-headed' : '');
  }
  // A slow computer gets a softer picture rather than a jerky one. It sharpens again when there is room, but waits longer after each try
  pace(ms) {
    if (document.hidden || ms > 400 || this.opt.lines < 450) return; const q = this.slow; q.t += ms; q.n++; if (q.t < 1500) return; const f = q.t / q.n; q.t = q.n = 0; if (q.skip) return void (q.skip = false); let e = this.ease; // the first look after a change is thrown away
    const low = this.light ? .4 : .55; if (f > 25 && e > low) { e = Math.max(low, e * (f > 40 ? .7 : .85)); q.good = 0; q.need = Math.min(120, q.need * 2); } else if (f < 17.6 && e < 1) { if (++q.good < q.need) return; q.good = 0; e = Math.min(1, e / .85); } else return void (f > 20 && (q.good = 0));
    this.ease = e; q.skip = true; this.resize();
  }
  loop(t) { const dt = clamp((t - this.lastF) / 1000, 0, .1); this.pace(t - this.lastF); this.lastF = t; if (this.phase === 'play' || this.mode === 'backdrop' || this.net) { this.cine.scale(dt); this.update(dt * this.cine.k); } if (!document.hidden) this.draw(dt); }
  torches() { // two real lights for however many torches there are: yours first, then the nearest
    const on = []; for (const i of this.items) if (i.def?.torch && i.lit && !i.stowed && i.kind === 'gun' && i.holder && (this.dark || !this.war || i.holder.isHuman)) on.push(i); const e = i => (i.holder && i.holder === this.player || i.veh && i.seats.includes(this.player) ? -1 : (i.group || i.obj).position.distanceToSquared(this.cam.position));
    for (const v of this.map.vehicles || []) if (v.lights && v.hp > 0 && this.dark) on.push(v); if (on.length > 1) on.sort((a, b) => e(a) - e(b));
    this.lamps.forEach((l, n) => { const i = on[n]; l.intensity = i ? i.veh ? 420 : this.dark || !this.war ? 90 : 22 : 0; l.distance = i?.veh ? 60 : 24; l.angle = i?.veh ? .5 : .36; if (!i) return; if (i.veh) { const [, y, z] = i.T.lights; i.world(0, y + .05, z - .15, l.position); i.world(0, y - 1.1, z - 12, l.target.position); return; } l.position.set(i.def.lamp.x, i.def.lamp.y, i.def.muzzle.z - .06).applyQuaternion(i.group.quaternion).add(i.group.position); l.target.position.set(0, 0, -5).applyQuaternion(i.group.quaternion).add(l.position); });
  }
  // real: seconds on your clock. dt: seconds in the game, fewer of them in slow motion
  draw(real) {
    const dt = real * this.cine.k; this.phys.interpolate(clamp(this.acc / DT, 0, 1)); for (const c of this.chars) c.frame(dt); for (const i of this.items) i.visual(dt); this.torches(); this.motor.frame(dt); this.camera(dt); this.staff.update(dt); this.shots.draw(); this.tools.draw(); const live = this.phase === 'play' || this.mode === 'backdrop' || !!this.net; this.fx.frame(live ? dt : 0); this.map.frame(dt, this.time); this.xray.frame(live ? real : 0); if (this.player && live) { this.hud.frame(real); this.medic.frame(dt); this.feelings(dt); } else this.audio.muffle(1);
    const c = this.cam; this.audio.listen(c.position, V(1, 0, 0).applyQuaternion(c.quaternion)); this.dome.position.copy(c.position); const f = V(0, 0, -1).applyQuaternion(c.quaternion), s = .05; const tx = Math.round((c.position.x + f.x * 12) / s) * s, tz = Math.round((c.position.z + f.z * 12) / s) * s; this.sun.target.position.set(tx, 0, tz); this.sun.position.copy(this.sun.target.position).addScaledVector(this.tools.sun, 60);
    this.fx.points.material.uniforms.h.value = this.post.rt.height / (2 * Math.tan(c.fov * Math.PI / 360)); this.touch.frame(real); this.optics.frame(dt); this.heavens.frame(live ? dt : 0, c); this.gadgets.draw(live ? dt : 0); this.eyes.frame(live ? dt : 0); this.post.render(this.scene, c); this.xray.draw();
  }
}
const _q = Q(), _q2 = Q(), _e = new THREE.Euler(0, 0, 0, 'YXZ'), _e2 = new THREE.Euler(0, 0, 0, 'YXZ'), _v = V();

warmUp();
const game = window.game = new Game(); game.V = V; game.Item = Item; game.guns = GUNS;
document.title = TITLE; $('title').textContent = TITLE;
const play = k => { $('form').elements.play.value = k; $('report').hidden = true; game.status(); if (k !== 'join' || $('form').elements.code.value) game.begin(false); else game.status('Type the five-letter code the host gave you.'); };
$('form').addEventListener('submit', e => { e.preventDefault(); if (!game.net) play(document.querySelector('#pages>[data-page=online]').hidden ? 'solo' : 'join'); }); $('host').addEventListener('click', () => play('host')); $('join').addEventListener('click', () => play('join'));
$('resume').addEventListener('click', () => game.begin(true)); $('leave').addEventListener('click', () => game.netLost('You left the game.')); $('rclose').addEventListener('click', () => { $('report').hidden = true; });
game.init().then(() => game.fillForm()).catch(e => { console.error(e); const l = $('load'); if (l) l.textContent = 'This browser could not start the game (WebGL 2 and WebAssembly are needed). ' + e.message; });
