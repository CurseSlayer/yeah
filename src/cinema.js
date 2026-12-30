// Slow motion, the bullets you can then see, and the camera that rides along with a shot of yours. Time only bends when you play alone:
// nobody can slow the clock for other people.
import * as THREE from 'three';
import { V, Q, STATIC, clamp, lerp, smooth } from './physics.js';
import { slug } from './anatomy.js';
import { ROUNDS } from './ballistics.js';

const PACE = [[1, 'Normal speed'], [.25, 'Slow motion'], [.03, 'Bullet time']], SHOTS = ['Shot camera off', 'Shot camera: shots that hit somebody', 'Shot camera: every shot'], UP = V(0, 1, 0), Z = V(0, 0, 1), _q = Q(), _q2 = Q(), _m = new THREE.Matrix4(), _p = V(), _s = V(), _d = V();

export class Cinema {
  constructor(game) {
    this.game = game; this.mode = 0; this.k = 1; this.on = null; this.hold = false; this.el = document.getElementById('pace'); this.bars = document.getElementById('cine');
    // Real bullets: one drawing per shape, plus the thread of torn air each leaves and the cone of its shock wave
    const metal = c => new THREE.MeshStandardMaterial({ color: c, metalness: .85, roughness: .32, emissive: c, emissiveIntensity: .16 }), inst = (g, m, n) => { const o = new THREE.InstancedMesh(g, m, n); o.frustumCulled = false; o.count = 0; game.scene.add(o); return o; };
    this.slugs = { G7: inst(slug(ROUNDS.r556), metal('#c9824c'), 40), G1: inst(slug(ROUNDS.p9), metal('#c08a58'), 40), ball: inst(slug(ROUNDS.shot), metal('#9aa1a6'), 60) }; for (const k in this.slugs) { this.slugs[k].geometry.computeBoundingBox(); const b = this.slugs[k].geometry.boundingBox; this.slugs[k].size = [b.max.x, b.max.z - b.min.z]; }
    const air = (fs, side) => new THREE.ShaderMaterial({ transparent: true, depthWrite: false, side, blending: THREE.AdditiveBlending, uniforms: { t: { value: 0 } }, vertexShader: 'varying vec2 vUv; varying vec3 vN,vP; varying float vK; void main(){ vUv=uv; mat4 m=modelViewMatrix*instanceMatrix; vec4 p=m*vec4(position,1.); vP=p.xyz; vN=mat3(m)*(normal/vec3(dot(instanceMatrix[0],instanceMatrix[0]),dot(instanceMatrix[1],instanceMatrix[1]),dot(instanceMatrix[2],instanceMatrix[2]))); gl_Position=projectionMatrix*p; }', fragmentShader: fs });
    const cone = new THREE.ConeGeometry(1, 1, 40, 12, true); cone.translate(0, -.5, 0); cone.rotateX(Math.PI / 2); this.cones = inst(cone, air('varying vec2 vUv; varying vec3 vN,vP; void main(){ float r=pow(1.-abs(dot(normalize(vN),normalize(-vP))),3.), y=vUv.y; gl_FragColor=vec4(vec3(.75,.86,.95)*(r*.55+.035)*y*y*smoothstep(1.,.97,y),1.); }', THREE.DoubleSide), 24);
    const tail = new THREE.CylinderGeometry(1, 1, 1, 10, 24, true); tail.translate(0, -.5, 0); tail.rotateX(Math.PI / 2); this.tails = inst(tail, air('varying vec2 vUv; varying vec3 vN,vP; uniform float t; float h(vec2 p){ return fract(sin(dot(p,vec2(12.9,78.2)))*43758.5); } float n(vec2 p){ vec2 i=floor(p),f=fract(p); f=f*f*(3.-2.*f); return mix(mix(h(i),h(i+vec2(1,0)),f.x),mix(h(i+vec2(0,1)),h(i+1.),f.x),f.y); } void main(){ float d=abs(dot(normalize(vN),normalize(-vP))), y=vUv.y, w=n(vec2(vUv.x*7.,y*44.))*.7+n(vec2(vUv.x*15.,y*110.))*.5; gl_FragColor=vec4(vec3(.8,.84,.86)*d*w*.3*y*smoothstep(1.,.985,y),1.); }', THREE.FrontSide), 90);
  }
  get solo() { return !this.game.net; }
  get busy() { return !!this.on; }
  // Below this speed bullets move with every picture instead of with the physics, so that each one is seen on its way
  get fine() { return !!this.on || this.k < .7; }
  say(t) { this.game.hud.toast(t); }
  cycle() { if (!this.solo) return this.say('Slow motion only works when you play alone. Nobody can slow the clock for the others'); this.set((this.mode + 1) % PACE.length); this.say(PACE[this.mode][1]); }
  set(m) { this.mode = m; const b = document.getElementById('slow'); if (b) b.checked = m > 0; this.label(); }
  shots() { if (!this.solo) return this.say('The shot camera only works when you play alone. The x-ray in the corner still does'); const o = this.game.opt; o.cine = ((o.cine || 0) + 1) % 3; const f = document.getElementById('form').elements.cine; if (f) f.value = o.cine; this.game.save(); this.label(); this.say(SHOTS[o.cine]); }
  label() { const t = [this.mode && this.solo ? PACE[this.mode][1] : '', this.game.opt.cine && this.solo ? 'Shot camera' : ''].filter(Boolean).join(', '); if (this.el.textContent !== t) this.el.textContent = t; }
  clear() { this.end(true); this.hold = false; this.k = this.solo ? PACE[this.mode][0] : 1; this.label(); }

