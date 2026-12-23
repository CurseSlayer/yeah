import * as THREE from 'three';
import { Phys, DT, V, Q, STATIC, PROP, HULL, SMALL, charBit, clamp, lerp, rand, pick } from './physics.js';
import { GameMap, patchShaders, EXTRACT } from './map.js';
import { Character, ZONE_NAME } from './character.js';
import { Item, Ballistics, GUN_KEYS, GUNS, LONG, SIDE } from './items.js';
import { Bot, POINTS } from './bot.js';
import { FX } from './fx.js';
import { Audio } from './audio.js';
import { HUD } from './hud.js';
import { Post } from './post.js';
import { Net, cleanName } from './net.js';
import { connect, newCode, cleanCode, warmUp } from './links.js';

export const TITLE = 'Routine Entry';
const $ = id => document.getElementById(id);
const NAMES = { 0: ['Volkov', 'Orlov', 'Belkin', 'Sokol', 'Zaitsev', 'Medved'], 1: ['Gvozd', 'Kosoy', 'Ryzhiy', 'Baton', 'Lysiy', 'Shuba', 'Tolya'], 2: ['Accountant'] };
const KEYS = { KeyW: 'f', KeyS: 'b', KeyA: 'l', KeyD: 'r', ShiftLeft: 'sprint', ShiftRight: 'sprint', KeyQ: 'q', KeyE: 'e' };
// Who starts where: [response group, crew]
const BASE = [[[-16.2, 17.2], [-18, 16], [-19.5, 23], [-17, 19], [-15.8, 22]], [[-8, -8], [-6, -11], [0, -6.5], [6, -11], [11.5, -8]]];
const YARD = [[13.8, 11], [18, 8], [23, 11], [12.6, 22], [21, 24.5], [24.5, 18], [16.5, 25], [25, 23]];
const LOADOUT = [['rifle', 'marksman', 'smg', 'shotgun', 'carbine', 'quiet'], ['smg', 'rifle', 'shotgun', 'lmg', 'hunter', 'carbine']];
const DEFAULTS = { play: 'solo', name: '', code: '', pistol: 'pistol', bots: true, mode: 'raid', side: 0, gun: 'rifle', gore: 2, sens: 1, vol: .7, lines: 720, fov: 78, dot: true, hold: true };

class Game {
  async init() {
    await Phys.init(); patchShaders();
    this.opt = { ...DEFAULTS }; try { Object.assign(this.opt, JSON.parse(localStorage.getItem('re-opt') || '{}')); } catch { /* storage may be blocked */ }
    this.time = 0; this.acc = 0; this.chars = []; this.bots = []; this.items = new Set(); this.nades = []; this.phase = 'menu'; this.modeT = 0; this.keys = {}; this.look = [0, 0]; this.crouch = false; this.cidN = 0; this.roundTime = 330; if (!GUNS[this.opt.gun]) this.opt.gun = 'rifle';
    const r = this.renderer = new THREE.WebGLRenderer({ canvas: $('view'), antialias: false, powerPreference: 'high-performance' }); r.shadowMap.enabled = true; r.shadowMap.type = THREE.PCFShadowMap; r.toneMapping = THREE.NoToneMapping;
    this.scene = new THREE.Scene(); this.scene.fog = new THREE.Fog('#a8926f', 26, 125); this.cam = new THREE.PerspectiveCamera(this.opt.fov, 1, .025, 260); this.cam.rotation.order = 'YXZ'; this.cam.layers.enable(0);
    this.post = new Post(r); this.phys = new Phys(); this.audio = new Audio(); this.audio.vol = this.opt.vol; this.sky();
    this.map = new GameMap(this); this.fx = new FX(this); this.shots = new Ballistics(this); this.hud = new HUD(this);
    this.input(); this.resize(); addEventListener('resize', () => this.resize());
    this.newRound('backdrop'); for (let i = 0; i < 30; i++) this.step();
    this.lastF = performance.now(); r.setAnimationLoop(t => this.loop(t)); setInterval(() => { if (document.hidden && this.net) this.loop(performance.now()); }, 50); $('load').remove(); this.menu(true);
  }
  get gore() { return this.opt.gore; }

  sky() {
    const s = this.scene, sun = this.sun = new THREE.DirectionalLight('#ffc98a', 4.6); sun.castShadow = true; sun.shadow.mapSize.set(2048, 2048); sun.shadow.bias = -.0004; sun.shadow.normalBias = .03; const c = sun.shadow.camera; c.left = c.bottom = -26; c.right = c.top = 26; c.near = 5; c.far = 130; this.sunDir = V(-.55, .62, .56).normalize(); s.add(sun, sun.target);
    s.add(new THREE.HemisphereLight('#b9c2b4', '#4a4030', 1.35));
    const dome = new THREE.Mesh(new THREE.SphereGeometry(210, 24, 12), new THREE.ShaderMaterial({ side: THREE.BackSide, depthWrite: false, fog: false, uniforms: { d: { value: this.sunDir } }, vertexShader: 'varying vec3 p;void main(){p=normalize(position);gl_Position=projectionMatrix*modelViewMatrix*vec4(position,1.);}', fragmentShader: 'varying vec3 p;uniform vec3 d;float h(vec2 q){return fract(sin(dot(floor(q),vec2(12.9,78.2)))*43758.5);}float n(vec2 q){vec2 f=fract(q);f=f*f*(3.-2.*f);return mix(mix(h(q),h(q+vec2(1,0)),f.x),mix(h(q+vec2(0,1)),h(q+1.),f.x),f.y);}void main(){vec3 v=normalize(p);float y=max(v.y,0.);vec3 c=mix(vec3(.62,.46,.3),vec3(.24,.31,.33),pow(y,.55));vec2 q=v.xz/(y+.18)*2.2;float f=n(q)*.55+n(q*2.3)*.3+n(q*5.)*.15;c=mix(c,vec3(.72,.58,.42),smoothstep(.42,.75,f)*.6*smoothstep(0.,.2,y));c+=vec3(1.,.7,.4)*pow(max(dot(v,d),0.),14.)*.5;gl_FragColor=vec4(c,1.);}' })); dome.renderOrder = -10; s.add(dome); this.dome = dome;
    const es = new THREE.Scene(); es.add(dome.clone()); const pm = new THREE.PMREMGenerator(this.renderer); s.environment = pm.fromScene(es, .04).texture; s.environmentIntensity = .55; pm.dispose();
  }
  resize() { const w = innerWidth, h = innerHeight; this.renderer.setPixelRatio(Math.min(devicePixelRatio, 1.5)); this.renderer.setSize(w, h, false); this.cam.aspect = w / h; this.cam.fov = this.opt.fov; this.cam.updateProjectionMatrix(); this.post.resize(w, h, this.opt.lines); }

