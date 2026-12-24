// Visual segments for a character. One geometry per physics part, coloured per vertex so blood can soak in.
import * as THREE from 'three';
import { Kit, loft } from './mesh.js';
import { rand, pick } from './physics.js';

const SKIN = ['#d08a62', '#c27a52', '#dc9c74', '#a8683f', '#80502f'];
const HAIR = ['#0e0c0c', '#22170f', '#5a3a1c', '#0e0c0c', '#55504c'];
const FLESH = '#5e0a0a', BONE = '#d9cdb0';

export function outfit(team) {
  const o = { skin: pick(SKIN), hair: pick(HAIR), team, armor: 0, style: 'plain', camo: 0 };
  if (team === 0) { // response group: camo fatigues, blue or green plate vest, helmet, balaclava
    const g = rand() < .4;
    Object.assign(o, { top: g ? '#6d7350' : '#8d9fb0', leg: g ? '#6d7350' : '#8d9fb0', camo: g ? 2 : 1, boot: '#101012', glove: rand() < .5 ? '#1b1d20' : null, vest: pick(['#25424c', '#2a3d30', '#1f3440']), helmet: g ? '#4a4f2c' : '#3a4648', mask: '#0c0c0d', armor: 1 });
  } else if (team === 1) {
    o.style = pick(['track', 'track', 'track', 'blazer', 'coat']);
    if (o.style === 'track') { const t = pick([['#251f6b', '#e9e6de', '#5b2a62'], ['#173d2b', '#e9e6de', '#2c1a38'], ['#3a1540', '#c9c06a', '#1c5a3a'], ['#7a1a1a', '#e9e6de', '#1c1c20']]); Object.assign(o, { top: t[0], stripe: t[1], yoke: t[2], leg: rand() < .5 ? t[0] : pick(['#2d5a63', '#1c1c22']), boot: '#e6e2d8' }); }
    else if (o.style === 'blazer') Object.assign(o, { top: pick(['#8f1717', '#b0708c', '#7c2436']), shirt: pick(['#121214', '#e8e2d2']), leg: '#17171b', boot: '#1a1210' });
    else Object.assign(o, { top: '#1b2226', shirt: '#3a1c3c', leg: '#121216', boot: '#111113' });
    o.mask = rand() < (o.style === 'blazer' ? .25 : .7) ? '#0c0c0d' : null;
    o.vest = o.style === 'track' && rand() < .4 ? '#2c2f22' : null; o.armor = o.vest ? .6 : 0; if (!o.mask) o.hair = pick(HAIR);
  } else if (team === 3) { // ordinary people
    const s = rand(); if (s < .3) Object.assign(o, { style: 'blazer', top: pick(['#5a5648', '#39404a', '#6b4a3a']), shirt: pick(['#e8e2d2', '#9fb0bd', '#c9b48a']), leg: pick(['#2b2b30', '#4a4438']) }); else if (s < .5) Object.assign(o, { style: 'coat', top: pick(['#6d5a3c', '#2f3b46', '#5b2f2f']), shirt: pick(['#d8d2c2', '#7d8a62']), leg: '#26282c' }); else Object.assign(o, { top: pick(['#8a3b2e', '#3f6b6a', '#c7a045', '#5a6e3c', '#7a5a86', '#b9b4a6', '#34507a']), leg: pick(['#33425a', '#4b4a45', '#5c5240', '#23262b']) });
    o.boot = pick(['#17110d', '#3a2a1c', '#d8d4c8']);
  } else if (team === 4) Object.assign(o, { top: '#d0a02c', leg: '#d0a02c', skin: '#c8b485', hair: '#d0a02c', boot: '#1c1c1e', glove: '#1c1c1e' }); // crash-test dummy
  else Object.assign(o, { style: 'shirt', top: '#f0ece0', shirt: '#f0ece0', leg: '#23262b', boot: '#17110d', hood: true, mask: '#101011' });
  return o;
}

