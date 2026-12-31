// What gets into cloth: blood, mud and water. Every corner of a body, a vest, a helmet or a gun carries four numbers: how much blood is
// there, how fresh it is, how much dirt, and how dry it is. The shader breaks them up with the weave, so an edge creeps along the threads.
import * as THREE from 'three';
import { V, Q, clamp, rand, STATIC, HULL } from './physics.js';

const _l = V(), _q = Q(), _w = V();
export const of = g => { if (g.soak) return g.soak; const n = g.attributes.position.count, a = new Uint8Array(n * 4); for (let i = 3; i < a.length; i += 4) a[i] = 255; g.setAttribute('soak', new THREE.BufferAttribute(a, 4, true)); return (g.soak = a); };
// Added to the shader of bodies and of everything you can pick up. Something never touched has no such numbers and reads 0,0,0,1
export function soaked(s) {
  s.vertexShader = 'attribute vec4 soak; varying vec4 vSoak;\n' + s.vertexShader.replace('#include <begin_vertex>', '#include <begin_vertex>\n vSoak=soak;');
  s.fragmentShader = 'varying vec4 vSoak;\n' + s.fragmentShader.replace('/*after*/', `
  if(vSoak.x>.004||vSoak.z>.004||vSoak.w<.996){ vec3 sw=pow(abs(normalize(vN0+1e-5)),vec3(4.)); sw/=sw.x+sw.y+sw.z; vec4 s1=tri(vO*6.3+.17,sw), s2=tri(vO*24.,sw); float cl=gK==4.?1.:gK==6.?.6:gK==5.?.12:.05, n=s1.a*.5+s2.a*.34+s2.g*.16;
    float wa=1.-vSoak.w; vec3 c=diffuseColor.rgb; c*=mix(1.,.5,wa*cl); gRough=mix(gRough,.3+.25*cl,wa*.85);
    float di=smoothstep(.0,.3,vSoak.z*1.25-n*.72); c=mix(c,mix(vec3(.105,.075,.048),vec3(.19,.145,.098),n)*(1.-.45*wa),di*.86); gRough=mix(gRough,.96-.4*wa,di);
    float b=vSoak.x*1.36-n*.5-(tri(vO*2.1+.4,sw).a-.35)*.55, e=smoothstep(.0,mix(.05,.16,cl),b), deep=smoothstep(.08,.55,b), old=1.-vSoak.y, rim=e*(1.-smoothstep(.06,.2,b))*old;
    vec3 fresh=mix(mix(vec3(.27,.014,.012),vec3(.15,.008,.008),cl),mix(vec3(.085,.003,.004),vec3(.05,.0022,.003),cl),deep), dry=mix(vec3(.13,.034,.022),vec3(.046,.012,.009),deep); vec3 k=mix(fresh,dry,old); k*=mix(1.,.62+.76*s2.g,cl); k*=mix(1.,clamp(.42+dot(c,vec3(1.1)),.42,1.),cl); k=mix(k,k*.55,rim);
    c=mix(c,k+c*.1*cl,e*mix(.72,.96,max(deep,cl*.7))); gRough=mix(gRough,mix(.9,mix(.16,.58,cl),vSoak.y),e); gMetal*=1.-e; diffuseColor.rgb=c; }`);
}
// Put r metres of something round a point in the model's own space. ch 0 blood, 2 dirt. Runs down more than up. True if anything changed
export function blot(g, x, y, z, r, amt = 1, ch = 0, down = true) {
  const P = g.attributes.position, S = of(g); let near = -1, nd = .004 + r * r * 2, ch1 = false; for (let i = 0; i < P.count; i++) {
    const dx = P.getX(i) - x, dy = P.getY(i) - y, dz = P.getZ(i) - z, d2 = dx * dx + (down ? dy < 0 ? dy * dy * .5 : dy * dy * 1.4 : dy * dy) + dz * dz; if (d2 < nd) { nd = d2; near = i; } if (d2 >= r * r) continue; const v = Math.min(1, (1 - Math.sqrt(d2) / r) * 1.7) * amt * 255, k = i * 4; if (v > S[k + ch]) { S[k + ch] = v; ch1 = true; } if (!ch && v > 30) S[k + 1] = 255;
  }
  if (!ch1 && near >= 0) { const k = near * 4, v = amt * 215; if (v > S[k + ch]) { S[k + ch] = v; if (!ch) S[k + 1] = 255; ch1 = true; } } // a drop smaller than the gap between two corners still lands somewhere
  if (ch1) g.attributes.soak.needsUpdate = true; return ch1;
}
const worn = (c, p) => { const L = [p.mesh.geometry], G = c.gear || {}; if (p.name === 'chest' && G.vest) L.push(G.vest.geometry); if (p.name === 'head') { if (G.helm) L.push(G.helm.geometry); if (G.hat) L.push(G.hat.geometry); } if (/hand/.test(p.name)) c.hands[p.name.slice(-1)].fingers?.traverse(o => o.isMesh && L.push(o.geometry)); return L; };
const own = (p, at) => _l.copy(at).sub(p.p).applyQuaternion(_q.copy(p.q).invert());
export function mark(c, p, at, r, amt = 1, ch = 0, wide = true) {
  if (!ch && !c.game.gore) return; for (const q of wide && r > .085 ? [p, p.parent, ...p.kids] : [p]) {
    if (!q?.attached || q !== p && !p.attached) continue; const l = own(q, at); if (l.length() > r + .42) continue; const { x, y, z } = l;
    for (const g of worn(c, q)) { if (g !== q.mesh.geometry && /hand/.test(q.name)) { if (r > .03) blot(g, 0, -.03, 0, .12, amt * rand(.4, .9), ch, false); } else blot(g, x, y, z, r, amt, ch); }
  }
}
// Drops thrown out of a wound land on whoever and whatever is close by, on the shooter as well
export function spatter(G, from, way, n, range, wide, src) {
  if (!G.gore) return; for (let i = 0; i < n; i++) {
    _w.copy(way).add({ x: rand(-wide, wide), y: rand(-wide, wide) - .1, z: rand(-wide, wide) }).normalize(); const h = G.phys.cast(from, _w, range, 0xffff & ~HULL & ~(src?.bit || 0)); if (!h) continue; const m = h.meta, at = V().copy(from).addScaledVector(_w, h.t), r = rand(.008, .03), k = rand(.6, 1);
    if (m.char && !m.char.far) mark(m.char, m.char.parts[m.part], at, r, k, 0, false); else if (m.item?.gunMesh) smear(m.item, at, r, k);
  }
}
export function smear(it, at, r, k, ch = 0) { const o = _l.copy(at).sub(it.body.translation()).applyQuaternion(_q.copy(it.body.rotation()).invert()); blot(it.gunMesh.geometry, o.x, o.y, o.z, r, k, ch, false); }

