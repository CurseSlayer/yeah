// Fire: petrol from a broken bottle or from the flamethrower, people it catches, and the trip mines, because they burn in the same file of
// things you should not stand in. Rain and rivers put it out, the wind leans on it, and rolling on the ground helps.
import * as THREE from 'three';
import { V, Q, clamp, rand, STATIC, PROP, HULL } from './physics.js';
import { Kit, METAL, PAINTED, PLAIN } from './mesh.js';
import { mark } from './soak.js';

const _v = V(), _w = V(), DOWN = { x: 0, y: -1, z: 0 }, MAX = 46, FL = 260, HOT = ['#ffd27a', '#ff9a3a', '#ff6a1e', '#ffb54d'];
const hot = () => HOT[Math.random() * 4 | 0];
export class Fire {
  constructor(game) { this.game = game; this.spots = []; this.jets = []; this.mines = []; this.t = 0; this.mineN = 0; this.light = new THREE.PointLight('#ff8a3a', 0, 15, 1.5); game.scene.add(this.light);
    const q = new THREE.PlaneGeometry(1, 1).translate(0, .5, 0), g = this.g = new THREE.InstancedBufferGeometry(); g.index = q.index; g.setAttribute('position', q.attributes.position); this.A = new THREE.InstancedBufferAttribute(new Float32Array(FL * 4), 4); this.B = new THREE.InstancedBufferAttribute(new Float32Array(FL * 4), 4); g.setAttribute('at', this.A); g.setAttribute('is', this.B); g.instanceCount = 0; this.tt = { value: 0 }; this.wd = { value: new THREE.Vector2() };
    // tongues of flame: a card that always stands upright, with noise running up it. round: a ball of burning petrol in the air
    this.m = new THREE.Mesh(g, new THREE.ShaderMaterial({ transparent: true, depthWrite: false, blending: THREE.AdditiveBlending, uniforms: { t: this.tt, w: this.wd }, vertexShader: 'attribute vec4 at,is; uniform vec2 w; varying vec2 q; varying float s,a,o; void main(){ q=vec2(position.x*2.,position.y); s=is.x; a=is.y; o=is.w; vec3 p=at.xyz, r=normalize(vec3(viewMatrix[0][0],0.,viewMatrix[2][0])); p+=r*position.x*at.w; p.y+=position.y*is.z-(o>.5?is.z*.5:0.); if(o<.5) p.xz+=w*position.y*position.y*is.z; gl_Position=projectionMatrix*viewMatrix*vec4(p,1.); }',
      fragmentShader: `uniform float t; varying vec2 q; varying float s,a,o; float h(vec2 p){ return fract(sin(dot(floor(p),vec2(12.9,78.2)))*43758.5); } float n(vec2 p){ vec2 f=fract(p); f=f*f*(3.-2.*f); return mix(mix(h(p),h(p+vec2(1,0)),f.x),mix(h(p+vec2(0,1)),h(p+1.),f.x),f.y); }
      void main(){ vec2 p=vec2(q.x*1.5+s*17.,q.y*2.4-t*(1.7+fract(s)*.8)+s*5.); float w=n(p*1.3)*.55+n(p*2.9)*.3+n(p*6.1)*.15, k;
        if(o>.5){ float r=length(vec2(q.x,q.y*2.-1.)); k=smoothstep(.95,.1,r+(w-.45)*.9); } else { float x=q.x+(w-.5)*.9*q.y; k=(1.-q.y)*1.25-abs(x)*(1.05+q.y*.9)+(w-.5)*1.5*(.25+q.y); k=smoothstep(.0,.6,k)*smoothstep(0.,.07,q.y); }
        k*=a; if(k<.01) discard; vec3 c=mix(vec3(.75,.09,.01),vec3(1.,.42,.06),smoothstep(.05,.5,k)); c=mix(c,vec3(1.,.83,.42),smoothstep(.5,1.,k)); gl_FragColor=vec4(c*k*1.5,k); }` })); this.m.frustumCulled = false; this.m.renderOrder = 5; game.scene.add(this.m); this.beamM = new THREE.LineBasicMaterial({ color: '#ff3020', transparent: true, opacity: .32, depthWrite: false }); }
  clear() { this.spots.length = this.jets.length = 0; this.light.intensity = 0; for (const m of [...this.mines]) this.lift(m); this.mineLeft = 2; this.bottles = 2; }