  // ---- input ----
  input() {
    const cv = $('view');
    addEventListener('keydown', e => {
      if (this.phase === 'menu') return; if (['Space', 'Tab', 'AltLeft'].includes(e.code)) e.preventDefault(); if (e.repeat) return; const k = KEYS[e.code]; if (k) this.keys[k] = 1;
      const p = this.player; if (e.code === 'Escape' || e.code === 'KeyP') return this.menu(true); if (e.code === 'KeyK' && this.mode === 'yard') return this.net && !this.net.host ? this.net.ev('respawn') : this.respawn(); if (!p || !p.alive) return;
      switch (e.code) {
        case 'KeyC': case 'ControlLeft': this.crouch = !this.crouch; break; case 'Space': if (this.crouch) this.crouch = false; else p.jump(); break; case 'KeyV': p.kick(); break; case 'KeyX': p.swap(); break; case 'KeyZ': p.takeMag(); break; case 'KeyF': p.rack(); break; case 'KeyR': this.rT = this.time; break;
        case 'KeyG': if (p.gun && !p.hands[p.offHand()].item) p.drop(p.gun.hand); else if (p.hands.L.item?.kind !== 'gun') p.drop('L'); else p.drop('R'); break; case 'KeyB': if (p.gun?.def.auto) { p.gun.fireAuto = !p.gun.fireAuto; this.audio.at('dry', p.eye, .5); } break; case 'KeyH': p.bandaging = p.bandaging > 0 ? 0 : p.worst() ? .001 : 0; break;
        case 'KeyT': this.shout(); break; case 'KeyJ': p.dive(); break; case 'Digit1': p.draw(1); break; case 'Digit2': p.draw(2); break; case 'Digit3': this.grenade(); break; case 'Digit4': if (this.mode === 'yard') this.spawnBall(); break; case 'Digit5': if (this.mode === 'yard') this.spawnDummy(); break;
      }
    });
    addEventListener('keyup', e => { const k = KEYS[e.code]; if (k) this.keys[k] = 0; if (e.code === 'KeyR' && this.rT !== undefined && this.player?.alive) { if (this.time - this.rT < .3) this.player.loadMag(); this.rT = undefined; } });
    addEventListener('blur', () => { this.keys = {}; this.release(); });
    document.addEventListener('mousemove', e => { if (this.phase === 'menu') return; const k = .0021 * this.opt.sens * (this.player?.ctl.ads ? this.player.gun?.def.zoom ? .4 : .7 : 1); this.look[0] -= clamp(e.movementX, -300, 300) * k; this.look[1] -= clamp(e.movementY, -300, 300) * k; });
    cv.addEventListener('mousedown', e => { if (this.phase === 'menu') return; e.preventDefault(); if (!document.pointerLockElement) { this.lock(); if (!this.noLock) return; } if (e.button === 0) this.player?.press('R', true); if (e.button === 2) this.player?.press('L', true); });
    addEventListener('mouseup', e => { if (e.button === 0) this.player?.press('R', false); if (e.button === 2) this.player?.press('L', false); });
    addEventListener('contextmenu', e => e.preventDefault());
    addEventListener('wheel', e => { const p = this.player; if (!p) return; for (const s of ['R', 'L']) { const h = p.hands[s]; if (h.reaching) h.ext = clamp(h.ext - Math.sign(e.deltaY) * .06, .3, .72); } }, { passive: true });
    document.addEventListener('pointerlockchange', () => { if (!document.pointerLockElement && this.phase === 'play' && !this.noLock) this.menu(true); });
  }
  release() { for (const s of ['R', 'L']) this.player?.press(s, false); }
  async lock() { try { const r = $('view').requestPointerLock(); if (r?.then) await r; this.noLock = false; } catch { this.noLock = true; } }

  menu(on) {
    const m = $('menu'); if (on) { this.phase = 'menu'; this.keys = {}; this.release(); if (document.pointerLockElement) document.exitPointerLock(); } else this.phase = 'play';
    m.hidden = !on; $('hud').hidden = on; $('resume').hidden = !(on && this.mode && this.mode !== 'backdrop' && !(this.over && !this.net)); $('leave').hidden = !(on && this.net); $('start').hidden = !!this.net; this.netText();
  }
  async begin(resume) {
    this.readForm(); this.audio.start(); this.audio.setVol(this.opt.vol); this.resize(); if (resume) { this.menu(false); await this.lock(); return; }
    this.score = [0, 0]; this.roundN = 1; this.report = { kills: 0, arrests: 0, shots: 0, hits: 0, wrong: 0, goals: 0 };
    if (this.opt.play !== 'solo') { if (this.joining) return; this.joining = true; $('start').disabled = true; const ok = await this.goOnline(this.opt.play === 'host').catch(e => { this.status(e.message); return false; }); this.joining = false; $('start').disabled = false; if (!ok) return; } else this.newRound(this.opt.mode);
    this.menu(false); await this.lock();
  }