// Raw end of a limb, added to both sides of the break when something comes off
export function stump(r, up) {
  const k = new Kit(), s = up ? 1 : -1; k.ball(r, FLESH, 0, 0, 0, [1, .45, 1], 8).ball(r * .7, '#8a1512', r * .15, s * r * .22, 0, [1, .4, 1], 6).ycyl(r * .3, r * .9, BONE, 0, s * r * .4, 0, r * .26, 6);
  for (let i = 0; i < 5; i++) k.box(r * .5, r * .12, r * .35, FLESH, Math.cos(i * 1.26) * r * .8, s * r * .15, Math.sin(i * 1.26) * r * .8, .4, i, .5);
  const g = k.geo(); g.setAttribute('camo', new THREE.BufferAttribute(new Float32Array(g.attributes.position.count), 1));
  const m = new THREE.Mesh(g, bodyMat()); m.castShadow = true; return m;
}

function limb(top, bot, r1, rm, r2, c1, c2, o, stripe, seg = 7) {
  const len = top - bot, k = new Kit(), rings = [];
  for (let i = 0; i <= 5; i++) {
    const t = i / 5, y = bot + len * t;
    const r = t < .5 ? r2 + (rm - r2) * Math.sin(t * Math.PI) : r1 + (rm - r1) * Math.sin(t * Math.PI);
    const round = i === 0 || i === 5 ? .72 : 1;
    rings.push([y, r * round, r * round * 1.02, 0, 0, t > .22 ? c1 : c2]);
  }
  k.add(loft(rings, seg), null);
  if (stripe) for (const x of [-1, 1]) k.box(.004, len * .82, .012, stripe, x * (rm * .93), (top + bot) / 2 + .01, 0);
  return k;
}

