// What else people carry or can call on: smoke, a mortar behind the lines, cigarettes, goggles for the dark, and the shapes of small things that go off.
import * as THREE from 'three';
import { V, Q, clamp, lerp, rand, STATIC, PROP, HULL, CHARS } from './physics.js';
import { Kit, METAL, POLY, PAINTED, CLOTH, PLAIN, GLOSS } from './mesh.js';

const UP = V(0, 1, 0), DOWN = V(0, -1, 0), _v = V(), _w = V(), _q = Q();
export const CLOUD = { life: 26, r: 4.4, grow: 3.5 }, MORTAR = { wait: 75, rounds: 6, first: 6 }, CIG = 85;

// ---- grenades and other things with a fuse ----
export const NADES = ['frag', 'smoke', 'rocket', 'slug', 'flare', 'petrol'], NADE_NAME = { petrol: 'petrol bottle', flare: 'flare', frag: 'frag grenade', smoke: 'smoke grenade', rocket: 'rocket', slug: '40 mm grenade' };
export function rocketKit(k = new Kit()) {
  k.of(PAINTED).add(new THREE.LatheGeometry([[.001, -.3], [.008, -.29], [.012, -.25], [.044, -.13], [.0462, -.1], [.044, -.06], [.02, -.02], [.0165, .02], [.0165, .26], [.02, .3], [.001, .3]].map(p => new THREE.Vector2(...p)), 22).rotateX(Math.PI / 2), '#5b6142', 0, 0, 0).of(METAL).cyl(.0464, .006, '#c9a227', 0, 0, -.1, .0464, 22).cyl(.018, .02, '#33363a', 0, 0, .03);
  for (let i = 0; i < 4; i++) { const a = i / 4 * 6.283 + .4; k.add(new THREE.BoxGeometry(.002, .03, .07), '#6a6d70', Math.sin(a) * .03, Math.cos(a) * .03, .26, 0, 0, -a); } return k.of();
}
export function nadeKit(type) {
  const k = new Kit(), lathe = (pts, c, n = 20) => k.add(new THREE.LatheGeometry(pts.map(p => new THREE.Vector2(...p)), n), c, 0, 0, 0);
  if (type === 'rocket') return rocketKit(k); if (type === 'slug') return k.of(METAL).add(new THREE.LatheGeometry([[.001, -.05], [.009, -.046], [.017, -.03], [.0195, -.008], [.0195, .03], [.001, .03]].map(p => new THREE.Vector2(...p)), 18).rotateX(Math.PI / 2), '#b58a3c', 0, 0, 0).cyl(.0198, .008, '#33363a', 0, 0, .012).of();
  if (type === 'flare') return k.of(PAINTED).cyl(.0125, .062, '#a3261b', 0, 0, 0, .0125, 18).of(METAL).cyl(.0138, .012, '#b58a3c', 0, 0, .03, .0138, 18).of();
  if (type === 'petrol') { k.of(GLOSS); lathe([[.001, -.085], [.03, -.085], [.0335, -.08], [.0335, .02], [.028, .045], [.0135, .07], [.0125, .105], [.0145, .108], [.0145, .114], [.001, .114]], '#3d5a2c', 22); k.of(CLOTH).add(new THREE.ConeGeometry(.02, .055, 8).rotateX(Math.PI), '#b7ad95', .004, .132, 0, .25, 0, .2).ycyl(.0155, .012, '#a89e86', 0, .11, 0, .0155, 10).of(PLAIN).box(.05, .035, .0012, '#c9bf9f', 0, -.03, .0332); return k.of(); }
  if (type === 'smoke') { k.of(PAINTED); lathe([[.001, -.056], [.026, -.056], [.0285, -.053], [.0285, .046], [.024, .052], [.001, .052]], '#7d8374'); k.ycyl(.0288, .014, '#d8d4c4', 0, .018, 0, .0288, 20).ycyl(.0288, .004, '#3f6e4a', 0, .006, 0, .0288, 20); for (let i = 0; i < 4; i++) { const a = i / 4 * 6.283; k.of(PLAIN).ycyl(.0035, .002, '#111', Math.cos(a) * .017, .0525, Math.sin(a) * .017, .0035, 8); } }
  else { k.of(PAINTED); lathe([[.001, -.046], [.012, -.045], [.024, -.036], [.0315, -.016], [.0328, .002], [.029, .021], [.019, .035], [.012, .039], [.001, .039]], '#464d2c', 24); k.of(METAL).ycyl(.0331, .003, '#3a4024', 0, .0015, 0, .0331, 24).of(PLAIN).ycyl(.0215, .003, '#c9a227', 0, .032, 0, .0195, 20); }
  // Fuse, lever, pin and ring are the same on both
  k.of(METAL).ycyl(.0115, .012, '#77797c', 0, .055, 0, .0115, 14).ycyl(.009, .012, '#57524a', 0, .046, 0, .009, 14).box(.013, .004, .028, '#6a6d70', 0, .063, .006).box(.012, .006, .004, '#6a6d70', 0, .059, .0215).add(new THREE.BoxGeometry(.012, .075, .0022), '#6a6d70', 0, .021, .032, .13, 0, 0).cyl(.0012, .03, '#8d9094', 0, .0555, 0, .0012, 6).add(new THREE.TorusGeometry(.0115, .0013, 6, 20), '#8d9094', .0135, .049, -.012, 0, .5, 0); return k.of();
}