  // ---- playing with others ----
  status(t) { $('status').textContent = t || ''; }
  async goOnline(host) {
    const code = host ? newCode() : cleanCode(this.opt.code), name = cleanName(this.opt.name); if (code.length !== 5) { this.status('Type the five-letter code the host gave you.'); return false; }
    this.status(host ? 'Opening a game' : 'Looking for that game'); const link = await connect(code, host); if (!link) return false;
    this.net = new Net(this, link, { host, code, name, side: this.opt.side }); this.netWas = this.mode;
    if (host) { this.newRound(this.opt.mode); this.status(); return true; }
    this.netGone = null; const t = performance.now(); while (this.net && this.net.rid < 0 && performance.now() - t < 16000) await new Promise(r => setTimeout(r, 60)); // the host's first packet starts the round
    if (this.net?.rid >= 0) { this.status(); return true; } if (this.net) this.netLost('No game with that code.'); return false;
  }
  netLost(why) { if (!this.net) return; const n = this.net; this.net = null; n.close(); this.mode = null; this.newRound('backdrop'); this.menu(true); this.status(why); }
  netText() { const n = this.net, k = n ? n.players.size : 0; const t = n ? `Code ${n.code}, ${k} ${k === 1 ? 'player' : 'players'}` : ''; if (this.netT === t) return; this.netT = t; this.set('netline', t); $('room').textContent = n ? n.code : ''; $('roombox').hidden = !n; $('roster').textContent = n ? [...n.players.values()].map(p => p.name).join(', ') : ''; }
  // Somebody arrived: they step into a bot's boots, or wait for the next round
  netJoined(p) {
    this.hud.toast(`${p.name} joined`); this.audio.at('ui', this.cam.position, 1); if (this.mode === 'yard') return this.placeHuman(p); if (this.over) return; const team = this.mode === 'hostage' ? 0 : p.side;
    const b = this.bots.find(b => b.c.team === team && b.c.alive && !b.c.cuffed && !b.c.surrender && b.c.state === 'up'); if (b) { const c = b.c, at = c.pos().clone(), yaw = c.yaw; this.remove(c); this.spawn(team, at.x, at.z, yaw, { own: p.n, player: true, name: p.name }); }
    else if (this.modeT < 60 && this.chars.length < 8) this.spawn(team, ...BASE[team][1], team ? 2.4 : -2.3, { own: p.n, player: true, name: p.name });
  }
  netLeft(p) { this.hud.toast(`${p.name} left`); for (const c of [...this.chars]) if (c.own === p.n) this.remove(c); this.check(); }
  placeHuman(p) {
    for (const c of [...this.chars]) if (c.own === p.n && c.isHuman) this.remove(c); while (this.chars.length > 7) { const d = this.chars.find(c => c.bot); if (!d) return; this.remove(d); }
    const me = this.net && p.n !== this.net.n, at = YARD[p.n % YARD.length]; this.spawn(p.side, ...at, -2.3, { own: p.n, player: true, name: p.name, gun: !me && this.opt.gun, side: this.opt.pistol });
  }
  humans() { return this.net ? [...this.net.players.values()] : [{ n: 0, name: 'You', side: this.opt.side }]; }

  readForm() { const f = new FormData($('form')); Object.assign(this.opt, { mode: f.get('mode'), side: +f.get('side'), gun: f.get('gun'), pistol: f.get('pistol'), play: f.get('play'), name: f.get('name').trim().slice(0, 12), code: f.get('code'), bots: f.has('bots'), gore: +f.get('gore'), sens: +f.get('sens'), vol: +f.get('vol'), lines: +f.get('lines'), fov: +f.get('fov'), dot: f.has('dot') }); try { localStorage.setItem('re-opt', JSON.stringify(this.opt)); } catch { /* fine */ } }
  fillForm() {
    const f = $('form'), opts = (sel, keys) => sel.replaceChildren(...keys.map(k => new Option(`${GUNS[k].name}`, k))); opts(f.elements.gun, LONG); opts(f.elements.pistol, SIDE);
    const sync = () => { f.dataset.play = f.elements.play.value; $('gunline').textContent = `${GUNS[f.elements.gun.value].short}: ${GUNS[f.elements.gun.value].blurb}. ${GUNS[f.elements.pistol.value].short}: ${GUNS[f.elements.pistol.value].blurb}.`; $('start').textContent = { solo: 'Sign and start', host: 'Host the game', join: 'Join the game' }[f.elements.play.value]; }; f.addEventListener('input', sync);
    f.elements.code.addEventListener('input', e => { e.target.value = cleanCode(e.target.value); }); for (const k in this.opt) { const e = f.elements[k]; if (!e) continue; if (e.type === 'checkbox') e.checked = this.opt[k]; else e.value = this.opt[k]; }
    sync();
  }