export function buildSegments(o) {
  const out = {}, dark = '#111214';
  const pants = o.leg, top = o.top;

  let k = new Kit();
  k.add(loft([[-.13, .11, .085, 0, 0, pants], [-.08, .155, .112, 0, .004, pants], [0, .165, .118, 0, .006, pants], [.07, .152, .108, 0, 0, pants], [.12, .142, .1, 0, 0, top]], 9, .12), null);
  k.add(loft([[.055, .16, .116, 0, 0, dark], [.09, .158, .113, 0, 0, dark]], 9, .12), null);
  k.box(.045, .034, .012, '#8b8678', 0, .072, -.118);
  if (o.team === 0) { k.box(.07, .12, .06, o.vest, -.155, .02, .02); k.box(.06, .1, .05, o.vest, -.12, .03, .1); k.box(.05, .14, .07, dark, .175, -.03, 0); }
  out.pelvis = k;

  k = new Kit();
  k.add(loft([[-.23, .14, .098, 0, 0, top], [-.14, .152, .104, 0, 0, top], [-.02, .17, .112, 0, 0, top], [.08, .185, .118, 0, .002, top], [.15, .2, .11, 0, .006, top], [.2, .15, .085, 0, .01, top], [.235, .075, .068, 0, .008, top], [.255, .062, .062, 0, .004, o.mask || o.skin]], 9, .15), null);
  if (o.style === 'track') { // yoke and chevron, front and back
    k.add(loft([[.075, .19, .123, 0, .002, o.stripe], [.1, .194, .12, 0, .003, o.stripe], [.101, .194, .119, 0, .003, o.yoke], [.155, .192, .11, 0, .006, o.yoke], [.205, .15, .087, 0, .01, o.yoke]], 9, .15), null);
    for (const f of [-1, 1]) for (const x of [-1, 1]) k.box(.125, .028, .012, o.stripe, x * .052, .045, f * .119, 0, x * f * .12, x * .5);
    k.box(.012, .4, .008, '#c9c4b4', 0, 0, -.119);
  } else if (o.shirt) {
    if (o.style !== 'shirt') { k.box(.09, .24, .012, o.shirt, 0, .06, -.112); for (const x of [-1, 1]) k.box(.05, .24, .018, o.top, x * .055, .07, -.119, 0, 0, x * .3); k.add(loft([[-.23, .165, .125, 0, 0, o.top], [-.1, .165, .118, 0, 0, o.top], [0, .178, .118, 0, 0, o.top]], 9, .25), null); }
    if (o.style !== 'coat') { k.box(.034, .3, .01, o.style === 'shirt' ? '#26301f' : '#c9a05a', 0, .03, -.123); for (let i = 0; i < 5; i++) k.box(.016, .016, .011, '#596a45', (i % 2 ? 1 : -1) * .008, -.09 + i * .055, -.124); }
    k.add(loft([[.2, .085, .08, 0, .006, o.shirt], [.25, .072, .07, 0, .002, o.shirt]], 9), null);
  }
  if (o.vest) {
    const v = o.vest;
    k.add(loft([[-.17, .172, .132, 0, 0, v], [-.15, .182, .142, 0, 0, v], [.06, .19, .148, 0, 0, v], [.12, .165, .14, 0, 0, v], [.17, .12, .115, 0, .005, v]], 9, .35), null);
    for (const x of [-.1, 0, .1]) { k.box(.078, .12, .045, o.team === 0 ? '#1c3039' : '#3b3d2b', x, -.09, -.155); k.box(.08, .03, .05, dark, x, -.04, -.156); }
    k.box(.2, .1, .02, o.team === 0 ? '#1a2f38' : '#3a3c2a', 0, .06, -.15);
    k.box(.24, .26, .03, v, 0, -.02, .15);
    if (o.team === 0) { k.box(.17, .04, .006, '#c8a24a', 0, .05, .168); k.box(.37, .03, .3, '#8a6a2c', 0, -.13, 0); k.box(.05, .12, .035, '#0b0b0c', .125, .1, -.14).box(.034, .03, .004, '#5b6455', .125, .125, -.159).box(.006, .15, .006, '#0b0b0c', .142, .22, -.135); }
  }
  out.chest = k;

  k = new Kit();
  const sk = o.skin, m = o.mask;
  k.add(loft([[-.15, .05, .052, 0, .012, m || sk], [-.1, .056, .06, 0, .006, m || sk], [-.075, .062, .082, 0, -.008, m || sk], [-.04, .073, .094, 0, -.006, m || sk], [0, .08, .1, 0, 0, m || sk], [.04, .083, .103, 0, .004, m || sk], [.08, .078, .098, 0, .006, m || o.hair], [.115, .055, .072, 0, .008, m || o.hair], [.132, .02, .028, 0, .008, m || o.hair]], 9, .06), null);
  if (m && !o.hood) for (const x of [-1, 1]) k.box(.044, .02, .012, sk, x * .031, .009, -.0885);
  if (m && !o.hood) k.box(.04, .02, .016, '#b2584c', 0, -.053, -.094).box(.03, .004, .018, '#4a1512', 0, -.053, -.0945);
  k.box(.02, .038, .028, m || sk, 0, -.02, -.105, .25);
  if (!o.hood) for (const x of [-1, 1]) {
    k.ball(.0125, '#e9e6df', x * .031, .008, -.089, 1, 8); k.ball(.0065, '#1b2430', x * .031, .008, -.0995, 1, 6);
    k.box(.03, .007, .01, o.hair, x * .032, .03, -.1, 0, 0, x * -.12);
    k.ball(.018, m || sk, x * .082, -.005, .008, [.4, 1.2, 1], 8);
  }
  if (o.hood) k.add(loft([[-.15, .115, .115, 0, 0, '#0d0d0e'], [-.12, .1, .11, 0, 0, '#141415'], [-.05, .092, .12, 0, -.004, '#0d0d0e'], [.05, .1, .125, 0, 0, '#141415'], [.13, .098, .118, .004, 0, '#0d0d0e'], [.165, .125, .07, .01, .01, '#141415']], 9, .4), null);
  if (!m) { k.box(.042, .012, .01, '#9a4a40', 0, -.053, -.097); k.box(.05, .02, .03, sk, 0, -.09, -.07); k.add(loft([[-.05, .086, .05, 0, .06, o.hair], [.04, .094, .075, 0, .04, o.hair], [.085, .093, .115, 0, .0, o.hair], [.13, .078, .1, 0, -.004, o.hair], [.15, .04, .05, 0, 0, o.hair]], 9, .3), null); }
  if (o.helmet) {
    const h = o.helmet;
    k.add(loft([[.0, .104, .11, 0, .022, h], [.035, .112, .126, 0, .01, h], [.08, .108, .124, 0, .008, h], [.125, .085, .098, 0, .008, h], [.155, .04, .048, 0, .008, h]], 9), null);
    k.box(.17, .012, .05, h, 0, .048, -.125, .2);
    k.box(.03, .07, .05, '#1d2226', .108, -.01, .01); k.box(.03, .07, .05, '#1d2226', -.108, -.01, .01);
    k.box(.15, .034, .02, '#12161a', 0, .085, -.118); k.box(.13, .026, .012, '#39505c', 0, .086, -.13);
  }
  out.head = k;

  for (const s of ['R', 'L']) {
    const sx = s === 'R' ? 1 : -1;
    out['uarm' + s] = limb(.17, -.15, .072, .06, .047, top, top, o, o.stripe);
    if (o.team === 0) out['uarm' + s].box(.012, .07, .06, '#3f5261', sx * .058, .05, 0);
    out['farm' + s] = limb(.14, -.135, .049, .047, .033, rolled(o) ? sk : top, rolled(o) ? sk : top, o, rolled(o) ? null : o.stripe);
    out['thigh' + s] = limb(.225, -.215, .087, .082, .06, pants, pants, o, o.stripe);
    out['shin' + s] = limb(.215, -.2, .06, .062, .042, pants, pants, o, o.stripe);
    if (o.team === 0) out['shin' + s].add(loft([[.14, .05, .04, 0, -.035, dark], [.19, .058, .045, 0, -.035, dark], [.24, .05, .04, 0, -.03, dark]], 9, .3), null);
    k = new Kit();
    k.add(loft([[-.045, .048, .115, 0, -.02, '#0f0f10'], [-.03, .05, .125, 0, -.018, '#0f0f10'], [-.028, .046, .12, 0, -.018, o.boot], [.0, .044, .105, 0, -.01, o.boot], [.03, .042, .06, 0, .025, o.boot], [.075, .044, .05, 0, .04, o.boot]], 9, .35), null);
    if (o.team === 1) for (const z of [-.02, .005, .03]) k.box(.096, .035, .008, o.top, 0, .0, z, .5);
    out['foot' + s] = k;

    // Palm plus separately animated fingers
    const g = o.glove || sk;
    k = new Kit();
    k.add(loft([[-.045, .015, .041, 0, 0, g], [-.02, .017, .044, 0, 0, g], [.02, .017, .038, 0, 0, g], [.06, .022, .027, 0, 0, g]], 9, .45), null);
    out['hand' + s] = k;
  }
  const res = {};
  const a = new THREE.Color(o.top), b = new THREE.Color(o.leg), eq = (c, i, k) => Math.abs(c.getX(i) - k.r) + Math.abs(c.getY(i) - k.g) + Math.abs(c.getZ(i) - k.b) < 1e-4;
  for (const n in out) {
    const g = res[n] = out[n].geo(), c = g.attributes.color, f = new Float32Array(c.count);
    if (o.camo) for (let i = 0; i < c.count; i++) if (eq(c, i, a) || eq(c, i, b) || (n === 'head' && o.camo === 2 && eq(c, i, new THREE.Color(o.helmet)))) f[i] = o.camo;
    g.setAttribute('camo', new THREE.BufferAttribute(f, 1));
  }
  return res;
}
const rolled = o => o.team !== 0 && o.skin.charCodeAt(2) % 2 === 0;