// ---- the lot ----
export class Gadgets {
  constructor(game) {
    this.game = game; this.clouds = []; this.shells = []; this.wait = 0; this.call = [40, 55]; this.nvOn = false; this.nv = 0;
    const N = this.N = 260, q = new THREE.PlaneGeometry(1, 1), g = this.g = new THREE.InstancedBufferGeometry(); g.index = q.index; g.setAttribute('position', q.attributes.position); this.at = new THREE.InstancedBufferAttribute(new Float32Array(N * 4), 4); this.is = new THREE.InstancedBufferAttribute(new Float32Array(N * 3), 3); g.setAttribute('at', this.at); g.setAttribute('is', this.is); g.instanceCount = 0;
    this.u = { sun: { value: new THREE.Color() }, sky: { value: new THREE.Color() }, d: { value: V() }, t: { value: 0 }, fogC: { value: new THREE.Color() }, fogN: { value: new THREE.Vector2() } };
    this.m = new THREE.Mesh(g, new THREE.ShaderMaterial({ transparent: true, depthWrite: false, uniforms: this.u, vertexShader: `attribute vec4 at; attribute vec3 is; varying vec2 q; varying float a,s,z,y; void main(){ q=position.xy*2.; a=is.x; s=is.y; vec4 c=viewMatrix*vec4(at.xyz,1.); c.xy+=position.xy*at.w*2.; c.z+=at.w*.35; z=-c.z; y=(at.y+(position.x*viewMatrix[1][0]+position.y*viewMatrix[1][1])*at.w*2.-is.z); gl_Position=projectionMatrix*c; }`,
      fragmentShader: `varying vec2 q; varying float a,s,z,y; uniform vec3 sun,sky,d,fogC; uniform vec2 fogN; uniform float t; float h(vec2 p){return fract(sin(dot(floor(p),vec2(12.9,78.2)))*43758.5);} float n(vec2 p){vec2 f=fract(p);f=f*f*(3.-2.*f);return mix(mix(h(p),h(p+vec2(1,0)),f.x),mix(h(p+vec2(0,1)),h(p+1.),f.x),f.y);}
      void main(){ float r=length(q); if(r>1.) discard; vec2 p=mat2(cos(s),-sin(s),sin(s),cos(s))*q*1.7+s*9.; float w=n(p+t*.12)*.55+n(p*2.1-t*.1)*.3+n(p*4.3)*.15; float k=smoothstep(1.,.25,r+(w-.5)*.75)*a; k*=smoothstep(.1,1.4,z)*smoothstep(-.02,.55,y); if(k<.01) discard;
        vec3 N=normalize(vec3(q+(w-.5)*.8,sqrt(max(0.,1.-r*r))+.25)), L=normalize((viewMatrix*vec4(d,0.)).xyz); float l=clamp(dot(N,L)*.55+.45,0.,1.); vec3 c=(sky*(.55+.45*q.y*.6)+sun*l*.24)*(.72+w*.35); c=mix(c,fogC,smoothstep(fogN.x,fogN.y,z)); gl_FragColor=vec4(c,k);
        #include <tonemapping_fragment>
        #include <colorspace_fragment>
      }` })); this.m.frustumCulled = false; this.m.renderOrder = 4; game.scene.add(this.m);
    this.bomb = new THREE.Mesh(new Kit().of(METAL).add(new THREE.LatheGeometry([[.001, -.2], [.01, -.19], [.04, -.06], [.041, 0], [.02, .12], [.02, .2], [.04, .2], [.04, .26], [.001, .26]].map(p => new THREE.Vector2(...p)), 12).rotateX(Math.PI / 2), '#33363a', 0, 0, 0).geo(), new THREE.MeshStandardMaterial({ vertexColors: true, roughness: .6 })); this.bombs = [0, 1, 2, 3].map(() => { const m = this.bomb.clone(); m.visible = false; game.scene.add(m); return m; });
    const k = new Kit(); k.of(CLOTH).cyl(.0039, .058, '#e9e6da', 0, 0, -.04, .0039, 12).cyl(.004, .02, '#c08a4a', 0, 0, .0, .004, 12).of(PLAIN).cyl(.0037, .006, '#6d6a66', 0, 0, -.07, .0037, 12); this.cigG = k.of().geo(); this.cigM = new THREE.MeshStandardMaterial({ vertexColors: true, roughness: .9 }); this.tipG = new THREE.SphereGeometry(.0037, 8, 6);
  }
  clear() { this.clouds.length = 0; this.shells.length = 0; this.wait = 0; this.call = [rand(35, 60), rand(35, 60)]; this.smokes = 2; for (const b of this.bombs) b.visible = false; }