  // ---- what burns on the ground ----
  lay(p, r, life, by, n) { const old = this.spots.find(s => s.p.distanceToSquared(p) < .2 * r * r); if (old) { old.life = Math.max(old.life, old.t + life); old.r = Math.max(old.r, r); return; } if (this.spots.length >= MAX) this.spots.shift(); this.spots.push({ p: V(p.x, p.y, p.z), n: n || V(0, 1, 0), r, life: life * rand(.8, 1.2), t: 0, by, e: rand(0, .1) }); this.game.fx.scorch?.(p); }
  burst(at, by, told) { // a bottle breaks: one pool, and splashes round it
    const G = this.game; G.audio.at('glass', at, .9); G.audio.at('hiss', at, 1.2); if (!told) G.net?.ev('petrol', +at.x.toFixed(2), +at.y.toFixed(2), +at.z.toFixed(2), by?.idx ?? -1); G.eyes.flash(at, .5);
    for (let i = 0; i < 12; i++) { const a = rand(6.283), d = i ? Math.sqrt(Math.random()) * 2.3 : 0; _v.set(Math.cos(a), 0, Math.sin(a)); const o = V(at.x, at.y + .25, at.z), w = d ? G.phys.cast(o, _v, d, STATIC) : null; o.addScaledVector(_v, w ? Math.max(0, w.t - .1) : d); const h = G.phys.cast(o, DOWN, 3, STATIC | PROP); if (h) this.lay(V(o.x, o.y - h.t + .02, o.z), rand(.55, .9), rand(11, 17), by, h.n); }
    for (const c of G.chars) if (!c.remote && c.alive && c.pos().distanceTo(at) < 2.1) this.light1(c, .9, by);
    for (let i = 0; i < 26; i++) G.fx.particle(at, V(rand(-3, 3), rand(.5, 4), rand(-3, 3)), .3, rand(.5, 1), rand(.25, .6), hot(), .9, 2.5, 1);
  }
  // ---- the flamethrower ----
  jet(c, from, dir, ghost) { const G = this.game; for (let i = 0; i < 3; i++) { const v = V(dir.x, dir.y, dir.z).multiplyScalar(rand(17.5, 20.5)).add({ x: rand(-.6, .6), y: rand(-.4, .7), z: rand(-.6, .6) }); this.jets.push({ p: V(from.x, from.y, from.z).addScaledVector(v, i * .018), v, t: i * .018, by: c, ghost: ghost || i > 0 }); } if (G.time - (c.hissT || -9) > .35) { c.hissT = G.time; G.audio.at('hiss', from, .8, { rate: rand(.75, .9) }); } }