  // ---- how fast time runs ----
  scale(dt) {
    if (!this.solo) { if (this.on) this.end(true); this.hold = false; return (this.k = 1); } if (this.hold) { if (this.game.xray.on?.big) return (this.k = 0); this.hold = false; } const O = this.on; if (O) return (this.k = this.ride(dt));
    const want = PACE[this.mode][0]; this.k = Math.abs(this.k - want) < .004 ? want : lerp(this.k, want, 1 - Math.exp(-dt * 9)); return this.k;
  }

  // ---- riding along ----
  // Called for every round you fire. A dry run tells where it is going, and whether that is worth watching
  fired(b) {
    const G = this.game, o = G.opt.cine; if (!o || !this.solo || G.fpv || G.debugCam && !this.test || G.phase !== 'play' || !G.player?.alive) return; if (this.on && this.on.tell !== b.tell) return; const end = this.dry(b); if (!end.hit && o < 2 || o === 1 && end.kind !== 'limb' || end.run < (end.kind === 'limb' ? 3 : 4)) return; const worth = (end.kind === 'limb' ? 1000 + (/head/.test(end.part) ? 300 : /chest|pelvis/.test(end.part) ? 200 : 0) : 0) - end.run * .1;
    if (this.on) { if (worth > this.on.worth) Object.assign(this.on, { b, end, worth, dist: end.run }); return; }
    G.release(); G.keys = {}; G.player.hideHead(false); const s = V().crossVectors(b.d, UP); if (s.lengthSq() < .01) s.set(1, 0, 0); this.on = { b, tell: b.tell, end, worth, dist: end.run, side: s.normalize().multiplyScalar(Math.random() < .5 ? -1 : 1), t: 0, phase: 'fly', T: clamp(1.5 + end.run / 45, 1.7, 3.4), from: b.p.clone() }; document.body.classList.add('cine'); this.bars.hidden = false; this.say('');
  }
  dry(b) {
    const G = this.game, c = { p: b.p.clone(), d: b.d.clone(), s: b.s, from: b.from, R: b.R }, dt = .008; let run = 0; for (let i = 0; i < 260 && c.s > 60; i++) { G.shots.fly(c, dt); const L = c.s * dt, h = G.phys.cast(c.p, c.d, L, b.mask, null, undefined, b.skip); if (h && h.meta?.kind !== 'glass' && !(h.meta?.bars && !h.meta.bars(V().copy(c.p).addScaledVector(c.d, h.t), c.d))) return { hit: true, run: run + h.t, kind: h.meta?.kind, part: h.meta?.part || '', p: c.p.addScaledVector(c.d, h.t) }; c.p.addScaledVector(c.d, L); run += L; if (c.p.y < -14) break; } return { hit: false, run: Math.min(run, 120) };
  }
  ride(dt) {
    const O = this.on, b = O.b, G = this.game; O.t += dt; if (O.phase === 'fly') {
      const ev = b.log.ev.find(e => e.surf !== 'glass'); if (ev || b.gone || b.run > O.dist + 3 || O.t > 9) { if (!ev) return this.end(), 1; G.shots.finish(O.tell); O.ev = O.tell.logs.flatMap(l => l.ev).filter(e => e.surf !== 'glass').sort((a, c) => (c.k === 'body') - (a.k === 'body') || (c.killed || 0) - (a.killed || 0) || a.run - c.run)[0]; O.phase = 'x'; O.t = 0; if (!G.xray.play(O.tell, true, () => { if (this.on === O) this.see(); })) this.see(); return 0; }
      const base = O.dist / O.T * 1.5, sp = base * Math.min(.055 + smooth(b.run / Math.min(5, O.dist * .3)), .07 + smooth((O.dist - b.run) / Math.min(5, O.dist * .25))); return clamp(sp / b.s, .0002, .5);
    }
    if (O.phase === 'x') return 0; if (O.t > O.len) { this.end(); return PACE[this.mode][0]; } return O.phase === 'see' ? lerp(.05, .3, smooth((O.t - .5) / 1.5)) : 1;
  }
  // Afterwards: what it did, from the side for a person, close to the hole for a wall, then the hole on the far side
  see() {
    const O = this.on, e = O.ev; O.phase = 'see'; O.t = 0; O.cut = true; const G = this.game, clear = (p, d, max) => { const h = G.phys.cast(V().copy(p).addScaledVector(d, .02), d, max, STATIC); return h ? Math.max(.12, h.t - .08) : max; }; O.views = [];
    if (e.k === 'body') { O.len = 2.9; const p = e.who.parts[e.part], s = O.side; if (clear(p.p, s, 1.5) < .8) s.negate(); O.views.push({ t: 0, at: () => p.mesh.position, d: V().copy(s).addScaledVector(e.dir, .5).addScaledVector(UP, .22).normalize(), r: 1.45, fov: 40 }); }
    else { const n = V().copy(e.n), size = clamp((e.size?.face || .04) * 5, .2, .75), slant = V().copy(O.side).multiplyScalar(.45).addScaledVector(UP, .2); O.len = 1.9; O.views.push({ t: 0, at: () => e.at, d: V().copy(n).add(slant).normalize(), r: size, fov: 36 }); if (e.v && e.k === 'wall' && e.L && e.size?.far && Math.abs(n.dot(e.dir)) > .3) { const far = V().copy(e.at).addScaledVector(e.dir, e.L + .005), d = V().copy(n).negate().add(slant).normalize(); O.views.push({ t: 1.7, at: () => far, d, r: clamp(e.size.far * 5, .2, .75), fov: 36 }); O.len = 3.5; } }
    for (const v of O.views) v.r = clear(v.at(), v.d, v.r);
  }
  skip() { const O = this.on; if (!O || O.phase === 'fly' && O.t < .25) return; if (this.game.xray.on?.big) { const go = O.phase === 'x' && O.ev; this.game.xray.stop(); if (go && this.on === O) return; } this.end(); }
  end(now) {
    const O = this.on; if (!O) return; this.on = null; const G = this.game, p = G.player; if (G.xray.on?.big) G.xray.stop(); document.body.classList.remove('cine'); this.bars.hidden = true; this.k = now ? 1 : PACE[this.mode][0]; if (p?.alive && !(p.ride && G.chase)) p.hideHead(true); G.fovV = undefined; const c = G.cam; c.fov = G.opt.fov; c.near = .025; c.updateProjectionMatrix();
  }
  camera(dt) {
    const O = this.on, c = this.game.cam, b = O.b; let fov = 40; if (O.phase === 'fly') {
      const u = b.run, a = smooth(u / Math.min(4, O.dist * .3)), z = smooth((u - O.dist + 1.2) / 1.1), s = O.side, near = _p.copy(s).multiplyScalar(.17).addScaledVector(UP, .035).addScaledVector(b.d, .13), chase = V().copy(s).multiplyScalar(.085).addScaledVector(UP, .05).addScaledVector(b.d, -.3), hit = V().copy(s).multiplyScalar(.34).addScaledVector(UP, .07).addScaledVector(b.d, -.12); near.lerp(chase, a).lerp(hit, z); c.position.copy(b.p).add(near); const h = this.game.phys.cast(b.p, _d.copy(near).normalize(), near.length() + .05, STATIC); if (h) c.position.copy(b.p).addScaledVector(_d, Math.max(.05, h.t - .05)); c.lookAt(V().copy(b.p).addScaledVector(b.d, lerp(0, .5, a) * (1 - z) + z * .12)); fov = lerp(36, 52, a * (1 - z));
    } else if (O.phase === 'x') { c.fov = 40; c.updateProjectionMatrix(); return; } else { let v = O.views[0]; for (const w of O.views) if (O.t >= w.t) v = w; const at = v.at(), t = O.t - v.t; (O.look ||= V()).copy(at); c.position.copy(at).addScaledVector(_d.copy(v.d).applyAxisAngle(UP, t * .09), v.r * (1 + t * .05)); c.lookAt(O.look); fov = v.fov; }
    if (c.fov !== fov || c.near !== .008) { c.fov = fov; c.near = .008; c.updateProjectionMatrix(); } c.updateMatrixWorld(); const u = this.game.post.u; u.blur.value = 0; u.sat.value = 1; this.game.post.zone(c.position, 1); this.game.muzzleDot = null;
  }