  // ---- smoke ----
  puffOut(at, told) {
    const G = this.game; if (!told) G.net?.ev('smoke', +at.x.toFixed(2), +at.y.toFixed(2), +at.z.toFixed(2)); G.audio.at('hiss', at, 1.1); if (this.clouds.length > 4) this.clouds.shift(); const P = [], h = G.phys.cast(_v.copy(at).setY(at.y + .3), UP, 5, STATIC), top = h ? Math.min(2.6, h.t) : 2.8;
    for (let i = 0; i < 50; i++) { const a = rand(6.283), r = Math.sqrt(Math.random()) * CLOUD.r, y = rand(.1, top) * (1 - (r / CLOUD.r) ** 2 * .55); let x = Math.cos(a) * r, z = Math.sin(a) * r; const w = G.phys.cast(_v.set(at.x, at.y + .5, at.z), _w.set(Math.cos(a), 0, Math.sin(a)), r, STATIC); if (w) { x = Math.cos(a) * Math.max(0, w.t - .4); z = Math.sin(a) * Math.max(0, w.t - .4); } P.push([x, y, z, rand(1.1, 1.9), rand(6.28), rand(.0, .35)]); }
    this.clouds.push({ p: V(at.x, at.y, at.z), t: 0, P });
  }
  thick(c) { return clamp(c.t / CLOUD.grow, 0, 1) * clamp((CLOUD.life - c.t) / 6, 0, 1); }
  // Can nobody see from a to b because of it?
  blocks(a, b) { for (const c of this.clouds) { const k = this.thick(c); if (k < .45) continue; const dx = b.x - a.x, dy = b.y - a.y, dz = b.z - a.z, L = dx * dx + dy * dy + dz * dz, cy = c.p.y + 1.1, t = clamp(((c.p.x - a.x) * dx + (cy - a.y) * dy + (c.p.z - a.z) * dz) / (L || 1), 0, 1), r = CLOUD.r * k * .82; const x = a.x + dx * t - c.p.x, y = (a.y + dy * t - cy) * 1.5, z = a.z + dz * t - c.p.z; if (x * x + y * y + z * z < r * r) return true; } return false; }

