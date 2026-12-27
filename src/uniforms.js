// What people wear to a fight: camouflage patterns, uniforms made from them, headgear, and what each job carries on its back.
import * as THREE from 'three';
import { Kit, loft, dense, CLOTH, POLY, METAL, PLAIN, LEATHER, GLOSS } from './mesh.js';

// Four colours from the ground up, then how the blotches are cut: 0 soft, 1 in squares, 2 drawn out into stripes, 3 small and dense
export const CAMO = [null, null, null,
  ['Arid', ['#c2a77d', '#a98a5e', '#8a6b48', '#d9c7a2'], 0, 1],
  ['Mixed', ['#a39671', '#6f7550', '#5a4632', '#3b3a2a'], 0, 1.25],
  ['Marsh squares', ['#8b936b', '#5d6b45', '#6a563b', '#23261d'], 1, 1],
  ['City squares', ['#a3a8aa', '#6e757a', '#474c51', '#1d1f22'], 1, 1],
  ['Winter', ['#e4e7e6', '#d3d8d8', '#8f9998', '#4a5352'], 0, .8],
  ['Tiger', ['#8f8f5a', '#55653a', '#5c4a2c', '#14150f'], 2, 1],
  ['Speckle', ['#7d8052', '#46572f', '#6b4a30', '#1b1d15'], 3, 1],
  ['Autumn', ['#b08a4e', '#7a5a2e', '#8d4426', '#33291b'], 3, .75],
  ['Night', ['#3b434f', '#262d38', '#1b2029', '#0d0f13'], 1, .8],
  ['Jungle', ['#75824e', '#3d5236', '#5b4a30', '#16180f'], 0, 1.1],
];
const B = '#bdbdb8'; // cloth that gets its colour from a pattern
// 0 leaves it to the side. war: who tends to wear it on the battlefield
export const UNIFORMS = [
  { name: "Your side's own" },
  { name: 'Field green', war: 0, camo: 2, top: '#6d7350', leg: '#6d7350', kit: '#3a4230', pot: '#4a4f2c', boot: '#1c1712' },
  { name: 'Arid', war: 0, camo: 3, top: B, leg: B, kit: '#8a7550', pot: B, boot: '#8f7550', glove: '#6d5a3c' },
  { name: 'Mixed terrain', war: 0, camo: 4, top: B, leg: B, kit: '#5f5a40', pot: B, boot: '#4a3b28', glove: '#4b4433' },
  { name: 'Marsh squares', war: 0, camo: 5, top: B, leg: B, kit: '#454c36', pot: B, boot: '#1c1712', glove: '#23261d' },
  { name: 'City squares', war: 0, camo: 6, top: B, leg: B, kit: '#33383d', pot: B, boot: '#131415', glove: '#1b1d20' },
  { name: 'Winter white', camo: 7, top: B, leg: B, kit: '#c9cdca', pot: B, boot: '#3a3d3c', glove: '#d8dbd8' },
  { name: 'Night', camo: 11, top: B, leg: B, kit: '#1a1d22', pot: B, boot: '#0e0f11', glove: '#121316', mask: '#0f1013' },
  { name: 'Tiger', war: 1, camo: 8, top: B, leg: B, kit: '#4a4a2f', pot: '#4c4f3a', boot: '#1c1611' },
  { name: 'Speckle', war: 1, camo: 9, top: B, leg: B, kit: '#4c5136', pot: B, boot: '#1c1611', glove: '#2b2a20' },
  { name: 'Autumn', war: 1, camo: 10, top: B, leg: B, kit: '#5a4529', pot: '#5a4a30', boot: '#2b1f14' },
  { name: 'Jungle', war: 1, camo: 12, top: B, leg: B, kit: '#38482c', pot: B, boot: '#1c1611' },
  { name: 'Old wool', war: 1, camo: 0, top: '#5d5a3a', leg: '#4a4632', kit: '#54492f', pot: '#5a5638', boot: '#1c1611' },
  { name: 'Black kit', camo: 0, top: '#1d1f22', leg: '#1a1b1e', kit: '#121315', pot: '#17181a', boot: '#0e0f10', glove: '#121315', mask: '#0c0c0d' },
  { name: 'Hired hand', camo: 0, top: '#6b6f72', leg: '#a08a62', kit: '#5f5136', pot: '#4b4433', boot: '#6b4f33', hat: 'cap' },
];
export const HATS = [null, 'boonie', 'cap', 'beret', 'peaked', 'wrap', 'beanie', 'hood'], HAT_NAME = { boonie: 'Sun hat', cap: 'Cap', beret: 'Beret', peaked: 'Peaked cap', wrap: 'Headcloth', beanie: 'Wool hat', hood: 'Leaf hood' };
// Jobs, and what shows them
export const JOBS = { rifle: 'Rifle', medic: 'Medic', gunner: 'Machine gunner', sharp: 'Sharpshooter', radio: 'Radio', lead: 'Squad leader', breach: 'Assault' };