export function buildFingers(o, side) {
  const g = new THREE.Group(), c = o.glove || o.skin, s = side === 'R' ? -1 : 1; // curl direction, toward palm
  const mat = bodyMat();
  g.bones = [];
  const finger = (z, len, x = 0, y = -.045) => {
    const a = new THREE.Group(), b = new THREE.Group();
    a.position.set(x, y, z);
    const seg = l => { const k = new Kit(); k.add(loft([[-l, .0068, .0075, 0, 0, c], [-l * .5, .0082, .0088, 0, 0, c], [0, .0078, .0084, 0, 0, c]], 7), null); const m = new THREE.Mesh(k.geo(), mat); m.castShadow = true; return m; };
    a.add(seg(len * .55)); b.position.y = -len * .52; b.add(seg(len * .5)); a.add(b); g.add(a);
    return [a, b];
  };
  [-.03, -.0105, .009, .0275].forEach((z, i) => g.bones.push(finger(z, [.078, .085, .08, .064][i])));
  const [ta, tb] = finger(-.038, .07, 0, -.004); // thumb
  g.thumb = [ta, tb];
  g.curl = (k, thumb = k) => {
    for (const [a, b] of g.bones) { a.rotation.z = s * k * 1.35; b.rotation.z = s * k * 1.5; }
    ta.rotation.set(.75 - thumb * .3, 0, s * (thumb * 1.0)); tb.rotation.z = s * thumb * .7;
  };
  g.curl(.25);
  return g;
}