  // ---- mortar: rounds from the camp behind, some seconds after you ask ----
  mortar() {
    const G = this.game, p = G.player; if (!G.war && G.mode !== 'yard') return p.say('No mortar behind you here'); if (this.wait > 0) return p.say(`The mortar is ready in ${Math.ceil(this.wait)} seconds`); if (!p.conscious || p.surrender || p.cuffed) return;
    const o = G.cam.position, f = V(0, 0, -1).applyQuaternion(G.cam.quaternion), h = G.phys.cast(V().copy(o).addScaledVector(f, .4), f, 300, STATIC | PROP); if (!h) return p.say('Look at the ground you want hit'); const at = V().copy(o).addScaledVector(f, h.t + .4), d = Math.hypot(at.x - p.eye.x, at.z - p.eye.z); if (d < 16) return p.say('Too close. Pick somewhere further away'); this.wait = MORTAR.wait; this.barrage(p, at, G.war ? 5 : 3.4); G.voice(p, 'shout'); p.say(`Six rounds on the way, ${Math.round(d)} m out. Keep your head down`, 3.5);
  }
  barrage(by, at, spread, n = MORTAR.rounds) {
    const G = this.game, side = by.team === 1 ? 1 : -1, home = G.war ? V(side * (G.map.L.camp + 11), 4, 0) : V(at.x + side * 60, 4, at.z); for (let i = 0; i < n; i++) { const a = rand(6.283), r = spread * Math.sqrt(Math.random()) * (i ? 1 : 1.5); this.shells.push({ by, at: V(at.x + Math.cos(a) * r, at.y, at.z + Math.sin(a) * r), t: MORTAR.first + i * rand(.75, 1.15), fired: false, from: home, spin: rand(6), side }); }
    G.net?.ev('mortar', side > 0 ? 1 : 0, +at.x.toFixed(1), +at.y.toFixed(1), +at.z.toFixed(1), n);
  }
  told(side, at, n) { const home = V(side * ((G => G.war ? G.map.L.camp + 11 : 150)(this.game)), 4, 0); for (let i = 0; i < clamp(n | 0, 0, 8); i++) this.shells.push({ ghost: true, at, t: MORTAR.first + i * .95, from: home, side }); }
  // Is one about to land here? For people who would rather not be there
  danger(p) { const f = this.game.fire.danger(p); if (f) return f; for (const s of this.shells) if (s.t < 1.9) { const d = Math.hypot(s.at.x - p.x, s.at.z - p.z); if (d < 9) return [(p.x - s.at.x) / (d || 1), (p.z - s.at.z) / (d || 1)]; } return null; }
  // Bots on either side ask for it too, now and then, on people who stay in one place far from their own
  ask(dt) {
    const G = this.game; if (!G.war || G.over || G.net && !G.net.host || G.battle.pool.some(n => n <= 0)) return; for (const t of [0, 1]) { if ((this.call[t] -= dt) > 0) continue; this.call[t] = rand(5, 9); if (G.modeT < 30) continue; const own = G.chars.filter(c => c.team === t && c.alive && !c.surrender), eyes = own.filter(c => c.bot?.target?.alive && c.conscious); if (!eyes.length) continue; const b = eyes[Math.random() * eyes.length | 0], o = b.bot.target, at = o.pos(); if (o.vel.length() > 2 || own.some(c => c.pos().distanceTo(at) < 24)) continue; this.call[t] = rand(80, 140); this.barrage(b, V(at.x, at.y, at.z), 7.5, 4); G.voice(b, 'contact'); }
  }

