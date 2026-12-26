// Final image: tone map, sickly colour grade that changes with the room, banding, vignette.
import * as THREE from 'three';
const GRADES = { yard: [[.012, .034, .03], [1.06, 1.0, .74], 1.16], shop: [[.035, .038, .0], [1.12, 1.06, .56], 1.2], office: [[.0, .045, .035], [.84, 1.08, .88], 1.18], war: [[.012, .018, .028], [1.0, 1.0, .93], 1.08] };

export class Post {
  constructor(renderer) {
    this.r = renderer; this.rt = new THREE.WebGLRenderTarget(4, 4, { type: THREE.HalfFloatType, samples: 4, minFilter: THREE.LinearFilter, magFilter: THREE.NearestFilter });
    this.u = { t: { value: this.rt.texture }, lift: { value: new THREE.Vector3(...GRADES.yard[0]) }, gain: { value: new THREE.Vector3(...GRADES.yard[1]) }, con: { value: 1.1 }, sat: { value: 1 }, blur: { value: 0 }, tube: { value: 0 }, noise: { value: 0 }, res: { value: new THREE.Vector2() }, time: { value: 0 } };
    this.q = new THREE.Mesh(new THREE.PlaneGeometry(2, 2), new THREE.ShaderMaterial({ uniforms: this.u, depthTest: false, depthWrite: false, toneMapped: false, vertexShader: 'varying vec2 v;void main(){v=uv;gl_Position=vec4(position.xy,0.,1.);}', fragmentShader: `
      varying vec2 v; uniform sampler2D t; uniform vec3 lift,gain; uniform float con,sat,blur,time,tube,noise; uniform vec2 res;
      float bayer(vec2 p){ p=mod(p,4.); float x=p.x,y=p.y; vec4 a=y<1.?vec4(0,8,2,10):y<2.?vec4(12,4,14,6):y<3.?vec4(3,11,1,9):vec4(15,7,13,5); return (x<1.?a.x:x<2.?a.y:x<3.?a.z:a.w)/16.-.5; }
      void main(){
        vec2 d=v-.5; vec3 c;
        if(blur>.01){ c=vec3(0.); for(int i=0;i<7;i++){ float k=float(i)/6.-.5; c+=texture2D(t,v+d*k*blur*.12+vec2(sin(time*2.)*blur*.004,0.)).rgb; } c/=7.; } else if(tube>.02){ vec2 q=d*vec2(res.x>0.?1.7:1.,1.); float k=smoothstep(.2,.52,length(q))*tube; c=texture2D(t,v).rgb; if(k>.01){ for(int i=0;i<8;i++){ float a=float(i)*.785; c+=texture2D(t,v+vec2(cos(a)*.6,sin(a))*k*.011).rgb; } c/=9.; } c*=1.-k*.55; } else c=texture2D(t,v).rgb;
        if(noise>.01){ float ln=sin(v.y*900.)*.5+.5, n=fract(sin(dot(floor(v*vec2(320.,200.))+floor(time*24.),vec2(12.9,78.2)))*43758.5); c=mix(c,vec3(dot(c,vec3(.3,.59,.11))),.55); c*=1.-ln*.16; c+=(n-.5)*noise*.5*(.15+c); if(n>1.-noise*.12) c+=.25; }
        c=(c*(2.51*c+.03))/(c*(2.43*c+.59)+.14); c=clamp(c,0.,1.); c=pow(c,vec3(1./2.2));
        float l=dot(c,vec3(.3,.59,.11)); c=mix(vec3(l),c,1.02*sat); c*=mix(vec3(1.),gain,.85); c+=lift*(1.-l)*.9*sat;
        c=pow(max(c,0.),vec3(con)); c=(c-.045)*1.07; c*=1.-dot(d,d)*.85;
        c=floor(c*30.+.5+bayer(gl_FragCoord.xy*res)*.8)/30.; gl_FragColor=vec4(c,1.);
      }` }));
    this.scene = new THREE.Scene(); this.scene.add(this.q); this.q.frustumCulled = false; this.cam = new THREE.Camera();
  }
  resize(w, h, lines) { const s = Math.min(1, lines / h); this.rt.setSize(Math.max(2, w * s | 0), Math.max(2, h * s | 0)); const pr = this.r.getPixelRatio(); this.u.res.value.set(s / pr, s / pr); }
  zone(p, dt) { const inside = Math.abs(p.x) < 15 && p.z > -16 && p.z < 4 && p.y < 3.5, g = this.war ? GRADES.war : !inside ? GRADES.yard : p.x < 3 && p.z < -4 ? GRADES.shop : GRADES.office, k = Math.min(1, dt * 3); this.u.lift.value.lerp(_v.set(...g[0]), k); this.u.gain.value.lerp(_v.set(...g[1]), k); this.u.con.value += (g[2] - this.u.con.value) * k; }
  render(scene, cam) { this.r.setRenderTarget(this.rt); this.r.render(scene, cam); this.r.setRenderTarget(null); this.r.render(this.scene, this.cam); }
}
const _v = new THREE.Vector3();