// Chunky woodland / urban camo, sampled per object so it sticks to each limb.
function camoTex() {
  const S = 64, c = document.createElement('canvas'); c.width = S * 2; c.height = S; const g = c.getContext('2d');
  [['#8f9caa', '#2a323b', '#d5dde2', '#56687a'], ['#7f8a4c', '#1d1c14', '#a99a62', '#4a3a22']].forEach((p, k) => {
    g.save(); g.beginPath(); g.rect(k * S, 0, S, S); g.clip(); g.fillStyle = p[0]; g.fillRect(k * S, 0, S, S);
    for (let i = 0; i < 46; i++) { g.fillStyle = p[1 + i % 3]; const x = rand(S), y = rand(S), n = [[0, 0], [S, 0], [-S, 0], [0, S], [0, -S]], pts = Array.from({ length: 7 }, (_, j) => [Math.cos(j / 7 * 6.28) * rand(3, 9), Math.sin(j / 7 * 6.28) * rand(1.5, 4.5)]); for (const [a, b] of n) { g.beginPath(); for (const [u, v] of pts) g.lineTo(k * S + x + a + u, y + b + v); g.fill(); } }
    g.restore();
  });
  const t = new THREE.CanvasTexture(c); t.magFilter = t.minFilter = THREE.NearestFilter; t.generateMipmaps = false; t.colorSpace = THREE.SRGBColorSpace; return t;
}
let _mat;
export function bodyMat() {
  if (_mat) return _mat;
  _mat = new THREE.MeshStandardMaterial({ vertexColors: true, roughness: .58, metalness: 0 });
  const map = { value: camoTex() };
  _mat.onBeforeCompile = s => {
    s.uniforms.camoMap = map;
    s.vertexShader = 'attribute float camo; varying float vCamo; varying vec2 vCuv;\n' + s.vertexShader.replace('#include <begin_vertex>', '#include <begin_vertex>\n vCamo = camo; vCuv = vec2(atan(position.z, position.x) * .32, position.y * 2.6);');
    s.fragmentShader = 'uniform sampler2D camoMap; varying float vCamo; varying vec2 vCuv;\n' + s.fragmentShader.replace('#include <color_fragment>', '#include <color_fragment>\n if (vCamo > .5) { vec2 u = fract(vCuv); diffuseColor.rgb *= texture2D(camoMap, vec2((u.x + (vCamo > 1.5 ? 1. : 0.)) * .5, u.y)).rgb * 1.7; }');
  };
  return _mat;
}