  // ---- rounds ----
  spawn(team, x, z, yaw, o = {}) {
    const [i, j] = this.map.nearestFree(x, z), pos = V(this.map.nx0 + (i + .5) * .4, .035, this.map.nz0 + (j + .5) * .4), used = new Set(this.chars.map(c => c.idx)); let idx = 0; while (used.has(idx)) idx++; idx = o.idx ?? idx; if (idx > 7) return null;
    const own = o.own ?? this.net?.n ?? 0, remote = !!this.net && own !== this.net.n, c = new Character(this, { idx, team, pos, yaw, remote, name: o.name || pick(NAMES[team].filter(n => !this.chars.some(c => c.name === n))) || 'Nobody' }); c.own = own; c.cid = o.cid ?? ++this.cidN; c.sp = [+x.toFixed(2), +z.toFixed(2), +yaw.toFixed(2)]; c.isHuman = !!o.player; c.voicePitch = rand(.82, 1.25); this.chars.push(c);
    if (remote) { c.bleeding = 0; return c; } const side = o.side || 'pistol'; if (o.gun) { c.give(side, true); c.give(o.gun); } else if (o.pistol) c.give(side); if (!o.player) { const b = new Bot(this, c, o.skill || rand(.75, 1.1)); b.role = o.role || 'roam'; b.post = o.post; this.bots.push(b); } else this.setPlayer(c); return c;
  }
  setPlayer(c) { this.player = c; c.isPlayer = true; c.hideHead(true); this.view = { roll: 0, p: V().copy(c.eye) }; this.nadesLeft = 2; this.crouch = false; this.look = [0, 0]; this.hud.el.dead.hidden = true; }
  clear() { if (this.net) this.net.muted = true; this.player = null; for (const c of this.chars) c.dispose(); this.chars.length = 0; this.bots.length = 0; for (const i of [...this.items]) i.dispose(); this.nades.length = 0; this.shots.list.length = 0; this.fx.clear(); this.map.reset(); this.look = [0, 0]; this.crouch = false; if (this.net) this.net.startRound(); }
  newRound(mode) {
    this.clear(); this.mode = mode; this.modeT = 0; this.over = null; this.deathT = 0; this.hostage = null; this.map.ring.visible = mode === 'hostage'; this.hud.el.dead.hidden = true; this.nadesLeft = 2; const net = this.net, lead = !net || net.host;
    if (net?.host) net.rid++;
    const human = (p, team, at, yaw) => this.spawn(team, ...at, yaw, { own: p.n, player: true, name: p.name, gun: (!net || p.n === net.n) && this.opt.gun, side: this.opt.pistol });
    if (lead) { new Item(this, 'ball', 'football', V(20, .2, 17)); new Item(this, 'ball', 'basketball', V(14.6, .2, 15.2)); new Item(this, 'ball', 'medicine', V(-11, .7, 1.6)); }
    if (mode === 'backdrop') { this.spawn(0, -18.5, 15.5, -2.2, { gun: 'rifle', role: 'dummy' }); this.spawn(0, -17, 14.6, -2.6, { gun: 'marksman', role: 'dummy' }); this.spawn(1, -16.4, 17.4, .6, { gun: 'lmg', role: 'dummy' }); return; }
    if (mode === 'yard') {
      this.hud.announce('Ball yard: anything goes', 3); this.set('goal', net ? '4 spawns a ball, K respawns you' : '4 spawns a ball, 5 a dummy, K respawns you');
      if (lead) {
        const H = this.humans(); H.forEach(p => human(p, p.side, YARD[p.n % YARD.length], -2.3)); [[20, 9, 1], [22.5, 14, 1], [16.5, 21, 0]].slice(0, net && !this.opt.bots ? 0 : Math.max(0, Math.min(3, 7 - H.length))).forEach(([x, z, t]) => this.spawn(t, x, z, 1.2, { role: 'dummy' }));
        GUN_KEYS.forEach((g, i) => new Item(this, 'gun', g, V(11.4 + (i % 2) * .75, .3, 12.4 + (i >> 1) * .8), Q().setFromEuler(new THREE.Euler(0, 0, Math.PI / 2)))); for (let i = 0; i < 3; i++) new Item(this, 'nade', 'frag', V(11.6, .1, 17.6 + i * .3));
      }
    } else {
      const raid = mode === 'raid', want = [[], []]; if (lead) for (const p of this.humans()) { const t = raid ? p.side : 0; (want[t].length < 4 ? want[t] : raid && want[1 - t].length < 4 ? want[1 - t] : []).push(p); }
      if (lead) for (const t of [0, 1]) {
        const H = want[t], full = !net || this.opt.bots, n = !raid && t === 1 ? Math.min(4, 7 - Math.max(3, want[0].length)) : full ? Math.max(0, (raid ? 4 : 3) - H.length) : 0; // empty places go to bots
        const kit = LOADOUT[t], k0 = Math.random() * 2 | 0; for (let i = 0; i < n; i++) { const at = BASE[t][i + (H.length ? 1 : 0)]; this.spawn(t, ...at, t ? rand(6.28) : -2.3, { gun: kit[(i + k0 * (this.roundN % 3)) % kit.length], role: t ? (i < 2 ? 'guard' : 'roam') : i === 0 ? 'escort' : 'roam', post: at, skill: t ? rand(.7, .98) : rand(.8, 1.05) }); }
        H.forEach((p, i) => human(p, t, i ? BASE[t][Math.min(4, n + i)] : BASE[t][0], t ? 2.4 : -2.5));
      }
      if (raid) { this.hud.announce(`Round ${this.roundN}`, 2.4); this.set('goal', this.mySide() === 0 ? 'Clear the works. T shouts for surrender' : 'Hold the works against the response group'); }
      else { if (lead) { const h = this.hostage = this.spawn(2, 12.6, -11.4, 1.2, { role: 'hostage' }); h.cuffed = true; } this.hud.announce('Bring the accountant out alive', 3); this.set('goal', 'Find the captive, press T to cut them loose, walk them to the van'); }
    }
    this.scoreText(); this.audio.at('whistle', this.player?.eye || this.cam.position, .35);
  }
  mySide() { return this.net ? this.player?.team ?? this.net.side : this.opt.side; }
  set(k, t) { this.hud.set(k, t); }
  scoreText() { this.set('score', this.mode === 'raid' ? `Response ${this.score[0]}   Crew ${this.score[1]}` : this.mode === 'yard' ? `Goals ${this.report.goals}` : 'Hostage recovery'); }
  respawn() { this.placeHuman(this.humans().find(p => !this.net || p.n === this.net.n)); }
  spawnBall() { const p = this.player; if ([...this.items].filter(i => i.kind === 'ball').length > 14) return; const b = new Item(this, 'ball', pick(['football', 'basketball', 'medicine', 'football']), V().copy(p.eye).addScaledVector(p.flat, 1)); b.body.setLinvel(V().copy(p.flat).multiplyScalar(2), true); }
  spawnDummy() { if (this.net) return; const old = this.chars.find(c => c !== this.player && !c.alive) || (this.chars.length > 6 && this.chars.find(c => c !== this.player)); if (old) this.remove(old); const p = this.player; this.spawn(pick([0, 1]), p.eye.x + p.flat.x * 3, p.eye.z + p.flat.z * 3, p.yaw + Math.PI, { role: 'dummy' }); }
  remove(c) { const i = this.chars.indexOf(c); if (i < 0) return; this.chars.splice(i, 1); this.bots = this.bots.filter(b => b.c !== c); if (this.player === c) this.player = null; if (this.hostage === c) this.hostage = null; c.dispose(); }
  grenade() { const p = this.player; if (this.nadesLeft <= 0) return p.say('No grenades left'); const s = !p.hands.L.item && p.handOk('L') ? 'L' : !p.hands.R.item && p.handOk('R') ? 'R' : null; if (!s || p.acts.length) return p.say('Free a hand first'); this.nadesLeft--; p.take(new Item(this, 'nade', 'frag', p.at('hand' + s, 0, 0, 0)), s); p.say(`Grenade in your ${s === 'L' ? 'left' : 'right'} hand: hold ${s === 'L' ? 'RMB' : 'LMB'}, release to throw`); }

