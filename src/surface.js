// What things are made of. One small tiling texture holds four kinds of grain; the shader lays it over a model from three sides, in
// the model's own space, and turns it into weave, pores, brushed steel, wood or weathered paint depending on the surface number that
// mesh.js stores with every corner. No model needs its own texture or unwrapping.
import * as THREE from 'three';

const N = 256;
let _t;
export function grain() { // r: fine speckle, g: woven thread, b: scratches, a: soft blotches
  if (_t) return _t; const d = new Uint8Array(N * N * 4), rnd = (s => () => ((s = (s * 1664525 + 1013904223) >>> 0) / 4294967296))(4242);
  const layer = f => { const g = new Float32Array(f * f); for (let i = 0; i < g.length; i++) g[i] = rnd(); return (x, y) => { const u = x / N * f, v = y / N * f, i = Math.floor(u), j = Math.floor(v), a = u - i, b = v - j, s = a * a * (3 - 2 * a), t = b * b * (3 - 2 * b), G = (p, q) => g[(q % f) * f + p % f]; return (G(i, j) * (1 - s) + G(i + 1, j) * s) * (1 - t) + (G(i, j + 1) * (1 - s) + G(i + 1, j + 1) * s) * t; }; };
  const A = [layer(4), layer(9), layer(19), layer(41)], F = [layer(64), layer(128)], scr = new Float32Array(N * N);
  for (let i = 0; i < 260; i++) { let x = rnd() * N, y = rnd() * N; const a = rnd() * 6.283, L = 8 + rnd() * 70, w = .25 + rnd() * .75; for (let k = 0; k < L; k++) { x += Math.cos(a); y += Math.sin(a); const q = ((y | 0) & N - 1) * N + ((x | 0) & N - 1); scr[q] = Math.max(scr[q], w * Math.sin(k / L * 3.14)); } }
  for (let y = 0; y < N; y++) for (let x = 0; x < N; x++) {
    const i = (y * N + x) * 4, f = F[0](x, y) * .45 + F[1](x, y) * .35 + rnd() * .2, th = x % 8 / 8, tv = y % 8 / 8, over = ((x >> 3) + (y >> 3)) & 1, wv = over ? Math.sin(tv * 3.14159) * .85 + .15 * Math.sin(th * 6.283) : Math.sin(th * 3.14159) * .85 + .15 * Math.sin(tv * 6.283), b = A[0](x, y) * .47 + A[1](x, y) * .33 + A[2](x, y) * .165 + A[3](x, y) * .035;
    d[i] = f * 255; d[i + 1] = Math.max(0, wv) * 215 + rnd() * 40; d[i + 2] = Math.min(255, scr[y * N + x] * 230 + rnd() * 18); d[i + 3] = Math.max(0, Math.min(1, (b - .5) * 1.7 + .5)) * 255;
  }
  _t = new THREE.DataTexture(d, N, N); _t.wrapS = _t.wrapT = THREE.RepeatWrapping; _t.magFilter = THREE.LinearFilter; _t.minFilter = THREE.LinearMipmapLinearFilter; _t.generateMipmaps = true; _t.anisotropy = 2; _t.needsUpdate = true; return _t;
}

