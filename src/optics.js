// Sights that behave like glass. A scope shows a second, magnified picture inside the tube while the rest of your view stays
// as it is; a red dot is thrown to infinity, so it stays on the target however the head moves behind the window.
import * as THREE from 'three';
import { V, Q, clamp, lerp } from './physics.js';
import { ROUNDS, flight } from './ballistics.js';

const TAN = Math.tan, vert = 'varying vec3 g; varying vec3 e; uniform mat4 inv; void main(){ g=position; e=(inv*vec4(cameraPosition,1.)).xyz; gl_Position=projectionMatrix*modelViewMatrix*vec4(position,1.); }';
// The window of a red dot or holographic sight
const dotMat = holo => new THREE.ShaderMaterial({ transparent: true, depthWrite: false, toneMapped: false, side: THREE.DoubleSide, uniforms: { inv: { value: new THREE.Matrix4() }, px: { value: .001 }, zero: { value: 0 } }, vertexShader: vert, fragmentShader: `varying vec3 g; varying vec3 e; uniform float px,zero;
  void main(){ vec3 d=g-e; vec2 a=d.xy/max(.0001,-d.z); a.y-=zero; float r=length(a), dot=1.-smoothstep(.0011,.0011+px*1.3,r), v=dot;
  ${holo ? 'float ring=1.-smoothstep(px*.7,px*1.7,abs(r-.0165)); vec2 b=abs(a); float tick=(1.-smoothstep(px*.5,px*1.5,min(b.x,b.y)))*step(.0165,r)*(1.-step(.021,r)); v=max(v,max(ring,tick)*.85);' : ''}
  v*=step(d.z,0.); gl_FragColor=vec4(mix(vec3(.18,.24,.3),vec3(3.2,.22,.1),v),max(v,.07)); }` });
// The eyepiece of a scope: picture, reticle and the black edge that creeps in when the eye is off centre
const scopeMat = () => new THREE.ShaderMaterial({ toneMapped: false, uniforms: { inv: { value: new THREE.Matrix4() }, t: { value: null }, on: { value: 0 }, r: { value: .02 }, mag: { value: 4 }, fovt: { value: .1 }, kind: { value: 0 }, eye: { value: new THREE.Vector2() }, px: { value: .003 } }, vertexShader: 'varying vec3 g; varying vec3 e; varying vec3 n; uniform mat4 inv; void main(){ g=position; e=(inv*vec4(cameraPosition,1.)).xyz; n=normalMatrix*normal; gl_Position=projectionMatrix*modelViewMatrix*vec4(position,1.); }', fragmentShader: `
  varying vec3 g; varying vec3 e; varying vec3 n; uniform sampler2D t; uniform float on,r,mag,fovt,kind,px; uniform vec2 eye;
  float line(float d,float w){ return 1.-smoothstep(w,w+px,abs(d)); }
  void main(){ vec2 u=g.xy/r; float R=length(u); vec3 idle=mix(vec3(.012,.016,.022),vec3(.16,.2,.26),smoothstep(-.6,1.,u.y+u.x*.4)*.5);
    if(on<.01){ gl_FragColor=vec4(idle,1.); return; }
    vec2 s=u*(1.-.035*(1.-R*R)); vec3 c=texture2D(t,s*.5+.5).rgb; float ca=R*R*.004; c.r=texture2D(t,s*(1.+ca)*.5+.5).r; c.b=texture2D(t,s*(1.-ca)*.5+.5).b; c*=vec3(.95,1.,.97);
    float ink=0.,lit=0.; vec2 a=abs(u); float mil=.001/fovt; // one thousandth of the distance, on the glass
    if(kind<.5){ float d=length(u); ink=max(line(u.x,.0025)*step(.05,-u.y)*step(-u.y,.42),line(abs(d-.2),.004)*step(u.y,.12)); for(int i=1;i<4;i++) ink=max(ink,line(u.y+float(i)*mil*2.,.0025)*step(a.x,.05-.01*float(i))); lit=1.-smoothstep(.012,.012+px,d); }
    else if(kind>1.5&&kind<2.5){ for(int i=0;i<4;i++){ float y=-u.y-(i<1?0.:float(i)*mil*3.4-mil*1.2), w=i<1?.055:.04; ink=max(ink,line(y-a.x*1.5,i<1?.0042:.003)*step(a.x,w)); } ink=max(ink,line(u.y,.0022)*step(.11,a.x)*step(a.x,.5)); for(int i=1;i<6;i++) ink=max(ink,line(a.x-.11-float(i)*mil*2.,.0018)*step(a.y,.02)*step(a.x,.5)); vec2 q=u-vec2(-.42,-.5); ink=max(ink,line(q.y,.0022)*step(0.,q.x)*step(q.x,.3)); ink=max(ink,line(q.y-.05-.13*(1.-q.x/.3),.0022)*step(0.,q.x)*step(q.x,.3)); }
    else if(kind>3.5){ ink=max(line(u.x,.017)*step(.0,-u.y)*step(.035,-u.y),line(u.y,.017)*step(.17,a.x)); ink=max(ink,smoothstep(.02,.0,a.x-.017*clamp((-u.y)/.05,0.,1.))*step(.004,-u.y)*step(-u.y,.05)); ink=max(ink,line(u.y,.0016)*step(a.x,.17)); }
    else { ink=max(line(u.x,.0014)*step(.012,a.y),line(u.y,.0014)*step(.012,a.x)); ink=max(ink,max(line(u.x,.011)*step(.62,a.y),line(u.y,.011)*step(.62,a.x))); for(int i=1;i<9;i++){ float k=float(i)*mil, w=mod(float(i),5.)<.5?.03:.016; ink=max(ink,line(a.x-k,.0013)*step(a.y,w)); ink=max(ink,line(a.y-k,.0013)*step(a.x,w)); } lit=1.-smoothstep(.0045,.0045+px,R); }
    c*=1.-ink*.96; c=mix(c,vec3(2.6,.16,.08),lit*.9);
    float sh=smoothstep(.93,.8,length(u-eye))*smoothstep(1.,.955,R); c*=sh; gl_FragColor=vec4(mix(idle,c,on),1.); }` });