// The slow part, one limb at a time: it dries, it washes out, and whoever lies on the ground takes some of it along
export function linen(c, dt) {
  const G = c.game; if ((c.linT = (c.linT || rand(.1)) - dt) > 0) return; c.linT = .11; const p = c.list[c.linI = ((c.linI || 0) + 1) % c.list.length]; if (!p.attached) return; const M = G.map, S = M.surface ? M.surface(p.p.x, p.p.z) : -99, under = S > p.p.y - .25;
  if (c.linI === 0) { c.sogged = c.sogSum / c.list.length || 0; c.sogSum = 0; c.inRain = G.wet && !G.phys.cast(c.eye, { x: 0, y: 1, z: 0 }, 14, STATIC); }
  const v = p.v.length(); if (c.state === 'down' && !under || /foot|shin/.test(p.name) && c.grounded && v > 1 && Math.random() < .2) { // on the floor, or walking through the wet
    const h = G.phys.cast(p.p, { x: 0, y: -1, z: 0 }, .32, STATIC); if (h && h.n.y > .5) { const at = V(p.p.x, p.p.y - h.t, p.p.z), soil = h.meta.surf === 'dirt', lying = c.state === 'down'; if (lying && G.gore && G.fx.isWet(at)) mark(c, p, at, .13, .8, 0, false); if (soil || lying) mark(c, p, at, lying ? .13 : .07, clamp((soil ? .3 : .12) + v * .2, 0, soil ? G.wet ? 1 : .8 : .4), 2, false); }
  }
  const rain = c.inRain, need = under || rain; let sum = 0; for (const g of worn(c, p)) {
    if (!g.soak && !need) continue; const a = of(g), P = g.attributes.position, n = P.count, q = p.q, uy = [2 * (q.x * q.y + q.w * q.z), 1 - 2 * (q.x * q.x + q.z * q.z), 2 * (q.y * q.z - q.w * q.x)]; let any = false;
    for (let i = 0, k = 0; i < n; i++, k += 4) {
      if (under && p.p.y + P.getX(i) * uy[0] + P.getY(i) * uy[1] + P.getZ(i) * uy[2] < S) { if (a[k + 3] > 6 || a[k] || a[k + 2]) { a[k + 3] = 0; a[k] *= .86; a[k + 2] *= .7; any = true; } continue; }
      if (rain) { if (a[k + 3] > 70) { a[k + 3] -= 5; any = true; } if (a[k]) { a[k] -= Math.random() < .25 ? 1 : 0; any = true; } if (a[k + 2] && Math.random() < .3) a[k + 2]--; } else if (a[k + 3] < 255) { a[k + 3] = Math.min(255, a[k + 3] + 3); any = true; }
      if (a[k + 1] && a[k]) { a[k + 1] = Math.max(0, a[k + 1] - 5); any = true; } // blood is brown in a minute and a half
    }
    if (g === p.mesh.geometry) sum = 1 - a[3 + 4 * (n >> 1)] / 255; if (any) g.attributes.soak.needsUpdate = true;
  }
  c.sogSum = (c.sogSum || 0) + sum;
}