const dim = (c, k) => '#' + new THREE.Color(c).multiplyScalar(k).getHexString();
export function dressUp(o, uni, job, rnd, war) { // lay a uniform over the outfit a seed gave
  const u = UNIFORMS[uni]; if (!u || !uni) { if (war) role(o, job, rnd); return o; }
  Object.assign(o, { style: 'plain', stripe: null, yoke: null, shirt: null, hood: undefined, camo: u.camo, top: u.top, leg: u.leg, kit: u.kit, pot: u.pot, boot: u.boot, hat: u.hat || null, uni }); if (u.glove && rnd() < .75) o.glove = u.glove; if (u.mask && rnd() < .8) o.mask = u.mask; else if (o.mask) o.mask = dim(u.kit, .55); role(o, job, rnd); return o;
}
function role(o, job, rnd) {
  o.job = job || 'rifle'; const drab = o.camo ? dim(o.kit, .8) : o.top; if (rnd() < .3) o.scarf = rnd.pick(['#7a6a48', '#5b6142', '#8d8570', '#3f4238']);
  if (job === 'medic') { o.cross = true; o.pack = '#5b6142'; o.mask = null; o.scarf = null; } else if (job === 'radio') { o.pack = drab; o.aerial = true; } else if (job === 'sharp') { o.leaves = true; o.hat = 'hood'; o.helm = 0; o.vest = Math.min(o.vest, 1); o.mask = o.mask || '#2f3324'; } else if (job === 'lead') { o.hat = o.team === 1 ? 'peaked' : 'beret'; o.helm = rnd() < .5 ? 0 : o.helm; o.mask = null; o.glasses = rnd() < .5; } else if (job === 'gunner') o.belts = true; else if (job === 'breach') { o.vest = 3; o.helm = 3; }
  else if (rnd() < .25) o.pack = drab; if (!o.hat && rnd() < .5) o.hat = rnd.pick(['boonie', 'cap', 'wrap', 'beanie']); return o;
}