let one = false; export const plain = on => { one = on; }; // look the grain up from one side instead of three
const VERT = 'attribute float surf; varying float vS; varying vec3 vO; varying vec3 vN0;\n';
const FRAG = `#define MEAN vec4(.5,.53,.09,.565)
uniform sampler2D dtl; varying float vS; varying vec3 vO; varying vec3 vN0; float gRough=1., gMetal=0., gH=0., gK=0.;

#ifdef ONE
vec4 tri(vec3 p, vec3 w){ vec2 q=w.x>w.y&&w.x>w.z?p.zy:w.y>w.z?p.xz:p.xy; vec3 dx=dFdx(p), dy=dFdy(p); bool X=w.x>w.y&&w.x>w.z, Y=!X&&w.y>w.z; return textureGrad(dtl,q,X?dx.zy:Y?dx.xz:dx.xy,X?dy.zy:Y?dy.xz:dy.xy); }
#else
vec4 tri(vec3 p, vec3 w){ vec3 dx=dFdx(p), dy=dFdy(p); float far=smoothstep(.25,.6,sqrt(max(dot(dx,dx),dot(dy,dy)))); if(far>=1.) return MEAN; vec4 t=vec4(0.); if(w.x>.02) t+=textureGrad(dtl,p.zy,dx.zy,dy.zy)*w.x; if(w.y>.02) t+=textureGrad(dtl,p.xz,dx.xz,dy.xz)*w.y; if(w.z>.02) t+=textureGrad(dtl,p.xy,dx.xy,dy.xy)*w.z; return mix(t,MEAN,far); }
#endif
`; export const BUMP = `varying vec3 vViewPosition;
vec3 bumped(vec3 n, float h, float fd){ vec3 sx=dFdx(-vViewPosition), sy=dFdy(-vViewPosition), a=cross(sy,n), b=cross(n,sx); float det=dot(sx,a)*fd; vec3 g=sign(det)*(dFdx(h)*a+dFdy(h)*b); vec3 r=abs(det)*n-g; float l=dot(r,r); return l>1e-30&&l<1e20?r/sqrt(l):n; }
`;
// Kinds 12 and 13 are the same timber as 3 with its grain running along X or Y. c is the colour so far. Each branch sets how rough and how metallic the spot is, and its height for the light to catch
// Where the grain is finer than the dots on the screen, tri() gives its average without looking it up
const SKINS = `
{ float k=floor(vS+.5); gK=k; vec3 w=pow(abs(normalize(vN0+1e-5)),vec3(4.)); w/=w.x+w.y+w.z; vec3 c=diffuseColor.rgb; float ln=length(vN0), edge=smoothstep(.03,.2,1.-ln); float wet=smoothstep(.0,.03,c.r*.4-c.g-c.b);
  if(k==1.){ vec4 a=tri(vO*7.,w), b=tri(vO*vec3(46.,46.,9.),w); float wear=smoothstep(.5,.72,a.a+edge*.5-.1); c*=1.35+.8*a.a+.3*b.r; c=mix(c,max(c*2.1,vec3(.115,.112,.105)),edge*wear*.8+a.b*.18); gMetal=.82; gRough=mix(.5,.34,b.r)+a.a*.12-edge*wear*.1-a.b*.1; gH=(b.r-.5)*.00008; }
  else if(k==2.){ vec4 a=tri(vO*38.,w), b=tri(vO*5.,w); c*=.8+.24*a.r+.16*b.a; c=mix(c,c*1.55+.012,edge*.45); gRough=.56+.2*a.r-b.a*.1; gH=(a.r-.5)*.00022; }
  else if(k==3.||k>11.5){ vec3 o=k==12.?vO.zyx:k==13.?vO.xzy:vO, u=k==12.?w.zyx:k==13.?w.xzy:w; vec4 a=tri(o*vec3(26.,26.,2.6),u), b=tri(o*vec3(9.,9.,1.1),u), s=tri(vO*6.,w); float g=smoothstep(.25,.8,b.a*.65+a.a*.45); c*=mix(.55,1.32,g); c*=.88+.24*a.r; c=mix(c,c*.45,smoothstep(.62,.3,s.a)*.25); c=mix(c,c*1.5+.02,edge*.35); gRough=.5+.25*(1.-g)-edge*.06; gH=(g-.5)*.00028; }
  else if(k==4.){ vec4 a=tri(vO*21.,w), b=tri(vO*3.1+.31,w), d=tri(vO*vec3(4.2,1.7,4.2),w); float f=d.a; c*=.74+.3*a.g+.1*a.r; c*=.8+.38*b.a; c*=.82+.36*smoothstep(.2,.75,f); gRough=.94; gH=a.g*.00035+f*.0055; }
  else if(k==5.){ vec4 a=tri(vO*27.,w), b=tri(vO*5.3,w); c*=.9+.2*a.r; c=mix(c,c*vec3(1.14,.8,.72),smoothstep(.45,.8,b.a)*.5); c=mix(c,c*vec3(.86,.9,.84),smoothstep(.45,.15,b.a)*.35); gRough=.44+.2*a.r+.08*b.a; gH=(a.r-.5)*.0004; }
  else if(k==6.){ vec4 a=tri(vO*31.,w), b=tri(vO*6.,w); c*=.72+.42*b.a+.16*a.r; c=mix(c,c*2.+.03,edge*.35+smoothstep(.7,.95,b.b)*.2); gRough=.62-.16*b.a+.12*a.r; gH=a.r*.0004+b.a*.0008; }
  else if(k==7.){ vec4 a=tri(vO*.9,w), b=tri(vO*4.3,w), d=tri(vO*13.,w); float chip=smoothstep(.63,.7,a.a*.55+b.a*.35+edge*.32+d.r*.08), dirt=smoothstep(.3,.8,b.a)*.5+smoothstep(1.1,.1,vO.y)*.35; c*=.84+.28*a.a+.1*d.r; c=mix(c,vec3(.13,.088,.055)*(.6+.8*d.r),clamp(dirt,0.,.75)*.6); c=mix(c,mix(vec3(.17,.075,.035),vec3(.2,.19,.18),d.r),chip); gRough=mix(.62,.7,dirt)-.1*d.b; gMetal=mix(.15,.6,chip); gH=-chip*.0008+(d.r-.5)*.0002; }
  else if(k==8.){ vec4 a=tri(vO*.7,w), b=tri(vO*3.3,w), d=tri(vO*11.,w); c*=.62+.5*a.a+.2*b.a; c*=.84+.32*d.r; c=mix(c,c*vec3(.72,.8,.58),smoothstep(.55,.8,b.a)*step(.3,vN0.y)*.6); gRough=.95; gH=b.a*.014+d.r*.004; }
  else if(k==9.){ gRough=.07; gMetal=.1; }
  else if(k==10.){ vec4 a=tri(vO*vec3(95.,7.,95.),w), b=tri(vO*9.,w); c*=.45+.95*a.r; c*=.8+.35*b.a; gRough=.55; gH=a.r*.0016; }
  else if(k==11.){ vec4 a=tri(vO*1.3,w), b=tri(vO*7.,w); c*=.7+.4*a.a+.25*b.r; gRough=.97; gH=a.a*.03+b.r*.005; }
  else { vec4 a=tri(vO*2.3,w), b=tri(vO*11.,w); c*=.84+.22*a.a+.12*b.r; c=mix(c,c*1.35+.01,edge*.3); gRough=.66+.12*b.r; gH=(b.r-.5)*.0002; }
  if(k==4.||k==5.||k==6.){ gRough=mix(gRough,.16,wet*.85); c=mix(c,c*vec3(.8,.45,.45),wet*.4); }
  diffuseColor.rgb=max(c,0.); }
/*after*/
`;
// Patch a standard material. more(s) can add to the shader afterwards
export function surfaced(mat, more) {
  const map = { value: grain() }; mat.onBeforeCompile = s => {
    s.uniforms.dtl = map; s.vertexShader = VERT + s.vertexShader.replace('#include <begin_vertex>', '#include <begin_vertex>\n vS=surf; vO=position; vN0=normal;');
    s.fragmentShader = (one ? '#define ONE\n' : '') + FRAG + s.fragmentShader.replace('varying vec3 vViewPosition;', BUMP).replace('#include <color_fragment>', '#include <color_fragment>\n/*tint*/' + SKINS).replace('#include <roughnessmap_fragment>', 'float roughnessFactor=clamp(gRough,.06,1.);').replace('#include <metalnessmap_fragment>', 'float metalnessFactor=gMetal;')
      .replace('#include <opaque_fragment>', 'outgoingLight=clamp(outgoingLight,0.,400.);\n#include <opaque_fragment>').replace('#include <normal_fragment_maps>', '#include <normal_fragment_maps>\n normal=bumped(normal,gH,faceDirection);')
      // Light goes a little way into skin and comes out red
      .replace('#include <lights_fragment_end>', '#include <lights_fragment_end>\n if(gK==5.){ float l=dot(reflectedLight.directDiffuse,vec3(.33)); float lit=dot(diffuseColor.rgb,vec3(.33)); reflectedLight.directDiffuse+=diffuseColor.rgb*vec3(.5,.1,.05)*l*(1.-smoothstep(.0,lit+.05,l))*.6; }');
    more?.(s);
  }; mat.customProgramCacheKey = () => 'surf' + (more ? more.toString().length + more.name : 0) + (one ? 'x' : ''); return mat;
}