  // ---- cigarettes ----
  smoke(c, on = !c.cig, told) {
    const G = this.game; if (on === !!c.cig) return; if (!told && !c.remote) G.net?.ev('cig', c.idx, on ? 1 : 0);
    if (!on) { const m = c.cig.m; m.removeFromParent(); const p = m.getWorldPosition(V()); if (c.cig.lit) G.fx.particle(p, V().copy(c.flat).multiplyScalar(1.6).add({ x: 0, y: .6, z: 0 }), .012, .008, 1.1, '#ff7a30', 1, .3, -7); c.cig = null; return; }
    const m = new THREE.Mesh(this.cigG, this.cigM), tip = new THREE.Mesh(this.tipG, new THREE.MeshBasicMaterial({ color: '#ff5a1a', toneMapped: false })), s = c.parts.head.sc || V(1, 1, 1); tip.position.z = -.0725; tip.scale.set(1, 1, .7); tip.visible = false; m.add(tip); m.position.set(.013 * s.x, -.0545 * s.y, -.098 * s.z); m.rotation.set(-.12, -.22, 0); c.parts.head.mesh.add(m);
    const o = c.gun ? c.offHand() : 'R', free = c.handOk(o) && !c.hands[o].item && !c.hands[o].grab; c.cig = { m, tip, t: 0, lit: false, glow: 0, hand: free && !c.remote ? o : null, handT: 1.5, next: 1.5, out: 0 }; G.audio.at('cloth', c.eye, .4);
  }
  key() { const p = this.game.player; if (!p.conscious) return; if (p.cig) return this.smoke(p, false); if (p.acts.length || p.aid || p.brace?.hand || p.state !== 'up') return p.say('Not now'); this.smoke(p, true); }
  mouth(c, o = V()) { const m = c.cig.m; return m.getWorldPosition(o); }
  puff(c, dt) {
    const C = c.cig, G = this.game, fx = G.fx; C.t += dt; if (!c.alive || !c.parts.head.attached || C.t > CIG + (c.remote ? 8 : 0) || !c.remote && (c.surrender || !c.conscious || c.state === 'down' && !c.isPlayer)) return this.smoke(c, false, c.remote); const at = this.mouth(c, _v), out = _w.set(0, 0, -1).applyQuaternion(c.parts.head.mesh.quaternion), busy = c.adsV > .3 || c.sprintV > .4 || G.time - (c.lastShot ?? -9) < 1.5 || c.acts.length || c.aid || c.brace?.hand;
    C.m.layers.set(0); C.tip.layers.set(0); C.m.scale.z = lerp(1, .52, clamp(C.t / CIG, 0, 1));
    if (!C.lit) { if (C.t > .55 && !C.click) { C.click = true; G.audio.at('lighter', at, .9); } if (C.click && C.t < 1.3) { _v.addScaledVector(out, .078); if (Math.random() < dt * 40) fx.particle(_v, V(0, .12, 0), .009, .004, .09, '#ffb54a', 1, 0, 1); } if (C.t > 1.2) { C.lit = true; C.tip.visible = true; C.drag = .8; C.next = C.t + rand(4, 6); } }
    else {
      if (C.t > C.next && !busy) { C.next = C.t + rand(6, 11); C.drag = 1.1; const o = c.gun ? c.offHand() : 'R'; if (!c.remote && c.handOk(o) && !c.hands[o].item && !c.hands[o].grab && !c.hands[o].reaching) { C.hand = o; C.handT = 1.35; } }
      if (C.drag > 0) { C.drag -= dt; if (C.drag <= 0) { C.out = 1.3; this.calm(c); } } if (C.out > 0) { C.out -= dt; if (Math.random() < dt * 26) { _v.copy(at).addScaledVector(out, .02); _v.y -= .004; fx.particle(_v, V().copy(out).multiplyScalar(rand(.5, .9)).add({ x: rand(-.08, .08), y: rand(-.12, .04), z: rand(-.08, .08) }).add(c.vel), .02, rand(.18, .32), rand(1.1, 1.9), '#b9bcbe', .17, 2.2, .1); } }
      else if (Math.random() < dt * 7) { _v.copy(at).addScaledVector(out, .07 * C.m.scale.z); fx.particle(_v, V(rand(-.02, .02), .16, rand(-.02, .02)).addScaledVector(c.vel, .6), .006, rand(.03, .06), rand(.9, 1.5), '#c3c6c8', .16, .6, .05); }
    }
    C.glow = lerp(C.glow, C.drag > 0 ? 1 : .35 + Math.sin(C.t * 2.3) * .1, Math.min(1, dt * 5)); C.tip.material.color.setRGB(.9 + C.glow * 2.2, .16 + C.glow * .55, .03 + C.glow * .06); if (C.handT > 0) { C.handT -= dt; if (C.handT <= 0 || busy && C.lit) C.hand = null; }
  }
  // It does settle the nerves, and does the lungs no good at all
  calm(c) { if (c.remote) return; const B = c.body; c.supp *= .55; c.fearOf = (c.fearOf || 0) * .5; c.settled = 24; B.adren *= .7; B.pain = Math.max(0, B.pain - .05); B.o2 = Math.max(60, B.o2 - .8); const O = B.organs; if (Math.min(O.lungR, O.lungL, O.trachea) < .8 || Math.random() < .05) { c.cough(); this.game.net?.ev('cough', c.idx); } }

  // ---- goggles ----
  goggles() { const p = this.game.player; if (!p?.conscious) return; this.nvOn = !this.nvOn; this.game.audio.at('dry', p.eye, .5); this.game.audio.at('ui', p.eye, .35); if (this.nvOn && !this.game.dark) p.say('Goggles on. They are made for the night', 2); }