// ---- things worn over the body ----
export function leaves(k, o, spots, rnd, len = .09) { // strips of cloth and grass tied to a net
  const c = o.camo === 7 ? ['#d8dbd8', '#b9bfbc', '#8f9998'] : o.camo === 3 ? ['#a98a5e', '#8a6b48', '#6d5a3c'] : ['#5d6b3d', '#46572f', '#7a7442', '#4a4028', '#38452a']; k.of(CLOTH); for (const [x, y, z, nx, nz] of spots) { const L = len * rnd(.6, 1.3), a = Math.atan2(nx, -nz), g = new THREE.PlaneGeometry(rnd(.008, .018), L, 1, 3), p = g.attributes.position; for (let i = 0; i < p.count; i++) { const t = .5 - p.getY(i) / L; p.setZ(i, -.012 - .02 * Math.sin(t * 2.6)); p.setX(i, p.getX(i) * (1 - t * .5) + rnd(-.004, .004)); } g.translate(0, -L * .45, 0); g.computeVertexNormals(); const q = g.clone(); q.setIndex([...g.index.array].reverse()); q.computeVertexNormals(); const col = rnd.pick(c), t = rnd(-.35, .35); k.add(g, col, x, y, z, 0, -a, t).add(q, col, x, y, z, 0, -a, t); }
}
export function backpack(k, o) {
  const c = o.pack, d = dim(c, .75), y = -.02, z = .235; k.of(CLOTH).add(loft(dense([[-.17, .1, .05, 0, 0, d], [-.16, .125, .068, 0, 0, c], [-.05, .134, .078, 0, 0, c], [.08, .13, .074, 0, 0, c], [.14, .112, .062, 0, 0, c], [.16, .07, .04, 0, 0, d]], 18), 26, .5, (a, v) => .004 * Math.sin(v * 70) * Math.sin(a * 2)), null, 0, y, z).box(.2, .1, .035, d, 0, y - .06, z + .078).box(.07, .11, .04, d, .145, y - .05, z).box(.07, .11, .04, d, -.145, y - .05, z); for (const x of [-.05, .05]) k.box(.018, .3, .006, dim(c, .55), x, y, z + .085); k.ycyl(.045, .24, d, 0, 0, 0, .045, 14); k.g.pop(); k.xcyl(.045, .25, d, 0, y + .185, z - .005, .045, 16);
  for (const x of [-1, 1]) k.strap([[x * .07, .16, .17], [x * .1, .235, .06], [x * .105, .245, -.03], [x * .11, .16, -.15], [x * .13, .02, -.15]], .04, .01, dim(c, .7));
  if (o.cross) k.of(PLAIN).box(.09, .09, .002, '#e9e6da', 0, y + .06, z + .081).box(.062, .02, .003, '#b3261e', 0, y + .06, z + .082).box(.02, .062, .003, '#b3261e', 0, y + .06, z + .082); if (o.aerial) k.of(POLY).box(.15, .2, .06, '#2c3126', 0, y - .01, z + .02).ycyl(.004, .62, '#0d0e0f', .1, y + .45, z, .0018, 6).of(METAL).ycyl(.009, .05, '#4b4d50', .1, y + .15, z, .009, 10); k.of();
}
export function scarf(k, c) { k.of(CLOTH).add(loft(dense([[.19, .09, .085, 0, .006, dim(c, .7)], [.2, .108, .102, 0, .002, c], [.225, .112, .108, 0, -.002, c], [.25, .1, .098, 0, .002, c], [.262, .083, .084, 0, .006, dim(c, .8)]], 14), 30, 0, (a, y) => .006 * Math.sin(y * 210 + a * 2.2 + Math.sin(a * 3)) + .004 * Math.sin(a * 5)), null).box(.075, .1, .016, c, .035, .16, -.128, .25, .1, .15).box(.05, .08, .014, dim(c, .85), -.01, .165, -.13, .2, -.1, -.2).of(); }
export function belts(k) { for (const s of [1, -1]) { const N = 34; for (let i = 0; i < N; i++) { const t = i / (N - 1), x = s * (.115 - t * .23), y = .17 - t * .34, z = -.158 - .012 * Math.sin(t * 3.14); k.of(METAL).cyl(.0042, .042, '#b08a3e', x, y, z, .0042, 7); const g = k.g[k.g.length - 1]; g.translate(-x, -y, -z); g.rotateY(Math.PI / 2 + s * .35); g.rotateZ(-s * .95); g.translate(x, y, z); if (s < 0) break; } if (s > 0) break; } k.of(); }

