// Visual segments for a character. One geometry per physics part, coloured per vertex so blood can soak in.
import * as THREE from 'three';
import { Kit, loft, dense } from './mesh.js';
import { rand, clamp } from './physics.js';

const SKIN = ['#d08a62', '#c27a52', '#dc9c74', '#a8683f', '#80502f'];
const HAIR = ['#0e0c0c', '#22170f', '#5a3a1c', '#0e0c0c', '#55504c'];
const FLESH = '#5e0a0a', BONE = '#d9cdb0';

// The same seed always makes the same person, so everybody in an online game sees the same faces
export function dice(seed) { let s = (seed * 2654435761 + 97) >>> 0; const r = (a = 1, b) => { s = (s + 0x6d2b79f5) >>> 0; let t = Math.imul(s ^ s >>> 15, 1 | s); t = t + Math.imul(t ^ t >>> 7, 61 | t) ^ t; const u = ((t ^ t >>> 14) >>> 0) / 4294967296; return b === undefined ? u * a : a + u * (b - a); }; r.pick = l => l[r() * l.length | 0]; return r; }

// Clothes, face, height in centimetres and build from 0 (thin) to 100 (very heavy). vest and helm are what this sort of person usually wears: see armor.js
export function outfit(team, seed = Math.random() * 1e6 | 0, war = false) {
  const rnd = dice(seed), pick = rnd.pick, bell = () => (rnd() + rnd() + rnd()) / 3, o = { seed, skin: pick(SKIN), hair: pick(HAIR), eye: pick(['#2d4a63', '#3b2616', '#3b2616', '#46583a', '#4b5a62']), team, vest: 0, helm: 0, kit: '#2c2f22', style: 'plain', camo: 0, cm: Math.round(164 + bell() * 42), build: Math.round(clamp(bell() * 104 - 8, 0, 100)), beard: rnd() < .34 };
  if (team === 0) { // response group: camo fatigues, blue or green plate vest, helmet, balaclava
    const g = rnd() < .4;
    Object.assign(o, { top: g ? '#6d7350' : '#8d9fb0', leg: g ? '#6d7350' : '#8d9fb0', camo: g ? 2 : 1, boot: '#101012', glove: rnd() < .5 ? '#1b1d20' : null, kit: pick(['#25424c', '#2a3d30', '#1f3440']), pot: g ? '#4a4f2c' : '#3a4648', mask: rnd() < .7 ? '#0c0c0d' : null, vest: pick([2, 2, 2, 3]), helm: pick([2, 2, 2, 3]) });
    o.cm = Math.max(o.cm, 176);
  } else if (team === 1 && war) { // militia: worn olive and brown, whatever armour could be found
    const t = pick(['#5d5a3a', '#6a5a40', '#4f5238', '#5a4a36']); Object.assign(o, { top: t, leg: pick([t, '#4a4632', '#3f3a2c']), camo: rnd() < .55 ? 2 : 0, boot: '#1c1611', glove: rnd() < .35 ? '#3a3024' : null, kit: pick(['#4a3f2a', '#54492f', '#3c3626']), pot: pick(['#5a5638', '#4c4f3a', '#6a5f44']), mask: rnd() < .3 ? '#2a2620' : null, vest: pick([1, 1, 2, 2]), helm: pick([0, 1, 1, 1, 2]) });
  } else if (team === 1) {
    o.style = pick(['track', 'track', 'track', 'blazer', 'coat']);
    if (o.style === 'track') { const t = pick([['#251f6b', '#e9e6de', '#5b2a62'], ['#173d2b', '#e9e6de', '#2c1a38'], ['#3a1540', '#c9c06a', '#1c5a3a'], ['#7a1a1a', '#e9e6de', '#1c1c20']]); Object.assign(o, { top: t[0], stripe: t[1], yoke: t[2], leg: rnd() < .5 ? t[0] : pick(['#2d5a63', '#1c1c22']), boot: '#e6e2d8' }); }
    else if (o.style === 'blazer') Object.assign(o, { top: pick(['#8f1717', '#b0708c', '#7c2436']), shirt: pick(['#121214', '#e8e2d2']), leg: '#17171b', boot: '#1a1210' });
    else Object.assign(o, { top: '#1b2226', shirt: '#3a1c3c', leg: '#121216', boot: '#111113' });
    o.mask = rnd() < (o.style === 'blazer' ? .15 : .45) ? '#0c0c0d' : null; o.vest = pick([0, 0, 1, 1, 2]); o.helm = pick([0, 0, 0, 0, 1]); o.pot = '#4c4f3a';
  } else if (team === 3) { // ordinary people
    const s = rnd(); if (s < .3) Object.assign(o, { style: 'blazer', top: pick(['#5a5648', '#39404a', '#6b4a3a']), shirt: pick(['#e8e2d2', '#9fb0bd', '#c9b48a']), leg: pick(['#2b2b30', '#4a4438']) }); else if (s < .5) Object.assign(o, { style: 'coat', top: pick(['#6d5a3c', '#2f3b46', '#5b2f2f']), shirt: pick(['#d8d2c2', '#7d8a62']), leg: '#26282c' }); else Object.assign(o, { top: pick(['#8a3b2e', '#3f6b6a', '#c7a045', '#5a6e3c', '#7a5a86', '#b9b4a6', '#34507a']), leg: pick(['#33425a', '#4b4a45', '#5c5240', '#23262b']) });
    o.boot = pick(['#17110d', '#3a2a1c', '#d8d4c8']);
  } else if (team === 4) Object.assign(o, { top: '#d0a02c', leg: '#d0a02c', hair: '#d0a02c', boot: '#1c1c1e', glove: '#1c1c1e', beard: false }); // crash-test dummy
  else Object.assign(o, { style: 'shirt', top: '#f0ece0', shirt: '#f0ece0', leg: '#23262b', boot: '#17110d', beard: true });
  return o;
}