  // ---- every frame ----
  update(dt) {
    const G = this.game; if (this.wait > 0 && (this.wait -= dt) <= 0 && G.player?.alive && G.war) G.hud.toast('The mortar is ready again. M'); this.ask(dt); if (!G.player?.alive) this.nvOn = false;
    for (let i = this.shells.length - 1; i >= 0; i--) {
      const s = this.shells[i]; s.t -= dt; if (!s.fired && s.t < 4.6) { s.fired = true; G.audio.at('mortar', s.from, 1.4); } if (!s.sung && s.t < 1.5) { s.sung = true; if (!s.ghost) { const h = G.phys.cast(_v.set(s.at.x, s.at.y + 45, s.at.z), DOWN, 90, STATIC | PROP); if (h) s.at.y = s.at.y + 45 - h.t + .1; } G.audio.at('incoming', s.at, 2.4); if (G.player?.alive && G.player.eye.distanceTo(s.at) < 14) { G.hud.toast('Incoming!', 1.4); } }
      if (s.t <= 0) { this.shells.splice(i, 1); if (!s.ghost) { G.net?.ev('boom', +s.at.x.toFixed(2), +s.at.y.toFixed(2), +s.at.z.toFixed(2), s.by?.idx ?? -1, 1.3); G.boomAt(s.at, G.chars.includes(s.by) ? s.by : null, 1.3); } }
    }
    for (let i = this.clouds.length - 1; i >= 0; i--) { const c = this.clouds[i]; const A = G.air, S = A.speed; c.t += dt * (1 + Math.max(0, S - 2) * .07); c.dx = (c.dx || 0) - dt; if (c.dx <= 0) { c.dx = 1; const w = _w.set(A.x, 0, A.z).normalize(); c.held = !!G.phys.cast(_v.copy(c.p).setY(c.p.y + 1.2), w, CLOUD.r * .6, STATIC); } if (!c.held) { const k = A.share(1.4) * .55 * dt; c.p.x += A.x * k; c.p.z += A.z * k; } if (c.t > CLOUD.life) this.clouds.splice(i, 1); }
    for (const c of G.chars) { if (c.cig) this.puff(c, dt); if (c.settled > 0) c.settled -= dt; }
  }
  draw(dt) {
    const G = this.game, u = this.u, cam = G.cam.position; this.nv = lerp(this.nv, this.nvOn && !G.fpv ? 1 : 0, Math.min(1, dt * 9)); G.post.u.nv.value = this.nv < .02 ? 0 : this.nv;
    let k = 0; for (const s of this.shells) if (s.t < .55 && k < 4 && !s.ghost) { const m = this.bombs[k++]; m.visible = true; m.position.set(s.at.x - s.side * -s.t * 22, s.at.y + s.t * 78, s.at.z); m.lookAt(s.at.x + (s.at.x - m.position.x), s.at.y - 60, s.at.z); m.rotateY(Math.PI); } for (; k < 4; k++) this.bombs[k].visible = false;
    const L = []; for (const c of this.clouds) { const g = clamp(c.t / CLOUD.grow, 0, 1), e = 1 - (1 - g) ** 2.4, f = this.thick(c); for (const p of c.P) { const w = clamp((c.t - p[5] * 5) / 1.2, 0, 1); if (!w) continue; const x = c.p.x + p[0] * e, y = c.p.y + p[1] * (.35 + e * .65) + Math.sin(c.t * .5 + p[4]) * .12, z = c.p.z + p[2] * e; L.push([x, y, z, p[3] * (.45 + e * .7), .62 * f * w, p[4] + c.t * .03, (x - cam.x) ** 2 + (y - cam.y) ** 2 + (z - cam.z) ** 2, c.p.y - .1]); } }
    this.m.visible = L.length > 0; if (!L.length) return; L.sort((a, b) => b[6] - a[6]); const n = Math.min(this.N, L.length); for (let i = 0; i < n; i++) { const o = L[L.length - n + i]; this.at.setXYZW(i, o[0], o[1], o[2], o[3]); this.is.setXYZ(i, o[4], o[5], o[7]); } this.at.needsUpdate = this.is.needsUpdate = true; this.g.instanceCount = n;
    u.t.value = G.time; u.d.value.copy(G.sunDir); u.sun.value.copy(G.sun.color).multiplyScalar(G.sun.intensity); u.sky.value.copy(G.hemi.color).multiplyScalar(G.hemi.intensity * .2); u.fogC.value.copy(G.scene.fog.color); u.fogN.value.set(G.scene.fog.near, G.scene.fog.far);
  }
}