  // ---- people ----
  light1(c, k, by) { if (!c.alive || c.immortal && !c.isPlayer && !c.bot || c.ride?.v.T.closed || c.wet > .35) return; if (!(c.fire > 0)) { this.game.voice(c, 'pain'); c.say('You are on fire. Go limp and roll, or find water', 3); } c.fire = Math.min(1, Math.max(c.fire || 0, k)); if (by) { c.fireBy = by; c.dmgBy = by; c.dmgAt = this.game.time; } }
  burn(c, dt) {
    const G = this.game, wet = c.wet > .25; if (wet || c.ride) { c.fire = 0; if (wet) { G.audio.at('hiss', c.eye, .7, { rate: 1.3 }); G.fx.particle(c.eye, V(0, 1, 0), .3, 1, 1.4, '#d8dcdc', .5, 1, .3); } return; }
    const down = c.state === 'down', roll = down && c.vel.length() > .35; c.fire -= dt * (c.inRain ? .34 : .085) * (roll ? 5 : down ? 2.4 : 1); const on = c.list.filter(p => p.attached), p = on[Math.random() * on.length | 0];
    if (Math.random() < dt * 34 * c.fire) { _v.copy(p.p).add({ x: rand(-.1, .1), y: rand(-.05, .12), z: rand(-.1, .1) }); G.fx.particle(_v, V(c.vel.x * .4 + G.air.x * .1, rand(.6, 1.6), c.vel.z * .4 + G.air.z * .1), rand(.07, .13), rand(.16, .3), rand(.22, .5), hot(), .8, 1, 1.5); if (Math.random() < .2) G.fx.particle(_v, V(0, 1.3, 0), .12, .6, 1.6, '#2b2723', .35, .8, .2); }
    if (c.remote || !c.alive) return; if ((c.burnT = (c.burnT || 0) - dt) > 0) return; c.burnT = .2; const z = p.zone; c.hurt(z, 1.15 * c.fire, c.fireBy); c.body.pain = Math.min(2, c.body.pain + .05); c.body.scald = Math.min(1, (c.body.scald || 0) + .0085 * c.fire); // burnt skin lets water out and never stops hurting
    if (G.gore) mark(c, p, _v.copy(p.p).add({ x: rand(-.08, .08), y: rand(-.08, .08), z: rand(-.08, .08) }), .12, .8, 2, false); c.flinch?.(.3); if (Math.random() < .06) G.voice(c, 'pain'); if (c.bot && !down) { if (c.gun && Math.random() < .05) c.drop(c.gun.hand); if (Math.random() < .07) c.fall(2.6); }
  }
  // Which way to run from it
  danger(p) { let b = null, bd = 9; for (const s of this.spots) { const d = Math.hypot(s.p.x - p.x, s.p.z - p.z) - s.r; if (d < 1.1 && d < bd && Math.abs(s.p.y - p.y) < 2) { bd = d; b = s; } } if (!b) return null; const x = p.x - b.p.x, z = p.z - b.p.z, l = Math.hypot(x, z) || 1; return [x / l, z / l]; }

  // ---- trip mines: a thin red light, and whoever walks through it ----
  place(p) {
    const G = this.game; if (!this.mineLeft && !G.endless) return p.say('No trip mines left'); if (!p.conscious || p.acts.length) return; const d = V(0, 0, -1).applyQuaternion(G.cam.quaternion), h = G.phys.cast(p.eye, d, 2.1, STATIC); if (!h) return p.say('Get closer to a wall, a door frame or the ground');
    const at = V().copy(p.eye).addScaledVector(d, h.t), n = V(h.n.x, h.n.y, h.n.z); if (n.y > .6) { n.set(-p.flat.z, .0, p.flat.x).normalize(); at.y += .09; } if (!G.endless) this.mineLeft--; this.set(at, n, p); G.net?.ev('mine', +at.x.toFixed(2), +at.y.toFixed(2), +at.z.toFixed(2), +n.x.toFixed(2), +n.y.toFixed(2), +n.z.toFixed(2), p.idx); G.audio.at('magin', at, .8); p.say('Armed in two seconds. Do not walk through the light', 2.4);
  }
  set(at, n, by) {
    const G = this.game, k = new Kit().of(PAINTED).box(.085, .13, .034, '#4b5138', 0, 0, .017).of(METAL).cyl(.011, .012, '#33363a', 0, .034, .037, .011, 14).of(PLAIN).cyl(.0065, .002, '#ff3020', 0, .034, .0435, .0065, 10).of(METAL).box(.05, .003, .004, '#8d9094', 0, -.03, .035).of(), m = new THREE.Mesh(k.geo(), this.mat ||= new THREE.MeshStandardMaterial({ vertexColors: true, roughness: .7 })); m.castShadow = true; m.position.copy(at); m.quaternion.setFromUnitVectors(V(0, 0, 1), n);
    const from = V().copy(at).addScaledVector(n, .045).add({ x: 0, y: .03, z: 0 }), h = G.phys.cast(from, n, 6, STATIC), len = h ? h.t : 6, line = new THREE.Line(new THREE.BufferGeometry().setFromPoints([from, V().copy(from).addScaledVector(n, len)]), this.beamM); line.frustumCulled = false; G.scene.add(m, line); const o = { m, line, from, n: V().copy(n), len, by, t: 0 }; this.mines.push(o); return o;
  }
  lift(o) { const i = this.mines.indexOf(o); if (i >= 0) this.mines.splice(i, 1); this.game.scene.remove(o.m, o.line); o.m.geometry.dispose(); o.line.geometry.dispose(); }
  spring(o) { const G = this.game, at = V().copy(o.from), by = o.by; this.lift(o); G.net?.ev('unmine', +at.x.toFixed(2), +at.y.toFixed(2), +at.z.toFixed(2)); G.net?.ev('boom', +at.x.toFixed(2), +at.y.toFixed(2), +at.z.toFixed(2), by?.idx ?? -1, .95); G.boomAt(at, by, .95); }
  gone(at) { const o = this.mines.find(m => m.from.distanceTo(at) < .15); if (o) this.lift(o); }
  near(at, r, by) { for (const o of [...this.mines]) if (this.mines.includes(o) && !o.by?.remote && o.from.distanceTo(at) < r) { o.t = -99; setTimeout(() => this.mines.includes(o) && this.spring(o), 90); } }