export function hatKit(o) {
  const k = new Kit(), t = o.hat, c = o.camo && t !== 'beret' && t !== 'peaked' && t !== 'beanie' ? o.top : { beret: o.team === 1 ? '#6b1f1c' : '#27364a', peaked: '#4a4a34', beanie: '#23261f', wrap: '#8d8262', cap: dim(o.kit, .95), boonie: dim(o.kit, 1.05) }[t] || o.top, d = dim(c, .72), W = (rings, n = 14, f = 0, sq = 0) => k.add(loft(dense(rings, n), 32, sq, f), null); k.of(CLOTH);
  if (t === 'boonie') { W([[.052, .098, .12, 0, .006, d], [.056, .098, .12, 0, .006, d], [.085, .094, .117, 0, .006, c], [.12, .086, .107, 0, .007, c], [.137, .066, .084, 0, .008, c], [.142, .02, .03, 0, .008, c]]); W([[.034, .163, .184, 0, .005, c], [.038, .166, .187, 0, .005, c], [.056, .128, .15, 0, .006, c], [.064, .098, .12, 0, .006, d]], 8, (a, y) => (y < .05 ? .007 * Math.sin(a * 3 + 1) : 0)); }
  else if (t === 'cap') { W([[.045, .088, .11, 0, .004, d], [.05, .091, .113, 0, .004, c], [.09, .09, .112, 0, .006, c], [.125, .073, .092, 0, .008, c], [.142, .03, .04, 0, .009, c], [.145, .008, .01, 0, .009, d]]); k.ball(.062, d, 0, .048, -.135, [1.22, .1, 1.05], 22).of(POLY).ball(.007, d, 0, .147, .008, [1, .5, 1], 8); }
  else if (t === 'beret') { W([[.04, .087, .109, 0, .004, '#15161a'], [.052, .089, .111, 0, .004, '#15161a'], [.058, .096, .117, .004, .004, c], [.082, .116, .126, .02, .006, c], [.1, .108, .118, .026, .008, c], [.112, .07, .08, .03, .01, c], [.114, .02, .03, .03, .01, c]], 16, (a, y) => (y > .06 ? .004 * Math.sin(a * 2 + 1.2) : 0)); k.of(METAL).ball(.012, '#c8a24a', -.035, .076, -.112, [1, 1.3, .4], 10); }
  else if (t === 'peaked') { W([[.04, .088, .11, 0, .004, '#8a1f1a'], [.066, .091, .113, 0, .004, '#8a1f1a'], [.069, .093, .115, 0, .004, c], [.1, .125, .142, 0, .0, c], [.108, .127, .144, 0, .0, c], [.116, .105, .12, 0, .004, c], [.124, .03, .04, 0, .008, c]], 18); k.of(GLOSS).ball(.066, '#0c0d0f', 0, .036, -.122, [1.12, .16, .85], 22).of(METAL).ball(.013, '#c8a24a', 0, .083, -.136, [1, 1.2, .4], 10); }
  else if (t === 'wrap') { W([[-.03, .086, .108, 0, .012, d], [-.02, .0935, .117, 0, .01, c], [.03, .093, .1155, 0, .008, c], [.06, .096, .12, 0, .005, c], [.1, .087, .109, 0, .007, c], [.13, .06, .08, 0, .009, c], [.147, .02, .03, 0, .01, c]], 24, (a, y) => (-Math.sin(a) > .35 && y < .046 ? -.03 : 0) + .005 * Math.sin(y * 170 + a * 1.6)); k.box(.06, .16, .014, c, .03, -.05, .125, -.12, 0, .1).box(.05, .13, .012, d, -.025, -.045, .122, -.1, 0, -.12); }
  else if (t === 'beanie') W([[.026, .085, .107, 0, .006, d], [.03, .091, .113, 0, .006, c], [.056, .092, .114, 0, .006, c], [.06, .087, .109, 0, .006, d], [.1, .084, .106, 0, .007, c], [.132, .058, .076, 0, .009, c], [.147, .016, .02, 0, .01, c]], 22, a => .0016 * Math.sin(a * 44));
  else if (t === 'hood') { W([[-.13, .085, .092, 0, .03, d], [-.12, .097, .106, 0, .028, c], [-.04, .099, .118, 0, .014, c], [.04, .1, .124, 0, .008, c], [.1, .091, .114, 0, .008, c], [.137, .062, .08, 0, .01, c], [.153, .018, .024, 0, .012, c]], 24, (a, y) => (-Math.sin(a) > .3 && y < .07 ? -.045 : 0) + .004 * Math.sin(y * 90 + a * 3)); const { rnd } = o, S = []; for (let i = 0; i < 90; i++) { const a = rnd(6.283), y = rnd(-.09, .145), r = Math.sqrt(Math.max(.08, 1 - Math.max(0, y / .155) ** 2)); if (-Math.sin(a) > .25 && y < .078) continue; const nx = Math.cos(a), nz = Math.sin(a); S.push([nx * .102 * r, y, .012 + nz * .124 * r, nx, nz]); } leaves(k, o, S, rnd, .07); }
  return k.of();
}
// The shader's table: colours by pattern, and how each is laid out
export function camoGLSL() {
  const c = new THREE.Color(), n = CAMO.length, P = [], K = []; for (let i = 0; i < n; i++) { const q = CAMO[i]; for (let j = 0; j < 4; j++) { c.set(q ? q[1][j] : '#888'); { const g = c.r * .3 + c.g * .59 + c.b * .11; c.lerp(new THREE.Color(g, g, g), .3); } P.push(`vec3(${[c.r, c.g, c.b].map(v => (v / .56).toFixed(4))})`); } K.push(`vec2(${(q ? q[2] : 0).toFixed(1)},${(q ? q[3] : 1).toFixed(2)})`); }
  return `const vec3 CP[${n * 4}]=vec3[${n * 4}](${P}); const vec2 CK[${n}]=vec2[${n}](${K});
vec3 camoAt(vec2 p, int i){ vec2 k=CK[i]; p*=k.y; vec2 dx=dFdx(p), dy=dFdy(p); if(k.x==1.){ p=(floor(p*78.)+.5)/78.; } else if(k.x==2.) { p*=vec2(.55,2.1); dx*=vec2(.55,2.1); dy*=vec2(.55,2.1); p.y+=.05*sin(p.x*9.); } else if(k.x==3.) { p*=2.3; dx*=2.3; dy*=2.3; } vec3 m=textureGrad(camoMap,p,dx,dy).rgb; if(k.x==1.) m=smoothstep(.35,.65,m); vec3 c=CP[i*4]; c=mix(c,CP[i*4+1],m.r); c=mix(c,CP[i*4+2],m.g); return mix(c,CP[i*4+3],m.b); }
`;
}
