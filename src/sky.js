// The hour and the weather: sky, sun or moon, haze, rain, and how wet everything looks.
import * as THREE from 'three';
import { V, clamp } from './physics.js';
import { Cover } from './cover.js';

export const HOURS = { day: 'Afternoon', rain: 'Rain', night: 'Night' };
// dir, sun colour and strength, sky light from above and below, strength, haze colour, zenith, horizon, cloud, cover, reflections
const L = {
  yard: {
    day: { dir: [-.55, .62, .56], sun: ['#ffd9a8', 4.4], hemi: ['#c4d2de', '#6b5f4e', 1.9], fog: ['#b3a88f', 30, 170], top: [.17, .3, .47], low: [.66, .6, .49], cloud: [.95, .87, .74], cover: .42, env: .8 },
    rain: { dir: [-.4, .8, .45], sun: ['#c4d0da', 1.1], hemi: ['#b9c6d0', '#5b5a55', 2.5], fog: ['#7d868b', 14, 105], top: [.3, .34, .37], low: [.45, .49, .51], cloud: [.22, .25, .28], cover: .02, env: .85 },
    night: { dir: [.5, .7, -.35], sun: ['#8fb0e6', .75], hemi: ['#51678c', '#1c2230', .75], fog: ['#0c1220', 14, 110], top: [.008, .014, .034], low: [.03, .042, .075], cloud: [.05, .06, .085], cover: .4, env: .25 } },
  war: {
    day: { dir: [-.55, .62, .56], sun: ['#ffe2ba', 4.2], hemi: ['#c9d6e2', '#77705a', 2.3], fog: ['#b4b5aa', 50.5, 330], top: [.19, .33, .5], low: [.69, .68, .62], cloud: [.97, .93, .86], cover: .36, env: .8 },
    rain: { dir: [-.4, .8, .45], sun: ['#c4d0da', 1.1], hemi: ['#bcc8d1', '#5f5d52', 2.7], fog: ['#868e90', 20.5, 185], top: [.31, .35, .38], low: [.48, .52, .53], cloud: [.23, .26, .29], cover: .02, env: .85 },
    night: { dir: [.5, .7, -.35], sun: ['#8fb0e6', .85], hemi: ['#54698c', '#1e2530', .85], fog: ['#0d1422', 22.5, 190], top: [.008, .014, .034], low: [.03, .042, .075], cloud: [.05, .06, .085], cover: .38, env: .25 } } };