// ---- heads ----
const SKULL = [[-.15, .05, .052, 0, .012], [-.1, .056, .06, 0, .006], [-.075, .062, .082, 0, -.008], [-.04, .073, .094, 0, -.006], [0, .08, .1, 0, 0], [.04, .083, .103, 0, .004], [.08, .078, .098, 0, .006], [.115, .055, .072, 0, .008], [.132, .02, .028, 0, .008]];
const bump = (x, y, cx, cy, rx, ry) => Math.exp(-(((Math.abs(x) - cx) / rx) ** 2) - ((y - cy) / ry) ** 2);
// How far the front of the face stands out or sinks in compared with a plain egg: sockets, brow, cheekbones, chin
const relief = (x, y) => -.011 * bump(x, y, .031, .007, .016, .013) + .004 * bump(x, y, .028, .032, .024, .008) + .005 * bump(x, y, .044, -.022, .016, .014) - .003 * bump(x, y, .05, -.055, .014, .02) + .007 * bump(x, y, 0, -.096, .022, .014);
export function faceZ(x, y) { // depth of the skin at a point on the front of the head
  let i = 0; while (i < SKULL.length - 2 && SKULL[i + 1][0] < y) i++; const a = SKULL[i], b = SKULL[i + 1], t = clamp((y - a[0]) / (b[0] - a[0]), 0, 1), m = j => a[j] + (b[j] - a[j]) * t;
  return m(4) - m(2) * Math.sqrt(Math.max(.02, 1 - (x / m(1)) ** 2)) - relief(x, y);
}
function skullGeo(color, cap) { const g = loft(dense(SKULL.map(r => [...r, r[0] > .07 ? cap : color]), 24), 28), p = g.attributes.position; for (let i = 0; i < p.count; i++) { const z = p.getZ(i); if (z < 0) p.setZ(i, z - relief(p.getX(i), p.getY(i)) * clamp(-z / .05, 0, 1)); } g.computeVertexNormals(); return g; }
// A piece of skin, cloth or hair lying on the front of the head
export function patch(x0, x1, y0, y1, out, color, nx = 10, ny = 4, shape) {
  const g = new THREE.PlaneGeometry(1, 1, nx, ny), p = g.attributes.position; for (let i = 0; i < p.count; i++) { let u = p.getX(i) + .5, v = p.getY(i) + .5; const k = shape ? shape(u, v) : 1, x = x1 + (x0 - x1) * u, y = (y0 + y1) / 2 + (y1 - y0) * (v - .5) * k; p.setXYZ(i, x, y, faceZ(x, y) - out); } g.computeVertexNormals(); return [g, color];
}