// What sits in the sight of this gun: added to its model by Item.refit()
export function glass(d) {
  const o = d.lens; if (!o) return null; let m;
  if (o.mag) { m = new THREE.Mesh(new THREE.CircleGeometry(o.r, 40), scopeMat()); m.material.uniforms.r.value = o.r; m.material.uniforms.kind.value = o.face; const f = m.front = new THREE.Mesh(new THREE.CircleGeometry(o.fr, 28), new THREE.MeshStandardMaterial({ color: '#1a2030', roughness: .08, metalness: .9 })); f.rotation.y = Math.PI; f.position.z = o.front - o.z; m.add(f); }
  else m = new THREE.Mesh(o.round ? new THREE.CircleGeometry(o.round, 28) : new THREE.PlaneGeometry(o.w, o.h), dotMat(o.holo));
  m.position.set(0, o.y, o.z); m.o = o; m.renderOrder = 3; return m;
}
const _m = new THREE.Matrix4(), _p = V(), _q = Q(), _e = V(), _r = Q(), Z = V(0, 0, 1);

export class Optics {
  constructor(game) { this.game = game; this.rt = new THREE.WebGLRenderTarget(640, 640, { type: THREE.HalfFloatType, samples: 4 }); this.cam = new THREE.PerspectiveCamera(10, 1, .9, 420); }
  // The magnification of the sight on this gun right now. Some turn with the wheel
  mag(g) { const o = g?.def.lens; return !o?.mag ? 1 : o.zoom ? clamp(g.power ?? o.mag, ...o.zoom) : o.mag; }
  simple(on) { const n = on ? 400 : 640; this.rt.samples = on ? 2 : 4; this.rt.dispose(); this.rt.setSize(n, n); }
  turn(dir) { const g = this.game.player.gun; g.power = clamp(this.mag(g) * (dir > 0 ? .84 : 1.19), ...g.def.lens.zoom); this.game.hud.toast(`${g.power.toFixed(1)}x`, .9); this.game.audio.at('ui', this.game.cam.position, .3); }
  // Looking along any gun narrows attention a little; glass does the rest
  fov(base, ads, g) { const k = 1 + ads * (g ? g.def.lens?.mag ? .16 : g.def.two ? .24 : .14 : 0); return 2 * Math.atan(TAN(base * Math.PI / 360) / k) * 180 / Math.PI; }
  // Mouse movement slows down with the picture, so a hand's width covers the same distance on the glass
  slow(g, ads) { return ads ? clamp(1.5 / this.mag(g), .13, .8) : 1; }