export class Sky {
  constructor(game) {
    const s = game.scene, sun = game.sun = new THREE.DirectionalLight('#fff', 4); this.game = game; sun.castShadow = true; sun.shadow.mapSize.set(2048, 2048); sun.shadow.bias = -.0004; sun.shadow.normalBias = .03; const c = sun.shadow.camera; c.near = 5; c.far = 130; game.sunDir = V(-.55, .62, .56).normalize(); s.add(sun, sun.target); s.add(game.hemi = new THREE.HemisphereLight('#fff', '#444', 1));
    this.u = { d: { value: game.sunDir }, top: { value: V() }, low: { value: V() }, cl: { value: V() }, sc: { value: new THREE.Color() }, cover: { value: .4 }, night: { value: 0 }, t: { value: 0 } };
    const dome = game.dome = new THREE.Mesh(new THREE.SphereGeometry(210, 32, 20), new THREE.ShaderMaterial({ side: THREE.BackSide, depthWrite: false, fog: false, uniforms: this.u, vertexShader: 'varying vec3 p;void main(){p=normalize(position);gl_Position=projectionMatrix*modelViewMatrix*vec4(position,1.);}', fragmentShader: `
      varying vec3 p; uniform vec3 d,top,low,cl,sc; uniform float cover,night,t;
      float h(vec2 q){ return fract(sin(dot(floor(q),vec2(12.9,78.2)))*43758.5); }
      float n(vec2 q){ vec2 f=fract(q); f=f*f*(3.-2.*f); return mix(mix(h(q),h(q+vec2(1,0)),f.x),mix(h(q+vec2(0,1)),h(q+1.),f.x),f.y); }
      float fbm(vec2 q){ float a=.5,s=0.; for(int i=0;i<6;i++){ s+=a*n(q); q=mat2(1.6,1.2,-1.2,1.6)*q+7.; a*=.5; } return s; }
      void main(){ vec3 v=normalize(p); float y=max(v.y,0.), s=max(dot(v,d),0.); vec3 c=mix(low,top,pow(y,.48));
        c+=sc*(pow(s,6.)*.10+pow(s,60.)*.22)*(1.-night*.6); float disc=smoothstep(.9993,.9997,s); vec2 q=v.xz/(y+.13)*1.5+t*.004;
        float w=fbm(q+vec2(fbm(q*1.7)*.9,0.)), f=smoothstep(cover,cover+.34,w)*smoothstep(.0,.16,y), sh=fbm(q+d.xz*.16+vec2(fbm(q*1.7)*.9,0.));
        if(night>.5&&f<.9){ vec2 g=vec2(atan(v.z,v.x)*60.,v.y*70.); float r=h(g); vec2 k=fract(g)-.5; c+=vec3(.75,.85,1.)*step(.965,r)*smoothstep(.16,.02,length(k))*(r-.95)*18.*y*(1.-f); }
        vec3 lit=cl*mix(1.12,.5,clamp((sh-cover)*1.5,0.,1.))+sc*pow(s,8.)*.14*(1.-f*.5); c=mix(c,lit,f*.9); c+=sc*disc*mix(14.,1.6,night)*(1.-f*.93);
        if(p.y<0.) c=low*.8; gl_FragColor=vec4(c,1.); }` })); dome.renderOrder = -10; s.add(dome);
    const N = 1500, a = new Float32Array(N * 6), b = new Float32Array(N * 2); for (let i = 0; i < N; i++) { const x = Math.random(), y = Math.random(), z = Math.random(); a.set([x, y, z, x, y, z], i * 6); b[i * 2 + 1] = 1; } const g = new THREE.BufferGeometry(); g.setAttribute('position', new THREE.BufferAttribute(a, 3)); g.setAttribute('e', new THREE.BufferAttribute(b, 1));
    this.cover = new Cover(game); this.r = { hm: { value: this.cover.tex }, hs: { value: this.cover.size }, car: { value: new THREE.Matrix4() }, box: { value: V() }, w: { value: new THREE.Vector2() }, s: { value: new THREE.Vector2() }, t: { value: 0 }, c: { value: V() } }; this.rain = new THREE.LineSegments(g, new THREE.ShaderMaterial({ uniforms: this.r, transparent: true, depthWrite: false, vertexShader: 'attribute float e; uniform float t; uniform vec2 w,s; uniform vec3 c,box; uniform sampler2D hm; uniform float hs; uniform mat4 car; varying float a; void main(){ vec3 B=vec3(26.,14.,26.), q=position*B; q.y-=t*(15.+fract(position.x*7.)*4.); q.xz+=w; q=mod(q-c,B)-B*.5+c; a=(1.-e)*.34*smoothstep(13.,8.,length((q-c).xz)); if(q.y+.2<texture2D(hm,q.xz/hs).r) a=0.; if(box.x>0.){ vec3 k=abs((car*vec4(q,1.)).xyz); if(k.x<box.x&&k.y<box.y&&k.z<box.z) a=0.; } if(a<=0.){ gl_Position=vec4(2.,2.,2.,1.); return; } q.y+=e*.42; q.xz-=e*s; gl_Position=projectionMatrix*viewMatrix*vec4(q,1.); }', fragmentShader: 'varying float a; void main(){ gl_FragColor=vec4(vec3(.62,.68,.72),a); }' })); this.rain.frustumCulled = false; this.rain.visible = false; this.rain.renderOrder = 6; s.add(this.rain);
    this.pm = new THREE.PMREMGenerator(game.renderer); this.set(false, 'day');
  }
  set(war, hour) {
    this.cover.clear(); if (!HOURS[hour]) hour = 'day'; const G = this.game, k = (war ? 'war' : 'yard') + hour, o = L[war ? 'war' : 'yard'][hour], f = G.scene.fog, u = this.u; G.hour = hour; G.dark = hour === 'night'; G.wet = hour === 'rain'; G.post.war = war; G.post.look = hour; this.rain.visible = G.wet; this.soak(); if (this.key === k) return; this.key = k;
    G.sunDir.set(...o.dir).normalize(); G.sun.color.set(o.sun[0]); G.sun.intensity = o.sun[1]; G.hemi.color.set(o.hemi[0]); G.hemi.groundColor.set(o.hemi[1]); G.hemi.intensity = o.hemi[2]; f.color.set(o.fog[0]); f.near = o.fog[1]; f.far = o.fog[2]; G.cam.far = war ? 460 : 260; G.cam.updateProjectionMatrix();
    u.top.value.set(...o.top); u.low.value.set(f.color.r, f.color.g, f.color.b).lerp(V(...o.low), .35); u.cl.value.set(...o.cloud); u.sc.value.copy(G.sun.color); u.cover.value = o.cover; u.night.value = G.dark ? 1 : 0;
    const es = new THREE.Scene(), old = this.env, m = new THREE.Mesh(G.dome.geometry, G.dome.material); es.add(m); const floor = new THREE.Mesh(new THREE.CircleGeometry(200, 20), new THREE.MeshBasicMaterial({ color: G.hemi.groundColor, fog: false })); floor.rotation.x = -Math.PI / 2; floor.position.y = -3; es.add(floor); this.env = this.pm.fromScene(es, .03); G.scene.environment = this.env.texture; G.scene.environmentIntensity = o.env; old?.dispose(); floor.geometry.dispose(); floor.material.dispose();
    const c = G.sun.shadow.camera, r = war ? 36 : 27; c.left = c.bottom = -r; c.right = c.top = r; c.updateProjectionMatrix();
  }
  // Rain turns stone and earth dark and shiny
  soak() { const M = this.game.mats; if (!M || this.soaked === this.game.wet) return; this.soaked = this.game.wet; for (const k of ['asphalt', 'concrete', 'clay', 'dirt', 'brick', 'soil', 'tiles', 'corr']) { const m = M[k]; if (!m) continue; m.userData.dry ??= [m.roughness, m.color.getHex()]; m.roughness = this.game.wet ? m.userData.dry[0] * (k === 'brick' ? .7 : .38) : m.userData.dry[0]; m.color.setHex(m.userData.dry[1]); if (this.game.wet) m.color.multiplyScalar(.62); } }
  frame(dt, cam) { this.u.t.value += dt; this.game.audio.rain(this.rain.visible && dt ? .8 : 0, this.roof || 0); if (!this.rain.visible) { this.cover.hit.visible = false; return; } const G = this.game; this.r.t.value += dt; const A = G.air; this.r.w.value.x += A.x * dt * .8; this.r.w.value.y += A.z * dt * .8; this.r.s.value.set(A.x, A.z).multiplyScalar(.42 / 17 * .8); this.r.c.value.copy(cam.position); this.cover.frame(dt, cam.position, true); const R = G.player?.ride?.v; if (R?.T.roof) { const t = R.body.translation(), q = R.body.rotation(); this.r.car.value.compose(t instanceof THREE.Vector3 ? t : V(t.x, t.y, t.z), new THREE.Quaternion(q.x, q.y, q.z, q.w), V(1, 1, 1)).invert(); this.r.box.value.set(...R.T.roof); } else this.r.box.value.set(0, 0, 0); const h = this.r.box.value.x || this.cover.top(cam.position.x, cam.position.z) > cam.position.y + .1; this.roof = clamp((this.roof || 0) + (h ? dt : -dt) * 3, 0, 1); }
}
