// The final picture: soft contact shadows, glow round bright things, tone map, a grade that changes with the
// room, sharpening and a vignette. "Chunky" leaves the first two out and adds banding instead.
import * as THREE from 'three';
const GRADES = { yard: [[.010, .022, .022], [1.05, 1.0, .82], 1.1], shop: [[.024, .026, .0], [1.09, 1.05, .68], 1.13], office: [[.0, .03, .024], [.9, 1.05, .93], 1.12], war: [[.008, .012, .02], [1.0, 1.0, .95], 1.07], rain: [[.012, .02, .03], [.93, .99, 1.04], 1.04], night: [[.004, .01, .026], [.84, .94, 1.14], 1.05] };
const VS = 'varying vec2 v;void main(){v=uv;gl_Position=vec4(position.xy,0.,1.);}';
const pass = (uniforms, fragmentShader) => new THREE.ShaderMaterial({ uniforms, depthTest: false, depthWrite: false, toneMapped: false, vertexShader: VS, fragmentShader });
const target = (o = {}) => new THREE.WebGLRenderTarget(4, 4, { type: THREE.HalfFloatType, depthBuffer: false, ...o });

export class Post {
  constructor(renderer) {
    this.r = renderer; this.rt = target({ depthBuffer: true, samples: 4 }); this.rt.depthTexture = new THREE.DepthTexture(4, 4, THREE.UnsignedIntType);
    this.ao = target({ type: THREE.UnsignedByteType }); this.b = [target(), target()]; const val = value => ({ value });
    this.u = { t: val(this.rt.texture), a: val(this.ao.texture), b: val(this.b[0].texture), fine: val(1), lift: val(new THREE.Vector3(...GRADES.yard[0])), gain: val(new THREE.Vector3(...GRADES.yard[1])), con: val(1.1), sat: val(1), blur: val(0), tube: val(0), noise: val(0), nv: val(0), ev: val(1), daz: val(0), res: val(new THREE.Vector2()), px: val(new THREE.Vector2()), time: val(0) };
    this.uA = { d: val(this.rt.depthTexture), c: val(this.rt.texture), inv: val(new THREE.Matrix4()), near: val(.02), far: val(100), sz: val(new THREE.Vector2()), k: val(1), fogF: val(100) };
    this.mA = pass(this.uA, `varying vec2 v; uniform sampler2D d,c; uniform mat4 inv; uniform vec2 sz; uniform float k,fogF;
      vec3 at(vec2 p){ vec4 q=inv*vec4(p*2.-1.,texture2D(d,p).r*2.-1.,1.); return q.xyz/q.w; }
      void main(){ vec2 v0=v; { vec2 v=v0+.25/sz; vec3 p=at(v); float z=-p.z; if(z>60.||texture2D(c,v).a<.93){ gl_FragColor=vec4(1.); return; } vec2 e=1./sz;
        vec3 r=at(v+vec2(e.x,0.))-p, l=p-at(v-vec2(e.x,0.)), u=at(v+vec2(0.,e.y))-p, w=p-at(v-vec2(0.,e.y)); vec3 n=normalize(cross(abs(r.z)<abs(l.z)?r:l, abs(u.z)<abs(w.z)?u:w));
        vec2 g=mod(gl_FragCoord.xy,4.); float a0=(g.x*4.+g.y)*.3927+mod(g.x+g.y,2.)*.2, R=mix(.12,.75,smoothstep(.4,5.,z)), s=min(R*k/z,.16), o=0.;
        for(int i=0;i<12;i++){ float f=(float(i)+.6)/12., a=a0+float(i)*2.4; vec2 uv=v+vec2(cos(a),sin(a)*sz.x/sz.y)*s*f; vec3 q=at(uv)-p; float m=dot(q,q), h=max(0.,dot(q,n)-.012*z*.4-.004)/(m+.02*R)*smoothstep(R*R*1.6,0.,m); if(h>.02) h*=step(.93,texture2D(c,uv).a); o+=h; } // blades of grass are marked see-through and shade nothing
        o=clamp(1.-o*R*.34,.0,1.); gl_FragColor=vec4(vec3(mix(o,1.,smoothstep(18.,58.,z))),1.); } }`);
    this.uB = { t: val(null), e: val(new THREE.Vector2()), cut: val(1) };
    this.mB = pass(this.uB, `varying vec2 v; uniform sampler2D t; uniform vec2 e; uniform float cut; vec3 g(vec2 p){ vec3 c=min(texture2D(t,p).rgb,vec3(14.)); if(cut<=0.) return c; float l=max(c.r,max(c.g,c.b)); return c*max(0.,l-cut)/max(l,.001); }
      void main(){ vec3 c=g(v)*.204; for(int i=1;i<4;i++){ float w=i==1?.18:i==2?.124:.066; vec2 o=e*(float(i)*2.-.5); c+=(g(v+o)+g(v-o))*w; } gl_FragColor=vec4(c,1.); }`);
    this.mF = pass(this.u, `
      varying vec2 v; uniform sampler2D t,a,b; uniform vec3 lift,gain; uniform float con,sat,blur,time,tube,noise,fine,nv,ev,daz; uniform vec2 res,px;
      float bayer(vec2 p){ p=mod(p,4.); float x=p.x,y=p.y; vec4 a=y<1.?vec4(0,8,2,10):y<2.?vec4(12,4,14,6):y<3.?vec4(3,11,1,9):vec4(15,7,13,5); return (x<1.?a.x:x<2.?a.y:x<3.?a.z:a.w)/16.-.5; }
      float rnd(vec2 p){ return fract(sin(dot(p,vec2(12.9898,78.233)))*43758.5453); }
      void main(){
        vec2 d=v-.5; vec3 c;
        if(blur>.01){ c=vec3(0.); for(int i=0;i<7;i++){ float k=float(i)/6.-.5; c+=texture2D(t,v+d*k*blur*.12+vec2(sin(time*2.)*blur*.004,0.)).rgb; } c/=7.; } else if(tube>.02){ vec2 q=d*vec2(res.x>0.?1.7:1.,1.); float k=smoothstep(.2,.52,length(q))*tube; c=texture2D(t,v).rgb; if(k>.01){ for(int i=0;i<8;i++){ float a=float(i)*.785; c+=texture2D(t,v+vec2(cos(a)*.6,sin(a))*k*.011).rgb; } c/=9.; } c*=1.-k*.55; }
        else { c=texture2D(t,v).rgb; if(fine>.5){ vec3 n=min((texture2D(t,v+vec2(px.x,0.)).rgb+texture2D(t,v-vec2(px.x,0.)).rgb+texture2D(t,v+vec2(0.,px.y)).rgb+texture2D(t,v-vec2(0.,px.y)).rgb)*.25,vec3(4.)); vec3 s=min(c,vec3(4.)); c+=clamp((s-n)*.42,-.18*s,.22*s); } }
        if(fine>.5){ float o=0.; for(int i=0;i<4;i++) o+=texture2D(a,v+vec2(i<2?-1.:1.,i==0||i==2?-1.:1.)*px*2.).r; o*=.25; c*=mix(o,1.,clamp(dot(c,vec3(.33))*.35-.1,0.,.75)); c+=texture2D(b,v).rgb*.55; }
        if(noise>.01){ float ln=sin(v.y*900.)*.5+.5, n=rnd(floor(v*vec2(320.,200.))+floor(time*24.)); c=mix(c,vec3(dot(c,vec3(.3,.59,.11))),.55); c*=1.-ln*.16; c+=(n-.5)*noise*.5*(.15+c); if(n>1.-noise*.12) c+=.25; }
        if(nv>.01){ float l=dot(c,vec3(.35,.5,.15)); l=1.-exp(-l*26.); l+=(rnd(floor(v/px*.6)+floor(time*30.))-.5)*.16*(1.1-l); c=mix(c,vec3(.12,1.,.3)*l*.85+vec3(.25)*l*l,nv); c*=mix(1.,smoothstep(.62,.5,length(d*vec2(1.25,1.))),nv); }
        c*=ev; if(daz>.004) c+=vec3(1.,.87,.66)*daz*(.3+.9*exp(-dot(d,d)*7.));
        c=max(c,0.); c=(c*(2.51*c+.03))/(c*(2.43*c+.59)+.14); c=clamp(c,0.,1.); c=pow(c,vec3(1./2.2));
        float l=dot(c,vec3(.3,.59,.11)); if(nv<.5){ c=mix(vec3(l),c,1.02*sat); c*=mix(vec3(1.),gain,.85); c+=lift*(1.-l)*.9*sat; }
        c=pow(max(c,0.),vec3(con)); c=(c-.03)*1.045; c*=1.-dot(d,d)*.7;
        if(fine<.5) c=floor(c*30.+.5+bayer(gl_FragCoord.xy*res)*.8)/30.; else c+=(rnd(gl_FragCoord.xy+fract(time)*61.)-.5)*.016; gl_FragColor=vec4(c,1.);
      }`);
    this.scene = new THREE.Scene(); this.q = new THREE.Mesh(new THREE.PlaneGeometry(2, 2), this.mF); this.scene.add(this.q); this.q.frustumCulled = false; this.cam = new THREE.Camera(); this.look = 'day';
  }
  // Without the soft contact shadows, and with half the smoothing of edges
  simple(on) { this.bare = on; this.rt.samples = on ? 2 : 4; this.rt.dispose(); if (on) { const r = this.r, c = r.getClearColor(new THREE.Color()), a = r.getClearAlpha(); r.setRenderTarget(this.ao); r.setClearColor('#fff', 1); r.clear(); r.setRenderTarget(null); r.setClearColor(c, a); } }
  resize(w, h, lines, ease = 1, dense = 1) {
    const s = Math.min(dense, lines / h) * ease, W = Math.max(4, w * s & ~3), H = Math.max(4, h * s & ~3), fine = this.fine = lines > 450; this.u.fine.value = fine ? 1 : 0; this.rt.texture.magFilter = fine ? THREE.LinearFilter : THREE.NearestFilter; this.rt.dispose(); this.rt.setSize(W, H);
    this.ao.setSize(Math.max(1, W >> 1), Math.max(1, H >> 1)); if (this.bare) this.simple(true); for (const b of this.b) b.setSize(Math.max(1, W >> 2), Math.max(1, H >> 2)); const pr = this.r.getPixelRatio(); this.u.res.value.set(s / pr, s / pr); this.u.px.value.set(1 / W, 1 / H); this.uA.sz.value.set(W >> 1, H >> 1);
  }
  zone(p, dt) { const inside = Math.abs(p.x) < 15 && p.z > -16 && p.z < 4 && p.y < 3.5, g = !inside || this.war ? this.look !== 'day' ? GRADES[this.look] : this.war ? GRADES.war : GRADES.yard : p.x < 3 && p.z < -4 ? GRADES.shop : GRADES.office, k = Math.min(1, dt * 3); this.u.lift.value.lerp(_v.set(...g[0]), k); this.u.gain.value.lerp(_v.set(...g[1]), k); this.u.con.value += (g[2] - this.u.con.value) * k; }
  go(mat, to) { this.q.material = mat; this.r.setRenderTarget(to); this.r.render(this.scene, this.cam); }
  render(scene, cam) {
    const r = this.r; r.setRenderTarget(this.rt); r.render(scene, cam);
    if (this.fine) {
      const A = this.uA, B = this.uB, [x, y] = this.b, sh = r.shadowMap.autoUpdate; r.shadowMap.autoUpdate = false; A.inv.value.copy(cam.projectionMatrixInverse); A.k.value = cam.projectionMatrix.elements[0] * .5; if (!this.bare) this.go(this.mA, this.ao);
      B.t.value = this.rt.texture; B.cut.value = this.u.nv.value > .5 ? 9 : 1.15; B.e.value.set(1 / x.width, 0); this.go(this.mB, y); B.t.value = y.texture; B.cut.value = 0; B.e.value.set(0, 1 / x.height); this.go(this.mB, x); B.t.value = x.texture; B.e.value.set(2.6 / x.width, 0); this.go(this.mB, y); B.t.value = y.texture; B.e.value.set(0, 2.6 / x.height); this.go(this.mB, x); r.shadowMap.autoUpdate = sh;
    }
    this.go(this.mF, null);
  }
}
const _v = new THREE.Vector3();