  shout() { const p = this.player; if (p.state !== 'up' || this.time - (this.lastShout || -9) < .7) return; this.lastShout = this.time; if (this.net && !this.net.host) { if (!this.nearCaptive(p)) this.voice(p, 'shout'); this.net.ev('shout', p.idx); } else this.shoutBy(p); }
  tell(c, t, s) { if (c === this.player) this.hud.toast(t, s); else if (c.remote) this.net?.ev('toast', c.idx, t); }
  nearCaptive(p) { return this.chars.find(c => { if (c === p || !c.alive || !(c.team === 2 && !c.follow || c.surrender && !c.cuffed)) return false; const to = V().subVectors(c.pos(), p.pos()), d = to.length(); return d <= 2.2 && to.normalize().dot(p.flat) >= .3; }); }
  shoutBy(p) { // the host decides what a shout achieves
    const c = this.nearCaptive(p);
    if (c?.team === 2) { c.follow = true; c.cuffed = true; c.leader = p; this.audio.at('tape', c.pos(), .8); this.voice(c, 'calm'); this.tell(p, 'They are loose and following you. Get to the van'); return; }
    if (c) { c.cuffed = true; c.surrender = false; this.audio.at('tape', c.pos(), 1); this.report3('cuff', p, c); this.net?.ev('feed', 'cuff', p.idx, c.idx); this.check(); return; }
    if (!p.remote) this.voice(p, 'shout'); this.noise(p, p.eye, 14); let any = false;
    for (const b of this.bots) { const c = b.c; if (c.team === p.team || c.team === 2) continue; const d = c.pos().distanceTo(p.pos()); if (d < 13 && b.sees(p) && b.pressure(p)) { this.yieldUp(c, p); any = true; } } if (!any && this.mode !== 'yard') this.tell(p, '"Hands up!"', 1.2);
  }
  yieldUp(c, by = this.player) { for (const s of ['R', 'L']) c.drop(s); c.cancelActs(); c.surrender = true; c.ctl.crouch = true; setTimeout(() => this.voice(c, 'yield'), 350); this.tell(by, `${c.name} gives up. Get close and press T to cuff`); }
  report3(kind, a, b) { if (kind !== 'cuff' || !a || !b) return; if (a === this.player) this.report.arrests++; this.hud.feed([[a.name, a.isPlayer ? 'me' : 't' + a.team], [' detained '], [b.name, 't' + b.team]]); }