// Flatten the hair under a helmet, or let it spring back
export function pressHair(g, on, ky) {
  if (!g.hair) return; const p = g.attributes.position, [a, n] = g.hair, was = g.hair0 ||= p.array.slice(a * 3, (a + n) * 3); p.array.set(was, a * 3); if (on) for (let i = a; i < a + n; i++) if (p.getY(i) > .06 * ky) p.setXYZ(i, p.getX(i) * .8, Math.min(p.getY(i), .11 * ky), p.getZ(i) * .8); p.needsUpdate = true;
}
// The chest, and cloth that lies on the front of it
const CHEST = [[-.23, .14, .098, 0, 0], [-.14, .152, .104, 0, 0], [-.02, .17, .112, 0, 0], [.08, .185, .118, 0, .002], [.15, .206, .109, 0, .006], [.2, .164, .085, 0, .01], [.235, .075, .068, 0, .008], [.255, .062, .062, 0, .004]], RIBS = dense(CHEST.map(r => [...r, '#000']), 26);
function chestZ(x, y) { let i = 0; while (i < RIBS.length - 2 && RIBS[i + 1][0] < y) i++; const a = RIBS[i], b = RIBS[i + 1], t = clamp((y - a[0]) / (b[0] - a[0]), 0, 1), m = j => a[j] + (b[j] - a[j]) * t, rx = m(1); let lo = 0, hi = Math.PI / 2; for (let n = 0; n < 12; n++) { const q = (lo + hi) / 2, c = Math.cos(q), s = Math.sin(q); if (c * rx * (1 + .15 * (1 / Math.max(c, s) - 1)) > Math.abs(x)) lo = q; else hi = q; } const c = Math.cos(lo), s = Math.sin(lo); return m(4) - s * m(2) * (1 + .15 * (1 / Math.max(c, s) - 1)); }
// left(v) and right(v) give the edges at height v (0 bottom, 1 top)
function cloth(y0, y1, left, right, out, color, nx = 8, ny = 14) { const g = new THREE.PlaneGeometry(1, 1, nx, ny), p = g.attributes.position; for (let i = 0; i < p.count; i++) { const u = .5 - p.getX(i), v = p.getY(i) + .5, x = left(v) + (right(v) - left(v)) * u, y = y0 + (y1 - y0) * v, e = nx > 1 ? Math.min(1, 4 * u * (1 - u) + .35) : 1; p.setXYZ(i, x, y, chestZ(x, y) - out * e); } g.computeVertexNormals(); return [g, color]; }

// Raw end of a limb, added to both sides of the break when something comes off
export function stump(r, up) {
  const k = new Kit(), s = up ? 1 : -1; k.ball(r, FLESH, 0, 0, 0, [1, .45, 1], 8).ball(r * .7, '#8a1512', r * .15, s * r * .22, 0, [1, .4, 1], 6).ycyl(r * .3, r * .9, BONE, 0, s * r * .4, 0, r * .26, 6);
  for (let i = 0; i < 5; i++) k.box(r * .5, r * .12, r * .35, FLESH, Math.cos(i * 1.26) * r * .8, s * r * .15, Math.sin(i * 1.26) * r * .8, .4, i, .5);
  const g = k.geo(); g.setAttribute('camo', new THREE.BufferAttribute(new Float32Array(g.attributes.position.count), 1));
  const m = new THREE.Mesh(g, bodyMat()); m.castShadow = true; return m;
}