  draw(dt) {
    const G = this.game, A = this.A.array, B = this.B.array; this.tt.value += dt; this.wd.value.set(G.air.x, G.air.z).multiplyScalar(.045); let c = 0; const put = (x, y, z, w, hh, s, a, o) => { if (c >= FL) return; A.set([x, y, z, w], c * 4); B.set([s, a, hh, o], c++ * 4); };
    for (const s of this.spots) { const k = clamp(s.t / .5, 0, 1) * clamp((s.life - s.t) / 2.5, 0, 1); for (let i = 0; i < 3; i++) { const a = s.p.x * 7 + i * 2.1, r = s.r * (i ? .5 : .1); put(s.p.x + Math.cos(a) * r, s.p.y - .03, s.p.z + Math.sin(a) * r, s.r * (1.5 + .25 * Math.sin(a * 3)) * (.5 + k * .5), (.75 + .45 * Math.abs(Math.sin(a * 5))) * (.3 + .7 * k), (a * .37) % 1 + i, .9 * Math.min(1, k * 1.5), 0); } }
    for (const ch of G.chars) if (ch.fire > .03) for (const n of ['chest', 'pelvis', 'uarmR', 'uarmL', 'thighR', 'thighL', 'head']) { const p = ch.parts[n]; if (p.attached) put(p.p.x, p.p.y - .12, p.p.z, .34, .5 * (.5 + .5 * ch.fire), (p.mass * 7 + ch.idx * .31) % 3, .75 * Math.min(1, ch.fire * 2), 0); }
    for (const j of this.jets) { const w = .07 + j.t * .75; put(j.p.x, j.p.y, j.p.z, w, w, (j.v.x * 3.1) % 1 + j.t, clamp(1.1 - j.t * .5, 0, 1), 1); }
    this.g.instanceCount = c; this.m.visible = c > 0; if (c) { this.A.needsUpdate = this.B.needsUpdate = true; }
  }