  // ---- events from bodies ----
  noise(c, p, r = 34) { for (const b of this.bots) if (b.c !== c && b.c.team !== c.team && b.c.eye.distanceTo(p) < r) b.hear(p); }
  voice(c, kind) { if (this.time - (c.lastV || -9) < .5) return; c.lastV = this.time; this.audio.at('voice', c.eye, .55, { kind, pitch: c.voicePitch || 1 }); }
  stepSound(c, p, spd) { if (this.time < .5) return; this.audio.at('step', p, clamp(.16 + spd * .1, 0, .75) * (c.crouchV > .5 ? .4 : 1)); if (spd > 4 && Math.random() < .3) this.noise(c, p, 7); if (this.gore && this.fx.isWet(p)) c.bloodySoles = 1; else if (c.bloodySoles > 0) { this.fx.footprint(p, c.bodyYaw, c.bloodySoles); c.bloodySoles -= .13; } }
  onHit(c, by) { if (by === this.player && c !== by) this.report.hits++; if (by && c.bot) c.bot.hear(by.eye); if (c.surrender && by) c.punished = by; }
  onDeath(c, by, told) {
    if (c.mourned) return; c.mourned = true; if (!told) this.net?.ev('die', c.idx, by?.idx ?? -1, c.cause);
    const cause = c.cause === 'blood' ? ' bled out' : null; if (cause || !by) this.hud.feed([[c.name, c.isPlayer ? 'me' : 't' + c.team], [cause || ' died']]); else this.hud.feed([[by.name, by.isPlayer ? 'me' : 't' + by.team], [by === c ? ' blew up' : ' killed '], [by === c ? '' : c.name, c.isPlayer ? 'me' : 't' + c.team]]);
    if (by === this.player && c !== by) { if (c.surrender || c.cuffed || c.team === by.team || c.team === 2) { this.report.wrong++; this.hud.toast(c.team === 2 ? 'You shot the captive' : c.team === by.team ? 'That was your own man' : 'They had surrendered. This goes in the report'); } else this.report.kills++; }
    if (c.isPlayer) { this.deathT = this.time; c.hideHead(false); this.hud.el.dead.hidden = false; $('deadwhy').textContent = c.cause === 'blood' ? 'Bled out' : c.cause === 'head' ? 'Shot in the head' : 'Died of a wound to the ' + (ZONE_NAME[c.cause] || 'body'); $('deadkey').textContent = this.mode === 'yard' ? 'Press K to get back up' : 'Your team carries on'; } this.check();
  }
  check() {
    if (this.over || this.mode === 'yard' || this.mode === 'backdrop' || this.net && !this.net.host) return; const left = t => this.chars.filter(c => c.team === t && c.alive && !c.cuffed && !c.surrender).length;
    if (this.mode === 'raid') { if (!left(1)) this.finish(0, 'The works is clear'); else if (!left(0)) this.finish(1, 'The response group is down'); }
    else if (!this.hostage?.alive) this.finish(1, 'The captive is dead'); else if (!left(0)) this.finish(1, 'Nobody left to bring them home');
  }
  finish(team, why) { if (this.over) return; if (this.mode === 'raid') this.score[team]++; this.finishLook(team, why); }
  finishLook(team, why) { this.over = { team, why, t: this.time }; const won = team === this.mySide() || this.mode === 'hostage' && team === 0; this.hud.announce(why, 4.5); this.audio.at(won ? 'goal' : 'whistle', this.cam.position, .5); this.scoreText(); }
  next() {
    if (this.net) { if (!this.net.host) return; if (this.mode === 'raid' && Math.max(...this.score) < 3) this.roundN++; else { this.roundN = 1; this.score = [0, 0]; } return this.newRound(this.mode); }
    const raidOver = this.mode === 'raid' && Math.max(...this.score) >= 3; if (this.mode === 'raid' && !raidOver) { this.report.shots += this.player?.shots || 0; this.roundN++; this.newRound('raid'); return; }
    this.report.shots += this.player?.shots || 0; const r = this.report, won = this.mode === 'raid' ? this.score[this.opt.side] >= 3 : this.over.team === 0; $('rtitle').textContent = won ? 'Closed, successful' : 'Closed, unsuccessful'; $('rwhy').textContent = this.mode === 'raid' ? `Rounds: response ${this.score[0]}, crew ${this.score[1]}` : this.over.why;
    const rows = [['Shots fired', r.shots], ['Hits', r.hits], ['Killed', r.kills], ['Detained alive', r.arrests], ['Improper killings', r.wrong]]; $('rrows').replaceChildren(...rows.map(([a, b]) => { const tr = document.createElement('tr'), x = document.createElement('th'), y = document.createElement('td'); x.textContent = a; y.textContent = b; tr.append(x, y); return tr; })); $('report').hidden = false; this.over.done = true; this.menu(true);
  }

  explode(it) {
    if (it.boom) return; this.net?.claim(it); it.boom = true; const at = V().copy(it.body.translation()), owner = it.owner || it.lastHolder; it.dispose(); this.net?.ev('boom', +at.x.toFixed(2), +at.y.toFixed(2), +at.z.toFixed(2), owner?.idx ?? -1); this.boomAt(at, owner);
  }
  boomAt(at, owner) {
    this.fx.explosion(at); this.audio.at('boom', at, 1.4); if (owner) this.noise(owner, at, 60); this.shake = Math.max(this.shake || 0, clamp(1.6 - at.distanceTo(this.cam.position) / 12, 0, 1.3));
    for (const c of this.chars) { const d0 = c.pos().distanceTo(at); if (d0 > 9) continue; const open = this.phys.cast(at, V().subVectors(c.parts.chest.p, at).normalize(), Math.max(.01, c.parts.chest.p.distanceTo(at) - .3), STATIC); const k = open && open.meta.kind !== 'glass' ? .15 : 1;
      if (c.remote) { if (d0 < 5 * k) this.fx.blood(c.parts.chest.p, V().subVectors(c.parts.chest.p, at).normalize(), 12, 3); continue; }
      for (const p of c.list) { const dir = V().subVectors(p.p, at), d = Math.max(.3, dir.length()); dir.divideScalar(d); const f = Math.max(0, 1 - d / 8) ** 2 * k; p.body.applyImpulse(V().copy(dir).multiplyScalar(p.mass * 13 * f).add({ x: 0, y: p.mass * 4 * f, z: 0 }), true); if (!c.alive || d > 6.5) continue; if (Math.random() < f * .85) c.hit(p.name, p.p, dir, 58 * f + rand(12), { owner, quiet: true }); if (d < 1.3 && c.parts[p.name].attached && /arm|leg|thigh|shin|hand|foot/.test(p.name) && Math.random() < .35 * k) c.sever(p.name, dir, owner); }
      if (d0 < 5.5 * k) { c.balance = 0; c.fall(rand(1.6, 3)); } }
    for (const o of [...this.map.props, ...[...this.items].filter(i => !i.stowed)]) { if (this.net && o.own !== this.net.n) continue; const d = V().copy(o.body.translation()).sub(at), l = Math.max(.4, d.length()); if (l < 7) o.body.applyImpulse(d.multiplyScalar(o.body.mass() * 11 * (1 - l / 7) ** 2 / l).add({ x: 0, y: o.body.mass() * 2.5 * (1 - l / 7), z: 0 }), true); }
    this.phys.overlap(at, 5, STATIC, m => { if (m.kind === 'glass') m.break(at, V(0, 0, 1)); });
  }