function limb(top, bot, r1, rm, r2, c1, c2, o, stripe, seg = 14) {
  const len = top - bot, k = new Kit(), rings = [];
  for (let i = 0; i <= 5; i++) {
    const t = i / 5, y = bot + len * t;
    const r = t < .5 ? r2 + (rm - r2) * Math.sin(t * Math.PI) : r1 + (rm - r1) * Math.sin(t * Math.PI);
    const round = i === 0 || i === 5 ? .72 : 1;
    rings.push([y, r * round, r * round * 1.02, 0, 0, t > .22 ? c1 : c2]);
  }
  k.add(loft(dense(rings, 11), seg), null);
  if (stripe) for (const x of [-1, 1]) k.box(.004, len * .82, .012, stripe, x * (rm * .93), (top + bot) / 2 + .01, 0);
  return k;
}

export function buildSegments(o) {
  const out = {}, dark = '#111214';
  const pants = o.leg, top = o.top;

  let k = new Kit();
  k.add(loft(dense([[-.13, .11, .085, 0, 0, pants], [-.08, .155, .112, 0, .004, pants], [0, .165, .118, 0, .006, pants], [.07, .152, .108, 0, 0, pants], [.12, .142, .1, 0, 0, top]], 12), 20, .12), null);
  k.add(loft([[.055, .16, .116, 0, 0, dark], [.09, .158, .113, 0, 0, dark]], 9, .12), null);
  k.box(.045, .034, .012, '#8b8678', 0, .072, -.118);
  if (o.team === 0) { k.box(.07, .12, .06, o.kit, -.155, .02, .02); k.box(.06, .1, .05, o.kit, -.12, .03, .1); k.box(.05, .14, .07, dark, .175, -.03, 0); }
  out.pelvis = k;

  k = new Kit();
  k.add(loft(dense(CHEST.map((r, i) => [...r, i === 7 ? o.mask || o.skin : top]), 26), 24, .15), null);
  if (o.style === 'track') { // yoke and chevron, front and back
    k.add(loft([[.075, .19, .123, 0, .002, o.stripe], [.1, .194, .12, 0, .003, o.stripe], [.101, .194, .119, 0, .003, o.yoke], [.155, .192, .11, 0, .006, o.yoke], [.205, .15, .087, 0, .01, o.yoke]], 9, .15), null);
    for (const f of [-1, 1]) for (const x of [-1, 1]) k.box(.125, .028, .012, o.stripe, x * .052, .045, f * .119, 0, x * f * .12, x * .5);
    k.box(.012, .4, .008, '#c9c4b4', 0, 0, -.119);
  } else if (o.shirt) {
    if (o.style !== 'shirt') {
      const low = o.style === 'coat' ? -.02 : -.09, V = v => .006 + .058 * v; k.add(...cloth(low, .215, v => -V(v), V, .003, o.shirt)); // an open V with lapels folded back beside it
      for (const x of [-1, 1]) k.add(...cloth(low - .01, .205, v => x > 0 ? V(v) - .004 : -V(v) - .012 - .026 * Math.sin(v * 2.7), v => x > 0 ? V(v) + .012 + .026 * Math.sin(v * 2.7) : -V(v) + .004, .0075, '#' + new THREE.Color(o.top).multiplyScalar(.72).getHexString(), 5));
      k.add(...cloth(-.23, low, () => -.0025, () => .0025, .003, '#0c0c0d', 1)); for (let i = 0; i < 2; i++) k.ball(.0065, '#1a1512', .016, low - .025 - i * .06, chestZ(.016, low - .025 - i * .06) - .003, 1, 6);
      k.add(loft(dense([[-.25, .163, .124, 0, 0, o.top], [-.17, .158, .113, 0, 0, o.top], [-.1, .161, .108, 0, 0, o.top]], 8), 24, .18), null);
    }
    if (o.style !== 'coat') { const c = o.style === 'shirt' ? '#26301f' : '#c9a05a', low = o.style === 'shirt' ? -.15 : -.085, W = v => (v < .06 ? .004 + v * .22 : v > .9 ? .013 : .019 - v * .009); k.add(...cloth(low, .215, v => -W(v), W, .0075, c, 4)); }
    k.add(loft([[.2, .085, .08, 0, .006, o.shirt], [.25, .072, .07, 0, .002, o.shirt]], 9), null);
  }
  out.chest = k;

  k = new Kit();
  const sk = o.skin, m = o.mask;
  k.add(skullGeo(m || sk, m || (o.team === 4 ? sk : o.hair)), null);
  if (m) { k.add(...patch(-.06, .06, -.014, .038, .0022, sk, 14, 5)); k.add(...patch(-.027, .027, -.072, -.036, .0022, sk, 10, 5, u => Math.sqrt(Math.max(.05, 1 - (u * 2 - 1) ** 4)))); } // a knitted mask with a slot for the eyes and a hole for the mouth
  k.add(loft([[-.036, .0135, .012, 0, -.004, sk], [-.03, .0145, .017, 0, -.007, sk], [-.02, .0085, .014, 0, -.006, sk], [.004, .006, .008, 0, 0, sk], [.018, .005, .004, 0, .002, sk]].map(r => (m ? [...r.slice(0, 5), m] : r)), 10), null, 0, 0, faceZ(0, -.012)); // nose
  for (const x of [-1, 1]) { k.ball(.0035, '#2a1210', x * .0055, -.0365, faceZ(0, -.036) - .008, 1, 6); k.ball(.018, m || sk, x * .082, -.005, .008, [.4, 1.2, 1], 10); if (!m) k.ball(.009, '#8a4a38', x * .0865, -.004, .008, [.3, 1.1, .9], 8); }
  if (!m && o.team !== 4) {
    k.add(loft(dense([[-.05, .086, .05, 0, .06, o.hair], [.04, .094, .075, 0, .04, o.hair], [.085, .093, .115, 0, .0, o.hair], [.13, .078, .1, 0, -.004, o.hair], [.15, .04, .05, 0, 0, o.hair]], 13), 22, .16), null); // last, see pressHair
  }
  out.head = k;

  for (const s of ['R', 'L']) {
    const sx = s === 'R' ? 1 : -1;
    out['uarm' + s] = limb(.17, -.15, .064, .058, .046, top, top, o, o.stripe);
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
    if (o.camo) for (let i = 0; i < c.count; i++) if (eq(c, i, a) || eq(c, i, b)) f[i] = o.camo;
    g.setAttribute('camo', new THREE.BufferAttribute(f, 1)); if (n !== 'head' || m || o.team === 4) continue;
    const p = g.attributes.position, h = new THREE.Color(o.hair), n1 = 23 * 16; g.hair = [p.count - n1, n1];
    if (o.beard) for (let i = 0; i < 29 * 27; i++) { const x = p.getX(i), y = p.getY(i), z = p.getZ(i), w = clamp((-.03 - y) / .014, 0, 1) * clamp((y + .125) / .02, 0, 1) * clamp((.0 - z) / .02, 0, 1) * clamp(Math.hypot(x / .025, (y + .0535) / .0085) - .7, 0, 1) * .88; c.setXYZ(i, c.getX(i) + (h.r - c.getX(i)) * w, c.getY(i) + (h.g - c.getY(i)) * w, c.getZ(i) + (h.b - c.getZ(i)) * w); }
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