  // ---- every frame ----
  update(dt) {
    const G = this.game, cam = G.cam.position; this.t -= dt; const look = this.t < 0; if (look) this.t = .12; let best = 0, bp = null;
    for (let i = this.jets.length - 1; i >= 0; i--) {
      const j = this.jets[i], l = j.v.length() * dt; j.t += dt; const d = _v.copy(j.v).normalize(), h = G.phys.cast(j.p, d, l, 0xffff & ~HULL & ~(j.by?.bit || 0)); if (Math.random() < .25) G.fx.particle(j.p, V(j.v.x * .2, 1, j.v.z * .2), .1 + j.t * .3, .5 + j.t * .6, rand(.5, 1.1), '#2b2622', .3, 1, .4);
      if (h) { const at = V().copy(j.p).addScaledVector(d, h.t), who = h.meta.char; if (who) { if (!who.remote && !j.ghost) this.light1(who, 1, j.by); else if (who.remote && !j.ghost) G.net?.ev('alight', who.idx, j.by?.idx ?? -1); } else if (h.meta.kind === 'glass') h.meta.break?.(at, d); else { const g = h.n.y > .5 ? { at, n: h.n } : (() => { const o = V().copy(at).addScaledVector(h.n, .15), q = G.phys.cast(o, DOWN, 2.5, STATIC); return q && { at: V(o.x, o.y - q.t, o.z), n: q.n }; })(); if (g && Math.random() < .5) this.lay(g.at, rand(.4, .65), rand(5, 9), j.by, g.n); } this.jets.splice(i, 1); continue; }
      j.p.addScaledVector(j.v, dt); j.v.multiplyScalar(Math.exp(-dt * .55)); j.v.y -= 9 * dt; j.v.x += (G.air.x - j.v.x) * dt * .12; j.v.z += (G.air.z - j.v.z) * dt * .12; if (j.t > 1.9) this.jets.splice(i, 1);
    }
    for (let i = this.spots.length - 1; i >= 0; i--) {
      const s = this.spots[i]; s.out ??= !G.phys.cast(_v.copy(s.p).setY(s.p.y + .2), { x: 0, y: 1, z: 0 }, 25, STATIC); s.t += dt * (G.wet && s.out ? 3 : 1); if (s.t > s.life || G.map.deep?.(s.p.x, s.p.y, s.p.z) > .1) { this.spots.splice(i, 1); continue; }
      const k = clamp(s.t / .5, 0, 1) * clamp((s.life - s.t) / 2.5, .15, 1), d = s.p.distanceTo(cam); if (d < 70 && (s.e -= dt) < 0) { s.e = (d > 25 ? .2 : .075) + this.spots.length * .0022; const a = rand(6.283), r = Math.sqrt(Math.random()) * s.r, q = V(s.p.x + Math.cos(a) * r, s.p.y + .05, s.p.z + Math.sin(a) * r), A = G.air; G.fx.particle(q, V(A.x * .12, rand(.7, 1.9) * k, A.z * .12), .16 * k + .05, rand(.3, .55) * k, rand(.3, .65), hot(), .75, .8, 1.3); if (Math.random() < .13) G.fx.particle(q.setY(q.y + .7), V(A.x * .3, 1.4, A.z * .3), .25, rand(.9, 1.6), rand(1.8, 3), '#27231f', .3, .6, .25); }
      const w = k * s.r * 30 / (6 + d); if (w > best) { best = w; bp = s.p; } if (look) for (const c of G.chars) { if (c.remote || !c.alive || (c.fire || 0) > .75) continue; for (const n of ['footR', 'footL', 'pelvis', 'chest']) { const o = c.parts[n].p; if (Math.abs(o.y - s.p.y - .25) < .6 && (o.x - s.p.x) ** 2 + (o.z - s.p.z) ** 2 < (s.r + .08) ** 2) { this.light1(c, .55, s.by); break; } } }
    }
    for (const c of G.chars) if (c.fire > 0) { this.burn(c, dt); if (c.fire > 0) { const w = 24 * c.fire / (4 + c.eye.distanceTo(cam)); if (w > best) { best = w; bp = c.parts.chest.p; } } }
    if (bp) { this.light.position.set(bp.x, bp.y + .9, bp.z); this.light.intensity = Math.min(34, 16 + this.spots.length * 1.5) * (.82 + .18 * Math.sin(G.time * 23) * Math.sin(G.time * 9.1)); } else this.light.intensity = 0;
    this.draw(dt); for (const o of [...this.mines]) { o.t += dt; o.line.visible = o.t > 2 || Math.sin(o.t * 30) > 0; if (o.t < 2 || o.by?.remote) continue; const h = G.phys.cast(o.from, o.n, o.len, 0xffff & ~HULL & ~STATIC), c = h?.meta.char; if (c && c.alive && c !== o.by && (G.mode === 'yard' || !o.by || G.foes(c, o.by))) this.spring(o); }
  }
}