  // Aimed, the sight sits square in front of the eye. The arms get it nearly there; this takes out the last millimetres and any roll
  // of the picture. The barrel keeps its direction, so what the dot covers is still what gets hit.
  square(p, g) {
    const k = clamp((p.adsV - .35) / .5, 0, 1) * (g.two || !g.def.two ? 1 : 0) * (p.acts.length ? 0 : 1) * (1 - clamp(p.stagger, 0, 1) * .8) * (p.state === 'up' || p.armsLive ? 1 : 0); this.fix = lerp(this.fix || 0, k, k ? .25 : .5); if (this.fix < .01) return;
    const G = this.game, m = g.group, iq = _q.copy(m.quaternion).invert(), up = _e.set(0, 1, 0).applyQuaternion(G.cam.quaternion).applyQuaternion(iq), roll = clamp(Math.atan2(-up.x, up.y), -.5, .5) * this.fix * .94;
    m.quaternion.multiply(_r.setFromAxisAngle(Z, roll)); const e = _e.copy(G.cam.position).sub(m.position).applyQuaternion(iq.copy(m.quaternion).invert()); e.y -= g.def.sight; e.z = 0; if (e.lengthSq() > .0064) e.setLength(.08); e.multiplyScalar(this.fix * .94).applyQuaternion(m.quaternion); m.position.add(e); m.updateMatrixWorld();
    for (const s of ['R', 'L']) { const h = p.hands[s], hm = p.parts['hand' + s]; if (h.item === g || (g.two && !h.item)) { hm.mesh.position.add(e); hm.mesh.updateMatrixWorld(); } }
  }
  frame(dt) {
    const G = this.game, p = G.player, me = p?.gun, scene = G.scene; this.live = false; if (me && p.alive && !G.fpv && !me.def.melee && !me.def.tool) this.square(p, me); else this.fix = 0;
    for (const it of G.items) { const m = it.lens; if (!m || it.stowed) continue; const u = m.material.uniforms, near = it === me && p.adsV > .25 && p.alive && !G.fpv; m.updateWorldMatrix(true, false); u.inv.value.copy(m.matrixWorld).invert(); u.px.value = 2 * TAN(G.cam.fov * Math.PI / 360) / G.post.rt.height; if (u.on) u.on.value = 0; if (!near) continue; if (!m.o.mag) { u.zero.value = 0; continue; } this.live = true; this.view(it, m, u, p, dt); }
    G.post.u.tube.value = lerp(G.post.u.tube.value, this.live && p.adsV > .7 ? 1 : 0, Math.min(1, dt * 9));
  }
  view(it, m, u, p, dt) {
    const G = this.game, o = m.o, k = this.mag(it), eye = _e.copy(G.cam.position).applyMatrix4(u.inv.value), dist = Math.max(.05, eye.z), half = Math.atan(o.r / .1 / k * .98); // eye is behind the lens, in its own frame
    u.on.value = clamp((p.adsV - .55) * 3.2, 0, 1); u.mag.value = k; u.fovt.value = TAN(half); u.px.value = 2.2 / (o.r / dist / TAN(G.cam.fov * Math.PI / 360) * G.post.rt.height); u.eye.value.set(clamp(eye.x / .0125, -2, 2), clamp(eye.y / .0125, -2, 2)); u.t.value = this.rt.texture;
    const c = this.cam; m.getWorldPosition(_p); m.getWorldQuaternion(_q); if (this.last !== it) { this.last = it; c.quaternion.copy(_q); } c.quaternion.slerp(_q, 1 - Math.exp(-dt * 30)); // the hands' finest tremor would be a blur, not a jump
    c.position.copy(_p); const zero = Math.atan((o.y - it.def.muzzle.y) / 60) + (it.def.load ? flight(ROUNDS[it.def.load], it.def.speed, G.air, 60).drop / 60 : 4.905 * 60 / it.def.speed ** 2); c.quaternion.multiply(_q.setFromAxisAngle(X, -zero)); c.fov = half * 360 / Math.PI; c.updateProjectionMatrix(); c.updateMatrixWorld(); c.quaternion.multiply(_q.setFromAxisAngle(X, zero));
    const g = it.group.visible, r = G.renderer, pt = G.fx.points.material.uniforms.h, h0 = pt.value; it.group.visible = false; pt.value = this.rt.height / (2 * TAN(half)); r.setRenderTarget(this.rt); r.clear(); r.render(G.scene, c); r.setRenderTarget(null); it.group.visible = g; pt.value = h0;
  }
}
const X = V(1, 0, 0);