  // ---- drawing bullets that can be seen ----
  draw(list, cam) {
    const N = { G7: 0, G1: 0, ball: 0 }; let cones = 0, tails = 0; if (this.fine) for (const b of list) {
      const k = b.R.curve === 'G7' ? 'G7' : b.R.curve === 'ball' || b.R.curve === 'chip' ? 'ball' : 'G1', M = this.slugs[k]; if (N[k] >= M.instanceMatrix.count) continue; const dist = b.p.distanceTo(cam.position), r = b.R.d / 2000, big = this.on?.b === b ? 1 : clamp(dist * .0021 / r, 1, 9); _q.setFromUnitVectors(Z, b.d); _q2.setFromAxisAngle(Z, b.run * 22); _s.set(r / M.size[0] * big, r / M.size[0] * big, k === 'ball' ? r / M.size[0] * big : this.long(b.R) / M.size[1] * big); M.setMatrixAt(N[k]++, _m.compose(b.p, _q.clone().multiply(_q2), _s));
      const L = Math.min(b.run, 2.4 + dist * .06); if (tails < 90 && L > .02) this.tails.setMatrixAt(tails++, _m.compose(b.p, _q, _s.set(r * .95 * big, r * .95 * big, L))); const mach = b.s / this.game.air.c; if (cones < 24 && mach > 1.04 && k !== 'ball' && b.run > .1) { const h = Math.min(b.run, .16 * Math.min(4, big)), tan = 1 / Math.sqrt(mach * mach - 1); _p.copy(b.p).addScaledVector(b.d, this.long(b.R) * .5 * big); this.cones.setMatrixAt(cones++, _m.compose(_p, _q, _s.set(h * tan, h * tan, h))); }
    } for (const k in N) { this.slugs[k].count = N[k]; this.slugs[k].instanceMatrix.needsUpdate = true; } this.cones.count = cones; this.tails.count = tails; this.cones.instanceMatrix.needsUpdate = this.tails.instanceMatrix.needsUpdate = true;
  }
  long(R) { return R.len2 ||= (() => { const g = slug(R); g.computeBoundingBox(); return g.boundingBox.max.z - g.boundingBox.min.z; })(); }
}