  // ---- simulation ----
  step() {
    this.time += DT; for (const c of this.chars) c.step(DT); this.shots.step(DT); this.net?.step(); this.phys.step(); if (this.net) this.net.simT += DT * 1000;
    for (const it of [...this.items]) {
      if (this.net && it.own !== this.net.n) continue;
      if (it.kind === 'nade' && it.fuse != null && !it.boom) { it.fuse -= DT; if (it.fuse <= 0) this.explode(it); continue; }
      if (it.kind === 'ball' && !it.holder && !it.body.isSleeping()) this.ballStep(it); if (!it.stowed && it.body.translation().y < -4) it.dispose();
    }
  }
  ballStep(b) {
    const v = b.body.linvel(), p = b.body.translation(), pv = b.pv || V(), dv = Math.hypot(v.x - pv.x, v.y - pv.y, v.z - pv.z); if (dv > 1.3) this.audio.at(b.type === 'medicine' ? 'thud' : 'ball', p, clamp(dv * .07, .08, .8)); b.pv = V(v.x, v.y, v.z);
    const w = b.body.angvel(), m = b.def.mass, L = 0.00045 / m * 120 * DT; // spin bends the flight
    if (p.y > .3) b.body.setLinvel({ x: v.x + (w.y * v.z - w.z * v.y) * L, y: v.y + (w.z * v.x - w.x * v.z) * L, z: v.z + (w.x * v.y - w.y * v.x) * L }, true);
    const o = b.pp || p, h = this.map.hoop; if (this.mode === 'yard' && this.time - (b.scored || -9) > 1.5) {
      if (o.y > h.y && p.y <= h.y && Math.hypot(p.x - h.x, p.z - h.z) < h.r) { b.scored = this.time; this.point('Basket'); } for (const g of this.map.goals) if (Math.abs(p.x - g.x) < g.w / 2 && p.y < 2 && (p.z - g.z) * g.s > b.def.r && (o.z - g.z) * g.s <= b.def.r) { b.scored = this.time; this.point('Goal'); } } b.pp = { x: p.x, y: p.y, z: p.z };
  }
  point(t, told) { if (!told) this.net?.ev('goal', t); this.report.goals++; this.scoreText(); this.hud.announce(t, 1.6); this.audio.at('goal', this.cam.position, .6); }

  update(dt) {
    const p = this.player, k = this.phase === 'menu' ? {} : this.keys; this.modeT += dt;
    if (p) {
      if (p.alive) { p.yaw += this.look[0]; p.pitch = clamp(p.pitch + this.look[1], -1.45, 1.4); const c = p.ctl; c.mx = (k.r || 0) - (k.l || 0); c.mz = (k.f || 0) - (k.b || 0); c.sprint = !!k.sprint; if (c.sprint && c.mz > 0) this.crouch = false; c.crouch = this.crouch; c.lean = (k.e || 0) - (k.q || 0); if (this.rT !== undefined && this.time - this.rT > .3) { this.rT = undefined; p.autoReload(); } if (p.gun?.def.pump && c.ads && !p.gun) c.ads = false; }
      this.look[0] = this.look[1] = 0;
      this.talkTarget = null; if (p.alive && p.state === 'up') for (const c of this.chars) if (c !== p && c.alive && c.pos().distanceTo(p.pos()) < 2.2) { if (c.team === 2 && !c.follow) this.talkTarget = 'T  cut the captive loose'; else if (c.surrender) this.talkTarget = `T  cuff ${c.name}`; }
    }
    for (const b of this.bots) b.update(dt); for (const c of this.chars) c.tickHands(dt);
    const lead = !this.net || this.net.host; if (lead && this.mode === 'hostage' && !this.over && this.hostage?.alive && this.hostage.pos().distanceTo(V(EXTRACT.x, this.hostage.pos().y, EXTRACT.z)) < 3.5) this.finish(0, 'Captive recovered');
    if (this.mode === 'raid' && !this.over) { const left = lead ? this.roundTime - this.modeT : this.netClock || 0; this.set('clock', `${Math.max(0, left / 60 | 0)}:${String(Math.max(0, left % 60 | 0)).padStart(2, '0')}`); if (lead && left <= 0) this.finish(1, 'Out of time'); } else if (this.mode !== 'raid') this.set('clock', '');
    if (this.over && !this.over.done && this.time - this.over.t > 5.5) this.next();
    this.acc = Math.min(this.acc + dt, DT * 7); if (this.net) { this.net.simT = performance.now() - Math.floor(this.acc / DT) * DT * 1000; this.netText(); } while (this.acc >= DT) { this.step(); this.acc -= DT; }
    this.net?.update();
  }

  orbit(a) { const c = this.cam, t = this.time * .2, o = a.parts.chest.mesh.position, d = V(Math.sin(t) * 2.8, 1.1, Math.cos(t) * 2.8), dn = d.length(); const h = this.phys.cast(o, d.clone().divideScalar(dn), dn, STATIC); c.position.copy(o).addScaledVector(d.divideScalar(dn), h ? Math.max(.4, h.t - .2) : dn); c.lookAt(o); }
  camera(dt) {
    const c = this.cam, p = this.player; if (this.debugCam) { c.position.copy(this.debugCam[0]); c.lookAt(this.debugCam[1]); this.post.zone(c.position, 1); return; }
    if (!p && this.net && this.chars.length) { this.orbit(this.chars.find(o => o.alive && o.team === this.net.side) || this.chars[0]); this.post.zone(c.position, dt); this.muzzleDot = null; return; }
    if (!p) { const t = this.time * .12; c.position.set(-20.4 + Math.sin(t) * .5, 1.55, 17.6); c.lookAt(-15.6, 1.2, 14.1); this.post.zone(c.position, 1); return; }
    const head = p.parts.head.mesh, q = _q.copy(head.quaternion), e = _e.setFromQuaternion(q, 'YXZ'), eye = _v.set(0, .012, -.07).applyQuaternion(q).add(head.position);
    if (p.alive && p.state === 'up') {
      this.loose = lerp(this.loose ?? 0, 1 - p.rise, Math.min(1, dt * 7)); const L = this.loose; c.position.copy(eye); _q2.setFromEuler(_e2.set(p.pitch + clamp(e.x - p.pitch * .85, -.5, .5) * .18, p.yaw, clamp(e.z, -.6, .6) * .5, 'YXZ')); c.quaternion.copy(_q2).slerp(q, L);
      this.fovV = lerp(this.fovV ?? this.opt.fov, this.opt.fov * (1 - p.adsV * (p.gun?.def.zoom || (p.gun?.def.two ? .24 : .16))) + p.sprintV * 3, Math.min(1, dt * 12)); if (Math.abs(c.fov - this.fovV) > .02) { c.fov = this.fovV; c.updateProjectionMatrix(); }
    } else if (p.alive || this.time - this.deathT < 2.6) { this.loose = 1; c.position.copy(eye); c.quaternion.slerp(q, Math.min(1, dt * 14)); }
    else this.orbit(this.chars.find(o => o.team === p.team && o.alive && o !== p) || p);
    if (this.shake > .01) { this.shake *= Math.exp(-dt * 3.5); c.rotation.x += rand(-1, 1) * this.shake * .035; c.rotation.z += rand(-1, 1) * this.shake * .04; }
    this.post.zone(c.position, dt); const u = this.post.u; u.sat.value = lerp(u.sat.value, clamp((p.blood - 25) / 45, .15, 1), dt * 3); u.blur.value = lerp(u.blur.value, clamp((62 - p.blood) / 30, 0, 1) * .7 + (this.shake || 0) + (p.state === 'down' ? .35 : 0) + p.stagger * .3, Math.min(1, dt * 6)); u.time.value = this.time;
    this.muzzleDot = null; c.updateMatrixWorld(); const g = p.gun; if (g && p.alive && p.state === 'up') { const d = V(0, 0, -1).applyQuaternion(g.group.quaternion), m = V().copy(g.def.muzzle).applyQuaternion(g.group.quaternion).add(g.group.position), h = this.phys.cast(m, d, 60, 0xffff & ~HULL & ~charBit(p.idx)); m.addScaledVector(d, h ? h.t : 60).project(c); if (m.z < 1) this.muzzleDot = [(m.x * .5 + .5) * innerWidth, (-m.y * .5 + .5) * innerHeight]; }
  }

  loop(t) { const dt = clamp((t - this.lastF) / 1000, 0, .1); this.lastF = t; if (this.phase === 'play' || this.mode === 'backdrop' || this.net) this.update(dt); if (!document.hidden) this.draw(dt); }
  draw(dt) {
    this.phys.interpolate(clamp(this.acc / DT, 0, 1)); for (const c of this.chars) c.frame(dt); for (const i of this.items) i.visual(dt); this.camera(dt); this.shots.draw(); const live = this.phase === 'play' || this.mode === 'backdrop' || !!this.net; this.fx.frame(live ? dt : 0); this.map.frame(dt, this.time); if (this.player && live) this.hud.frame(dt);
    const c = this.cam; this.audio.listen(c.position, V(1, 0, 0).applyQuaternion(c.quaternion)); this.dome.position.copy(c.position); const f = V(0, 0, -1).applyQuaternion(c.quaternion), s = .05; const tx = Math.round((c.position.x + f.x * 12) / s) * s, tz = Math.round((c.position.z + f.z * 12) / s) * s; this.sun.target.position.set(tx, 0, tz); this.sun.position.copy(this.sun.target.position).addScaledVector(this.sunDir, 60);
    this.fx.points.material.uniforms.h.value = this.post.rt.height / (2 * Math.tan(c.fov * Math.PI / 360)); this.post.render(this.scene, c);
  }
}
const _q = Q(), _q2 = Q(), _e = new THREE.Euler(0, 0, 0, 'YXZ'), _e2 = new THREE.Euler(0, 0, 0, 'YXZ'), _v = V();

warmUp();
const game = window.game = new Game(); game.V = V; game.Item = Item; game.guns = GUNS;
document.title = TITLE; $('title').textContent = TITLE;
$('form').addEventListener('submit', e => { e.preventDefault(); $('report').hidden = true; game.begin(false); });
$('resume').addEventListener('click', () => game.begin(true)); $('leave').addEventListener('click', () => game.netLost('You left the game.')); $('rclose').addEventListener('click', () => { $('report').hidden = true; });
game.init().then(() => game.fillForm()).catch(e => { console.error(e); const l = $('load'); if (l) l.textContent = 'This browser could not start the game (WebGL 2 and WebAssembly are needed). ' + e.message; });
