// Visual segments for a character. One geometry per physics part, coloured per vertex so blood can soak in.
import { soaked } from './soak.js';
import * as THREE from 'three';
import { Kit, loft, dense, plate, made, PLAIN, METAL, POLY, CLOTH, SKIN as FLESHY, LEATHER, HAIR as HAIRY } from './mesh.js';
import { surfaced } from './surface.js';
import { rand, clamp } from './physics.js';
import { shaft, blade } from './bone.js';
import { dressUp, camoGLSL, backpack, scarf, belts, leaves } from './uniforms.js';

const SKIN = ['#c98d6b', '#ba7d5b', '#d6a183', '#9b6443', '#6e452c'];
const HAIR = ['#16110e', '#2a1c12', '#6b4826', '#171312', '#6d6762'];
const FLESH = '#5e0a0a', BONE = '#d9cdb0';

// The same seed always makes the same person, so everybody in an online game sees the same faces
export function dice(seed) { let s = (seed * 2654435761 + 97) >>> 0; const r = (a = 1, b) => { s = (s + 0x6d2b79f5) >>> 0; let t = Math.imul(s ^ s >>> 15, 1 | s); t = t + Math.imul(t ^ t >>> 7, 61 | t) ^ t; const u = ((t ^ t >>> 14) >>> 0) / 4294967296; return b === undefined ? u * a : a + u * (b - a); }; r.pick = l => l[r() * l.length | 0]; return r; }

// Clothes, face, height in centimetres and build from 0 (thin) to 100 (very heavy). vest and helm are what this sort of person usually wears: see armor.js
// uni is a uniform from uniforms.js, or 0 for whatever the side wears; job shows in what they carry
export function outfit(team, seed = Math.random() * 1e6 | 0, war = false, uni = 0, job = '') {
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
  const c = dice(seed + 7); o.cut = team === 4 ? 0 : c.pick(team === 3 ? [1, 2, 2, 3, 3, 4, 5] : [1, 1, 2, 2, 3, 5]); if (o.cut === 4) o.beard = false; if (!SKIN.includes(o.skin)) o.skin = SKIN[0]; o.rnd = dice(seed + 31); return team < 2 ? dressUp(o, uni, job, dice(seed + 19), war) : o; // the haircut: see hairAt
}

// ---- heads ----
const SKULL = [[-.17, .058, .056, 0, .012], [-.14, .052, .052, 0, .014], [-.118, .051, .053, 0, .012], [-.106, .05, .062, 0, .004], [-.092, .053, .078, 0, -.005], [-.075, .061, .084, 0, -.007], [-.04, .0725, .0935, 0, -.006], [0, .079, .1, 0, 0], [.04, .081, .104, 0, .004], [.08, .076, .1, 0, .007], [.11, .058, .078, 0, .01], [.128, .034, .046, 0, .011], [.1365, .012, .016, 0, .011]];
const ROWS = 62, HEAD = dense(SKULL.map(r => [...r, '#000']), ROWS), HY = SKULL[0][0], HH = SKULL[SKULL.length - 1][0] - HY;
const bump = (x, y, cx, cy, rx, ry) => Math.exp(-(((Math.abs(x) - cx) / rx) ** 2) - ((y - cy) / ry) ** 2);
// How far the front of the face stands out or sinks in compared with a plain egg: sockets, brow, nose, cheekbones, mouth, chin
const relief = (x, y) => -.0112 * bump(x, y, .031, .007, .016, .0125) + .0045 * bump(x, y, .028, .031, .022, .0075) + .0055 * bump(x, y, .046, -.02, .015, .013) - .0045 * bump(x, y, .05, -.055, .013, .02) + .0075 * bump(x, y, 0, -.089, .019, .0115) + .0045 * bump(x, y, 0, -.055, .026, .017) + .004 * bump(x, y, .05, -.078, .014, .014) - .0035 * bump(x, y, .066, .035, .013, .026)
  + .0085 * bump(x, y, 0, .01, .0078, .02) + .013 * bump(x, y, 0, -.012, .0085, .0155) + .0125 * bump(x, y, 0, -.0265, .0088, .0085) + .0085 * bump(x, y, .0108, -.0285, .0055, .006) - .003 * bump(x, y, 0, -.039, .006, .0045) - .003 * bump(x, y, 0, -.074, .016, .005);
const rowOf = y => { const t = clamp((y - HY) / HH, 0, .99999) * ROWS, i = t | 0, a = HEAD[i], b = HEAD[i + 1], f = t - i; return j => a[j] + (b[j] - a[j]) * f; };
export function faceZ(x, y) { const m = rowOf(y); return m(4) - m(2) * Math.sqrt(Math.max(.02, 1 - (x / m(1)) ** 2)) - relief(x, y); } // depth of the skin at a point on the front of the head
// The head as a grid with most of its corners at the front, where the detail is. angle 0 is the nose, positive to the right.
const COLS = 60, ANG = Array.from({ length: COLS + 1 }, (_, i) => { const t = i / COLS * 2 - 1; return Math.PI * Math.sign(t) * (.42 * Math.abs(t) + .58 * Math.abs(t) ** 2.1); });
function headGrid(color, out, keep) {
  const P = [], C = [], I = [], c = new THREE.Color(), rows = HEAD.length; for (let j = 0; j < rows; j++) { const r = HEAD[j]; for (let i = 0; i <= COLS; i++) { const a = ANG[i], y = r[0], x = Math.sin(a) * r[1], z0 = r[4] - Math.cos(a) * r[2], e = out ? out(y, a) : 0, z = z0 - relief(x, y) * clamp(-(z0 - r[4]) / .05, 0, 1); P.push(x + Math.sin(a) * e, y + (j > ROWS * .8 ? e * (j / ROWS - .8) * 4 : 0), z - Math.cos(a) * e); c.set(color(x, y, z, a)); C.push(c.r, c.g, c.b); } }
  const w = COLS + 1; for (let j = 0; j < rows - 1; j++) for (let i = 0; i < COLS; i++) { const a = j * w + i, b = a + 1, d = a + w, e = d + 1; if (keep && !keep(HEAD[j][0], ANG[i])) continue; I.push(a, d, b, b, d, e); }
  if (!keep || keep(HEAD[rows - 1][0], 0)) { const m = P.length / 3, l = (rows - 1) * w; P.push(0, HEAD[rows - 1][0] + .001 + (out ? out(HEAD[rows - 1][0], 0) : 0), HEAD[rows - 1][4]); C.push(...C.slice(l * 3, l * 3 + 3)); for (let i = 0; i < COLS; i++) I.push(l + i, m, l + i + 1); }
  const g = new THREE.BufferGeometry(); g.setAttribute('position', new THREE.Float32BufferAttribute(P, 3)); g.setAttribute('uv', new THREE.Float32BufferAttribute(new Float32Array(P.length / 3 * 2), 2)); g.setAttribute('color', new THREE.Float32BufferAttribute(C, 3)); g.setIndex(I); g.computeVertexNormals();
  const n = g.attributes.normal, v = new THREE.Vector3(); for (let j = 0; j < rows; j++) { const a = j * w, b = a + COLS; v.set(n.getX(a) + n.getX(b), n.getY(a) + n.getY(b), n.getZ(a) + n.getZ(b)).normalize(); n.setXYZ(a, v.x, v.y, v.z); n.setXYZ(b, v.x, v.y, v.z); } return g;
}
// How thick the hair is at a point of the head. Below the hairline it dips under the skin, which makes the edge.
// cut: 0 none, 1 shaved close, 2 short, 3 longer on top, 4 down to the collar, 5 going thin in front
function hairAt(o) {
  const cut = o.cut, ph = o.seed % 13, line = a => { a = Math.abs(a); const f = cut === 5 ? .103 - .02 * Math.exp(-(((a - .0) / .28) ** 2)) : .073 + .006 * Math.cos(a * 5 + ph); if (a < .75) return f; if (a < 1.12) return lerp2(f, cut === 4 ? .02 : .052, (a - .75) / .37); if (a < 1.32) return lerp2(cut === 4 ? .02 : .052, cut === 4 ? -.09 : -.016, (a - 1.12) / .2); if (a < 1.85) return cut === 4 ? -.095 : lerp2(-.016, .03, clamp((a - 1.32) / .12, 0, 1) - clamp((a - 1.7) / .15, 0, 1)); return cut === 4 ? -.115 : lerp2(-.01, -.062, clamp((a - 1.85) / .5, 0, 1)); };
  const top = [0, .003, .008, .017, .017, .006][cut], side = [0, .002, .0045, .005, .016, .0045][cut];
  return (y, a) => { const k = clamp((y - line(a)) / (cut === 4 ? .03 : .014), 0, 1), up = clamp((y - .055) / .05, 0, 1), lump = .5 + .5 * Math.sin(a * 9 + ph + y * 60) * Math.sin(y * 85 + a * 4 + ph * 2); return -.0035 + (.0035 + side + (top - side) * up + (cut > 1 ? lump * .0032 * (cut > 2 ? 1.5 : .8) : 0) + (cut === 3 ? .009 * Math.exp(-(((y - .1) / .03) ** 2)) * Math.max(0, Math.cos(a - .5)) : 0)) * Math.sqrt(k); };
}
const lerp2 = (a, b, t) => a + (b - a) * t;
// A piece of skin, cloth or hair lying on the front of the head
export function patch(x0, x1, y0, y1, out, color, nx = 10, ny = 4, shape) {
  const g = new THREE.PlaneGeometry(1, 1, nx, ny), p = g.attributes.position; for (let i = 0; i < p.count; i++) { let u = p.getX(i) + .5, v = p.getY(i) + .5; const k = shape ? shape(u, v) : 1, x = x1 + (x0 - x1) * u, y = (y0 + y1) / 2 + (y1 - y0) * (v - .5) * k; p.setXYZ(i, x, y, faceZ(x, y) - out); } g.computeVertexNormals(); return [g, color];
}
function ear(k, s, c) { // a rim, the hollow inside it, and a lobe
  const at = [s * .08, -.004, .012], dark = '#' + new THREE.Color(c).multiplyScalar(.62).getHexString(); const rim = new THREE.TorusGeometry(.0155, .0036, 7, 18, 4.9); rim.rotateZ(-.95); rim.scale(.82, 1.28, 1); rim.rotateY(s * (Math.PI / 2 - .38)); if (s < 0) rim.scale(1, 1, 1); k.of(FLESHY).add(rim, c, at[0] + s * .0065, at[1], at[2]);
  k.ball(.0135, dark, at[0] + s * .003, at[1], at[2] - .001, [.34, 1.25, .85], 10).ball(.0048, c, at[0] + s * .0072, at[1] - .0195, at[2] - .005, [.7, 1.2, 1], 8).ball(.0042, c, at[0] + s * .0068, at[1] - .002, at[2] - .0095, [.6, 1.3, .8], 8).of();
}

// Flatten the hair under a helmet, or let it spring back
export function pressHair(g, on, ky) {
  if (!g.hair) return; const p = g.attributes.position, [a, n] = g.hair, was = g.hair0 ||= p.array.slice(a * 3, (a + n) * 3); p.array.set(was, a * 3); if (on) for (let i = a; i < a + n; i++) if (p.getY(i) > .045 * ky) p.setXYZ(i, p.getX(i) * .84, Math.min(p.getY(i) * .93, .11 * ky), p.getZ(i) * .84); p.needsUpdate = true;
}
// ---- cloth and flesh ----
// Folds: ridges that run round a limb, thickest where amp(y) says
const folds = (amp, f = 150, ph = 0) => (a, y) => { const m = amp(y); return m < .0002 ? 0 : m * ((1 - Math.abs(Math.sin(y * f + 1.4 * Math.sin(a * 2 + ph) + .9 * Math.sin(a * 3 - ph * 2 + y * 20)))) ** 1.7 - .25); };
const near = (y, c, w) => Math.exp(-(((y - c) / w) ** 2));
// The chest, and cloth that lies on the front of it
const CHEST = [[-.24, .146, .1, 0, 0], [-.14, .15, .102, 0, 0], [-.04, .163, .11, 0, .002], [.05, .18, .118, 0, .004], [.12, .19, .114, 0, .007], [.15, .182, .1, 0, .01], [.176, .158, .087, 0, .013], [.2, .118, .074, 0, .014], [.222, .078, .062, 0, .013], [.236, .06, .056, 0, .012], [.248, .055, .054, 0, .012], [.268, .047, .047, 0, .012]], RIBS = dense(CHEST.map(r => [...r, '#000']), 40);
// pecs, shoulder blades and the groove down the back. a: 0 is right, a quarter turn is the back
const torso = (a, y) => { const f = -Math.sin(a), x = Math.cos(a); return f > 0 ? f * (.011 * Math.exp(-(((Math.abs(x) - .48) / .34) ** 2)) * near(y, .085, .055) - .004 * near(x, 0, .12) * near(y, .08, .07)) : -f * (.01 * Math.exp(-(((Math.abs(x) - .52) / .3) ** 2)) * near(y, .09, .07) - .007 * near(x, 0, .16) * near(y, 0, .16)); };
function chestZ(x, y) { let i = 0; while (i < RIBS.length - 2 && RIBS[i + 1][0] < y) i++; const a = RIBS[i], b = RIBS[i + 1], t = clamp((y - a[0]) / (b[0] - a[0]), 0, 1), m = j => a[j] + (b[j] - a[j]) * t, rx = m(1); let lo = 0, hi = Math.PI / 2; for (let n = 0; n < 12; n++) { const q = (lo + hi) / 2, c = Math.cos(q), s = Math.sin(q); if (c * rx * (1 + .15 * (1 / Math.max(c, s) - 1)) > Math.abs(x)) lo = q; else hi = q; } const c = Math.cos(lo), s = Math.sin(lo); return m(4) - s * (m(2) * (1 + .15 * (1 / Math.max(c, s) - 1)) + torso(-lo, y)); }
// left(v) and right(v) give the edges at height v (0 bottom, 1 top)
function cloth(y0, y1, left, right, out, color, nx = 8, ny = 14) { const g = new THREE.PlaneGeometry(1, 1, nx, ny), p = g.attributes.position; for (let i = 0; i < p.count; i++) { const u = .5 - p.getX(i), v = p.getY(i) + .5, x = left(v) + (right(v) - left(v)) * u, y = y0 + (y1 - y0) * v, e = nx > 1 ? Math.min(1, 4 * u * (1 - u) + .35) : 1; p.setXYZ(i, x, y, chestZ(x, y) - out * e); } g.computeVertexNormals(); return [g, color]; }
const shade = (c, k) => '#' + new THREE.Color(c).multiplyScalar(k).getHexString();
// A pocket with a flap and a stitched pleat, on something flat facing -Z (turn it with ry)
const pocket = (k, w, h, d, c, x, y, z, ry = 0, rz = 0) => { const p = new Kit().of(CLOTH); p.box(w, h, d, c, 0, 0, 0).box(w * 1.04, h * .34, d * .5, shade(c, .92), 0, h * .36, -d * .42).box(w * .06, h * .6, d * .3, shade(c, .8), 0, -h * .14, -d * .5).of(METAL).ball(w * .05, '#4b4d50', 0, h * .24, -d * .72, [1, 1, .5], 6); k.add(p.geo(), null, x, y, z, 0, ry, rz); };

// Raw end of a limb, added to both sides of the break when something comes off
// What you see is what is there: skin, a rim of fat, muscles in their bundles with pale sheaths between them, the bone or bones that
// belong at that height, and the vessels beside them. [x, z, radius] in widths of the limb, front is -z
const ENDS = { thigh: [[[0, .05, .29]], [[0, .05, .29]]], shin: [[[0, .1, .4]], [[-.12, -.3, .34], [.42, .28, .17]]], foot: [[[-.14, -.2, .38], [.42, .22, .2]], [[0, 0, .46]]], uarm: [[[0, 0, .29]], [[0, 0, .29]]], farm: [[[0, .05, .34]], [[-.36, .05, .24], [.34, -.05, .22]]], hand: [[[-.36, 0, .28], [.38, 0, .2]], [[-.3, 0, .24], [.05, 0, .24], [.38, 0, .2]]], head: [[[0, .28, .32]], [[0, .28, .32]]] };
const flip = g => { for (const n of ['position', 'color', 'normal']) { const a = g.attributes[n].array; for (let i = 0; i < a.length; i += 9) for (let k = 0; k < 3; k++) { const t = a[i + 3 + k]; a[i + 3 + k] = a[i + 6 + k]; a[i + 6 + k] = t; } } }; // turned upside down, its faces have to be wound the other way
export function stump(r, up, name = 'thigh') {
  const s = up ? 1 : -1, k = new Kit(), rnd = dice((r * 1e5 | 0) + s), neck = name === 'head', bones = ENDS[name][up ? 1 : 0], seeds = Array.from({ length: 11 }, (_, i) => { const a = i * 2.4 + rnd(.5), q = Math.sqrt((i + .6) / 11) * .8; return [Math.cos(a) * q, Math.sin(a) * q, rnd(-.05, .13), rnd()]; }), lie = Array.from({ length: 3 }, () => rnd(6.28));
  const P = [], C = [], I = [], M = 17, N = 52, c = new THREE.Color(), c2 = new THREE.Color(); for (let j = 0; j <= M; j++) for (let i = 0; i <= N; i++) {
    const a = i % N / N * 6.2832, side = j > M - 3, t = side ? 1 : j / (M - 3), edge = 1 + (.07 * Math.sin(a * 3 + lie[0]) + .05 * Math.sin(a * 7 + lie[1]) + .03 * Math.sin(a * 13 + lie[2])), q = t * edge, x = Math.cos(a) * t, z = Math.sin(a) * t; let d1 = 9, d2 = 9, m = seeds[0]; for (const e of seeds) { const d = Math.hypot(e[0] - x, e[1] - z); if (d < d1) { d2 = d1; d1 = d; m = e; } else if (d < d2) d2 = d; }
    const sheath = clamp((d2 - d1) / .07, 0, 1), fine = Math.sin(x * 61 + m[3] * 9) * Math.sin(z * 57 + m[3] * 5); let y = (.05 + m[2] * sheath + .03 * fine) * (1 - t ** 6 * .5);
    if (side) { y = [.05, -.12, -.5][j - M + 2]; c.set(j === M ? '#3d0506' : j === M - 1 ? '#5a100e' : '#7a3a2e'); } else if (t > .93) { y = .07; c.set('#8f4a3c'); } else if (t > .8) { y = .05 + .05 * Math.sin(a * 19 + lie[1]) * Math.sin(t * 40); c.set('#b8924f').lerp(c2.set('#8a2018'), clamp(.35 + .6 * Math.sin(a * 4 + lie[2]) * Math.sin(a * 9), 0, .8)); } else c.set('#c09080').lerp(c2.set(m[3] > .5 ? '#7d1a15' : '#93271e'), .25 + .75 * sheath).multiplyScalar(.92 + .22 * fine); if (!side && Math.sin(a * 2 + lie[0]) * t > .55) c.lerp(c2.set('#4a0607'), .55);
    P.push(Math.cos(a) * r * (side ? 1.01 * edge - (j === M ? .06 : 0) : q), s * r * y, Math.sin(a) * r * (side ? 1.01 * edge - (j === M ? .06 : 0) : q)); C.push(c.r, c.g, c.b); if (j < M && i < N) { const o = j * (N + 1) + i; s > 0 ? I.push(o, o + 1, o + N + 1, o + 1, o + N + 2, o + N + 1) : I.push(o, o + N + 1, o + 1, o + 1, o + N + 1, o + N + 2); }
  }
  const g0 = new THREE.BufferGeometry(); g0.setAttribute('position', new THREE.Float32BufferAttribute(P, 3)); g0.setAttribute('color', new THREE.Float32BufferAttribute(C, 3)); g0.setAttribute('uv', new THREE.Float32BufferAttribute(new Float32Array(P.length / 3 * 2), 2)); g0.setIndex(I); g0.computeVertexNormals(); k.of(FLESHY).add(g0, null);
  // a tube with something in it, standing out of the cut
  const pipe = (x, z, q, out, wall, inside, core = .62) => k.ycyl(q * r, out * r * 1.3, wall, x * r, s * r * out * .35, z * r, q * r * .97, 12).ycyl(q * r * core, .003, inside, x * r, s * r * (out + .012), z * r, q * r * core, 10);
  k.of(PLAIN); for (const [x, z, q] of bones) { const L = r * (neck ? rnd(.45, .6) : rnd(.75, 1.15)); k.add(shaft(rnd, q * r, L, neck ? .4 : .62), null, x * r, 0, z * r, s > 0 ? 0 : Math.PI, 0, rnd(-.09, .09)); for (let i = 0; i < 6; i++) { const a = i * 1.05 + rnd(.6), out = rnd(.1, .55), g = blade(rnd, r * q * rnd(.35, .7), L * rnd(.4, .85), r * .025, rnd(-.2, .25)); g.rotateX(out); g.rotateY(Math.PI / 2 - a); if (s < 0) g.scale(1, -1, 1), flip(g); k.add(g, null, (x + Math.cos(a) * q * 1.05) * r, 0, (z + Math.sin(a) * q * 1.05) * r); } }
  k.of(FLESHY); if (neck) { pipe(0, .66, .12, .22, '#c9b79a', '#d8c4b0', .6); pipe(0, -.46, .23, .34, '#c7a89a', '#1c0405', .74); pipe(.05, -.14, .13, .16, '#8a3a30', '#3d0c0b', .4); for (const x of [-1, 1]) { pipe(x * .46, -.12, .085, .36, '#a8322a', '#2a0405', .5); pipe(x * .62, -.22, .1, .2, '#5b2a35', '#22040a', .7); } } // cord, windpipe, gullet, arteries, veins
  else { const [x, z, q] = bones[0], a = 2.3, d = q + .16; pipe(x + Math.cos(a) * d, z + Math.sin(a) * d, .07, .34, '#a8322a', '#2a0405', .5); pipe(x + Math.cos(a + .5) * d, z + Math.sin(a + .5) * d, .075, .16, '#5b2a35', '#22040a', .7); k.ycyl(r * .045, r * .8, '#d8c7a0', (x + Math.cos(a - .6) * d) * r, s * r * .3, (z + Math.sin(a - .6) * d) * r, r * .02, 6, .5); }
  for (let i = 0; i < 8; i++) { const a = i * .8 + rnd(.4), g = new THREE.PlaneGeometry(r * rnd(.35, .65), r * rnd(.4, .9), 3, 3), p = g.attributes.position; for (let j = 0; j < p.count; j++) { const y = p.getY(j), t = clamp(y / r + .45, 0, 1); p.setXYZ(j, p.getX(j) * Math.max(.04, 1 - t * 1.25) + Math.sin(i * 3) * r * .2 * t * t, y * s * .7 + s * r * .06, r * (.02 - .3 * t * t) + Math.sin(i * 5 + t * 4) * r * .05); } g.computeVertexNormals(); k.add(g, i % 2 ? '#7a1512' : '#8f4a38', Math.sin(a) * r * .97, 0, Math.cos(a) * r * .97, 0, a, 0); }
  const g = k.geo(); g.setAttribute('camo', new THREE.BufferAttribute(new Float32Array(g.attributes.position.count), 1));
  const m = new THREE.Mesh(g, bodyMat()); m.castShadow = true; return m;
}
// All that is left between a limb and its owner: a strip of skin and a few sinews. It is skinned to both sides, so it stretches and
// twists with them by itself. at: the joint with everybody standing straight, i and j: the two bones
export function strap(r, at, i, j, seed) {
  const k = new Kit(), rnd = dice(seed * 31 + 7), a = rnd(6.283), ca = Math.cos(a), sa = Math.sin(a), H = r * .85, band = (off, w, q, col, thick) => { const g = new THREE.PlaneGeometry(1, 1, 6, 12), p = g.attributes.position, C = []; for (let n = 0; n < p.count; n++) { const u = p.getX(n) * 2, v = p.getY(n) * 2, e = w * (1 - .45 * (1 - v * v)) * (1 + .18 * Math.sin(v * 9 + seed + off * 7)), b = off + u * e, d = q + thick * (1 - u * u); p.setXYZ(n, Math.cos(a + b) * d, v * H, Math.sin(a + b) * d); const c = new THREE.Color(col).lerp(new THREE.Color('#5a0a0a'), clamp(.25 + .5 * Math.abs(u) + .3 * Math.sin(v * 13 + u * 5), 0, .9)); C.push(c.r, c.g, c.b); } g.setAttribute('color', new THREE.Float32BufferAttribute(C, 3)); g.computeVertexNormals(); k.add(g, null); };
  k.of(FLESHY); band(0, .62, r * .9, '#a5604e', r * .1); band(.1, .5, r * .82, '#7a1512', -r * .08); for (let n = 0; n < 3; n++) band(rnd(-.7, .7), .07, r * rnd(.45, .75), '#dccdb0', r * .05);
  const g = k.geo(), p = g.attributes.position, N = p.count, SI = new Uint16Array(N * 4), SW = new Float32Array(N * 4); for (let n = 0; n < N; n++) { const t = clamp(.5 - p.getY(n) / H * .62, 0, 1), w = t * t * (3 - 2 * t); SI[n * 4] = i; SI[n * 4 + 1] = j; SW[n * 4] = 1 - w; SW[n * 4 + 1] = w; }
  g.translate(at.x, at.y, at.z); g.setAttribute('camo', new THREE.BufferAttribute(new Float32Array(N), 1)); g.setAttribute('skinIndex', new THREE.BufferAttribute(SI, 4)); g.setAttribute('skinWeight', new THREE.BufferAttribute(SW, 4)); const m = new THREE.SkinnedMesh(g, bodyMat()); m.castShadow = true; m.frustumCulled = false; return m;
}

const rolled = o => o.team !== 0 && o.team !== 4 && o.skin.charCodeAt(2) % 2 === 0;
export function buildSegments(o) {
  const out = {}, dark = '#17181a', pants = o.leg, top = o.top, mil = o.team === 0, war = o.team === 1 && !!o.pot && o.style === 'plain', cl = mil || war, m = o.mask, sk = o.skin, dummy = o.team === 4, ph = o.seed % 7, F = dummy ? () => () => 0 : folds;
  const tube = (k, rings, n, seg, sq, fold) => k.add(loft(dense(rings, n), seg, sq, fold), null);

  // ---- hips, belt and what hangs on it ----
  let k = new Kit();
  { const f = F(y => .0045 * near(y, -.07, .045) + .003 * near(y, .06, .05), 120, ph); tube(k, [[-.135, .07, .06, 0, .012, pants], [-.1, .112, .084, 0, .014, pants], [-.03, .158, .108, 0, .014, pants], [.03, .16, .114, 0, .005, pants], [.075, .15, .106, 0, 0, pants], [.13, .147, .102, 0, 0, top]], 24, 30, .12, (a, y) => f(a, y) + (Math.sin(a) > 0 ? .012 * Math.exp(-(((Math.abs(Math.cos(a)) - .45) / .3) ** 2)) * near(y, -.045, .045) * Math.sin(a) : 0)); }
  if (!dummy) {
    k.of(LEATHER).add(loft([[.056, .157, .114, 0, 0, dark], [.06, .1605, .1175, 0, 0, dark], [.09, .159, .116, 0, 0, dark], [.094, .155, .112, 0, 0, dark]], 28, .12), null).of(METAL).box(.044, .034, .006, '#8b8678', 0, .075, -.121).box(.028, .02, .0065, dark, 0, .075, -.1215).box(.005, .024, .004, '#8b8678', .004, .075, -.126).of(CLOTH); for (const a of [.7, 1.3, 2.4, 3.9, 4.4, 5.2]) k.box(.012, .05, .005, pants, Math.cos(a) * .163, .076, Math.sin(a) * .119, 0, Math.PI / 2 - a);
    if (!cl) for (const s of [-1, 1]) k.of(CLOTH).box(.003, .07, .045, shade(pants, .7), s * .162, .01, -.05, 0, s * .5, s * .15); k.of(CLOTH).box(.0035, .09, .004, shade(pants, .6), 0, .005, -.117);
  }
  if (cl) { const K = o.kit; pocket(k, .055, .1, .036, K, -.166, .02, .01, -1.45); pocket(k, .06, .085, .04, K, -.12, .035, .1, -2.5); pocket(k, .07, .08, .045, K, .04, .035, .135, Math.PI); if (mil) { k.of(POLY).side([[-.035, .06], [.03, .06], [.026, -.075], [-.01, -.105], [-.032, -.08]], .034, '#1b1d20', .185, -.03, .01).side([[-.02, .085], [.012, .085], [.03, .035], [.005, .03]], .024, '#111214', .187, -.01, .01).box(.02, .1, .05, '#1b1d20', .168, .02, .01); } else k.of(METAL).ycyl(.036, .1, '#4a4f38', .16, .0, .085, .036, 14).ycyl(.014, .02, '#4a4f38', .16, .058, .085); }
  out.pelvis = k;

  // ---- chest ----
  k = new Kit();
  { const f = F(y => .0045 * near(y, -.19, .055) + .0016 * near(y, -.02, .12) + .003 * near(y, .15, .035), 105, ph * 1.7); tube(k, CHEST.map((r, i) => [...r, i > 8 ? m || (cl ? shade(top, .8) : sk) : top]), 40, 34, .15, (a, y) => torso(a, y) + (y < .2 ? f(a, y) : 0)); }
  const collar = (c, h = .03, open = 0) => { const N = 26, P = [], I = []; for (let i = 0; i <= N; i++) { const a = -Math.PI / 2 + open + (i / N) * (Math.PI * 2 - open * 2), e = Math.min(1, Math.min(i, N - i) / 3); for (const [r, y] of [[.08, .216], [.068, .216 + h], [.0765, .215 + h], [.093, .206 + h * .1 * e]]) P.push(Math.cos(a) * r, y - (Math.sin(a) < 0 ? .012 : 0), .01 + Math.sin(a) * r * .97); } for (let i = 0; i < N; i++) for (let j = 0; j < 3; j++) { const a = i * 4 + j, b = a + 4; I.push(a, b, a + 1, b, b + 1, a + 1); } const g = new THREE.BufferGeometry(); g.setAttribute('position', new THREE.Float32BufferAttribute(P, 3)); g.setAttribute('uv', new THREE.Float32BufferAttribute(new Float32Array(P.length / 3 * 2), 2)); g.setIndex(I); g.computeVertexNormals(); const back = g.clone(); back.setIndex(I.slice().reverse()); back.computeVertexNormals(); k.of(CLOTH).add(g, c).add(back, c); };
  const placket = (c, y0, y1, n) => { k.of(CLOTH).add(...cloth(y0, y1, () => -.014, () => .014, .0035, c, 4)); for (let i = 0; i < n; i++) { const y = y0 + .02 + (y1 - y0 - .03) * i / (n - 1); k.of(GLOSSY).ball(.0052, shade(c, .45), 0, y, chestZ(0, y) - .004, [1, 1, .45], 8); } k.of(); }, GLOSSY = POLY;
  const flap = (s, y, c) => { const x = s * .078; k.of(CLOTH).add(...cloth(y - .05, y + .05, () => x - .037, () => x + .037, .0045, c, 5, 8)).add(...cloth(y + .022, y + .054, () => x - .039, () => x + .039, .0075, shade(c, .9), 5, 4)); k.of(METAL).ball(.0042, '#4b4d50', x, y + .03, chestZ(x, y + .03) - .008, [1, 1, .5], 6).of(); };
  if (cl) { collar(top, .034, .32); placket(top, -.23, .19, 6); if (!o.vest) { flap(1, .07, top); flap(-1, .07, top); } }
  else if (o.style === 'track') { // yoke, stripe and a zip
    for (const [y0, y1, c] of [[.045, .072, o.stripe], [.072, .2, o.yoke]]) { const R = RIBS.filter(r => r[0] >= y0 - .008 && r[0] <= y1 + .006).map(r => [r[0], r[1] + .0035, r[2] + .0035, r[3], r[4], c]); k.of(CLOTH).add(loft(R, 34, .15, torso), null); }
    collar(o.yoke, .042, .1); k.of(METAL).add(...cloth(-.23, .2, () => -.0035, () => .0035, .006, '#a9a69a', 2)).box(.007, .014, .003, '#c9c4b4', 0, .12, chestZ(0, .12) - .008).of();
  } else if (o.shirt) {
    if (o.style !== 'shirt') {
      const low = o.style === 'coat' ? -.02 : -.09, W = v => .006 + .058 * v; k.of(CLOTH).add(...cloth(low, .215, v => -W(v), W, .003, o.shirt)); // an open V with lapels folded back beside it
      for (const x of [-1, 1]) k.add(...cloth(low - .01, .205, v => x > 0 ? W(v) - .004 : -W(v) - .012 - .026 * Math.sin(v * 2.7), v => x > 0 ? W(v) + .012 + .026 * Math.sin(v * 2.7) : -W(v) + .004, .0085, shade(o.top, .78), 5));
      k.add(...cloth(-.23, low, () => -.0025, () => .0025, .003, '#0c0c0d', 1)); for (let i = 0; i < 2; i++) k.of(POLY).ball(.0075, '#1a1512', .016, low - .025 - i * .06, chestZ(.016, low - .025 - i * .06) - .003, [1, 1, .4], 9); k.of(CLOTH);
      tube(k, [[-.262, .166, .128, 0, 0, o.top], [-.255, .17, .131, 0, 0, o.top], [-.17, .16, .114, 0, 0, o.top], [-.1, .161, .108, 0, 0, o.top]], 12, 34, .18, F(y => .004 * near(y, -.25, .05), 90, ph)); k.add(...cloth(.075, .083, () => -.112, () => -.06, .004, shade(o.top, .6), 4, 1)); collar(shade(o.top, .85), .02, .5);
    } else placket(o.top, -.23, .18, 6);
    if (o.style !== 'coat') { const c = o.style === 'shirt' ? '#26301f' : '#7a3a2a', low = o.style === 'shirt' ? -.15 : -.085, W = v => (v < .06 ? .004 + v * .22 : v > .9 ? .013 : .019 - v * .009); k.of(CLOTH).add(...cloth(low, .195, v => -W(v), W, .009, c, 4)).ball(.014, c, 0, .2, chestZ(0, .2) - .006, [.95, .85, .7], 8); }
    k.of(CLOTH); collar(o.shirt, .03, .28);
  } else if (!dummy) { if (ph < 3) { collar(top, .03, .25); placket(top, ph < 1.5 ? .06 : -.23, .19, ph < 1.5 ? 3 : 7); } else k.of(CLOTH).add(new THREE.TorusGeometry(.0665, .0055, 7, 28).rotateX(Math.PI / 2 - .14), shade(top, .85), 0, .226, .011); }
  if (o.scarf && !dummy) scarf(k, o.scarf); if (o.belts) belts(k); if (o.pack) backpack(k, o); if (o.leaves) { const S = [], r = o.rnd; for (let i = 0; i < 150; i++) { const a = r(-.35, Math.PI + .35), y = r(-.2, .2), q = y > .12 ? .9 : 1.04, nx = Math.cos(a), nz = Math.sin(a); S.push([nx * .19 * q, y + .02, .02 + nz * .15 * q, nx, nz]); } leaves(k, o, S, r, .12); }
  k.of(); out.chest = k;

  // ---- head ----
  k = new Kit(); const warm = new THREE.Color(), base = new THREE.Color(sk), H = new THREE.Color(o.hair), haired = !m && !dummy && o.cut;
  k.of(m ? CLOTH : dummy ? POLY : FLESHY).add(headGrid((x, y, z, a) => { if (m || dummy) return m || sk; const cheek = Math.max(bump(x, y, .043, -.026, .018, .016), bump(x, y, 0, -.028, .012, .012)) * (z < 0 ? 1 : 0), eye = bump(x, y, .031, -.006, .014, .009) * (z < 0 ? 1 : 0), jaw = clamp((-.028 - y) / .014, 0, 1) * clamp((y + .112) / .02, 0, 1) * clamp((.03 - z) / .05, 0, 1) * clamp(Math.hypot(x / .025, (y + .0535) / .0085) - .7, 0, 1), top2 = haired ? 0 : clamp((y - .06) / .03, 0, 1) * .25; return warm.copy(base).lerp(_red, cheek * .16).lerp(_blue, eye * .14).lerp(H, Math.max(top2, jaw * (o.beard ? .55 : o.cut === 4 ? 0 : .13))).clone(); }), null);
  const n0 = k.g[0].attributes.position.count; k.of();
  if (m) { k.of(FLESHY).add(...patch(-.061, .061, -.016, .036, .0022, sk, 22, 8, u => Math.sqrt(Math.max(.03, 1 - Math.abs(u * 2 - 1) ** 3.2)))); k.add(...patch(-.027, .027, -.072, -.036, .0022, sk, 12, 6, u => Math.sqrt(Math.max(.05, 1 - (u * 2 - 1) ** 4)))).of(); } // a knitted mask with a slot for the eyes and a hole for the mouth
  for (const x of [-1, 1]) k.of(PLAIN).ball(.0028, '#2a100d', x * .0062, -.0335, faceZ(x * .0062, -.0335) - .0006, [1, .6, 1], 7).of(); if (!m && o.cut !== 4) for (const s of [-1, 1]) ear(k, s, sk); else if (m) for (const s of [-1, 1]) k.of(CLOTH).ball(.018, m, s * .079, -.004, .012, [.4, 1.2, .9], 10).of();
  if (o.beard && !m && !dummy) { const B = (y, a) => { const w = Math.abs(a), k2 = clamp((1.25 - w) / .15, 0, 1) * clamp((lerp2(-.036, -.008, clamp((w - .5) / .7, 0, 1)) - y) / .008, 0, 1) * clamp((y + .11) / .014, 0, 1), x = Math.sin(a) * .07; return -.003 + k2 * (.006 + .0055 * near(y, -.092, .018) * clamp(1 - w, 0, 1) + .0015 * Math.sin(a * 31 + y * 300)) * clamp(Math.hypot(x / .0235, (y + .0535) / .0105) - .75, 0, 1); }; k.of(HAIRY).add(headGrid(() => o.hair, B, (y, a) => y > -.125 && y < .01 && Math.abs(a) < 1.4), null).of(); }
  const n1 = k.g.reduce((s, g) => s + g.attributes.position.count, 0); if (haired) k.of(HAIRY).add(headGrid(() => o.hair, hairAt(o), (y, a) => y > (o.cut === 4 ? -.13 : -.075) && (Math.abs(a) > .9 || y > .03)), null).of(); // last, see pressHair
  out.head = k;

  for (const s of ['R', 'L']) {
    const sx = s === 'R' ? 1 : -1, arm = rolled(o) ? sk : top, bare = rolled(o);
    k = new Kit(); { const f = F(y => .0048 * near(y, -.12, .05) + .0032 * near(y, .09, .045) + .0008, 165, ph + sx); tube(k, [[-.158, .043, .044, 0, .001, top], [-.145, .0455, .0465, 0, .001, top], [-.09, .05, .0535, 0, -.001, top], [-.02, .054, .058, 0, -.003, top], [.04, .0565, .0605, sx * -.001, 0, top], [.08, .0555, .0615, sx * -.006, .002, top], [.112, .049, .057, sx * -.015, .004, top], [.138, .037, .046, sx * -.029, .007, top], [.155, .02, .028, sx * -.044, .009, top]], 34, 22, 0, f); }
    if (o.stripe) for (const e of [-.011, 0, .011]) stripe(k, y => sx * (y > .04 ? .0575 - (y - .04) * .19 : .0495 + (y + .15) * .042), e, -.145, .15, o.stripe);
    if (mil) { k.of(CLOTH).box(.006, .062, .066, '#3f5261', sx * .062, .055, 0).box(.007, .03, .044, '#c8a24a', sx * .062, .058, 0).box(.0075, .02, .034, '#1c2a33', sx * .062, .058, 0).of(); } else if (war) k.of(CLOTH).add(loft([[.0, .058, .0615, 0, -.002, '#8a1f1a'], [.004, .0595, .063, 0, -.002, '#8a1f1a'], [.036, .0595, .064, 0, -.001, '#8a1f1a'], [.04, .058, .0625, 0, -.001, '#8a1f1a']], 20), null).of();
    if (o.cross && s === 'L') { k.of(CLOTH).add(loft([[-.05, .056, .059, 0, -.002, '#e9e6da'], [-.046, .0585, .0615, 0, -.002, '#e9e6da'], [.004, .0605, .0645, 0, -.002, '#e9e6da'], [.008, .0585, .0625, 0, -.002, '#e9e6da']], 22), null).of(PLAIN).box(.003, .032, .011, '#b3261e', sx * .061, -.02, -.002).box(.003, .011, .032, '#b3261e', sx * .061, -.02, -.002).of(); }
    if (o.leaves) { const S = [], r = o.rnd; for (let i = 0; i < 26; i++) { const a = r(-1.2, 1.2), y = r(-.13, .13), nx = sx * Math.cos(a), nz = Math.sin(a); S.push([nx * .058, y + .02, nz * .06, nx, nz]); } leaves(k, o, S, r, .085); }
    if (bare) k.of(CLOTH).add(loft([[-.17, .05, .051, 0, .001, top], [-.166, .0535, .0545, 0, .001, top], [-.128, .0535, .055, 0, .001, top], [-.122, .05, .051, 0, .001, top]], 20, 0, F(() => .0016, 200, ph)), null).of(); out['uarm' + s] = k;

    k = new Kit(); if (bare) tube(k, [[-.142, .025, .031, 0, 0, sk], [-.12, .0255, .0315, 0, 0, sk], [-.06, .032, .036, 0, .001, sk], [.02, .0405, .043, 0, .001, sk], [.075, .044, .0465, 0, .001, sk], [.13, .0425, .0435, 0, .002, sk], [.145, .041, .042, 0, .001, sk]], 26, 22, 0, (a, y) => .0012 * Math.sin(a * 3 + 1) * near(y, -.03, .09)); else { tube(k, [[-.128, .036, .039, 0, 0, top], [-.1, .0365, .0395, 0, 0, top], [-.04, .0405, .043, 0, 0, top], [.04, .0455, .0485, 0, 0, top], [.1, .0465, .048, 0, .001, top], [.13, .0458, .0468, 0, .001, top], [.145, .0435, .0445, 0, .001, top]], 32, 22, 0, F(y => .0045 * near(y, .11, .045) + .0036 * near(y, -.09, .035) + .0007, 170, ph * 2 + sx)); k.of(CLOTH).add(loft([[-.137, .0325, .036, 0, 0, top], [-.134, .0375, .0405, 0, 0, top], [-.106, .0385, .0415, 0, 0, top], [-.102, .036, .039, 0, 0, top]], 20), null).of(); if (!o.glove) k.of(dummy ? POLY : FLESHY).add(loft([[-.15, .025, .031, 0, 0, sk], [-.12, .0255, .0315, 0, 0, sk]], 18), null).of(); }
    if (!bare && o.stripe) for (const e of [-.011, 0, .011]) stripe(k, y => sx * (y > .02 ? .0465 : .0395 + (y + .13) * .046), e, -.1, .14, o.stripe); if (o.seed % 3 === 0 && s === 'L' && !dummy) { k.of(LEATHER).add(loft([[-.127, .0305, .0365, 0, 0, dark], [-.122, .032, .038, 0, 0, dark], [-.108, .032, .038, 0, 0, dark], [-.103, .0305, .0365, 0, 0, dark]], 18), null).of(METAL).xcyl(.0165, .01, '#8b8678', -.035, -.115, 0, .0165, 16).of(PLAIN).xcyl(.0135, .0012, '#0e1a14', -.0406, -.115, 0, .0135, 14).of(); }
    if (cl && s === 'R' && !bare) k.of(POLY).add(loft([[.1, .049, .05, 0, .004, dark], [.112, .054, .056, 0, .006, dark], [.15, .053, .056, 0, .008, dark], [.16, .047, .05, 0, .006, dark]], 16, .2), null).of(); out['farm' + s] = k;

    k = new Kit(); { const f = F(y => .0055 * near(y, -.19, .06) + .004 * near(y, .17, .06) + .001, 125, ph * 3 + sx); tube(k, [[-.225, .058, .06, 0, -.002, pants], [-.21, .061, .063, 0, -.003, pants], [-.14, .0645, .0675, 0, -.002, pants], [-.03, .0735, .0785, 0, -.003, pants], [.08, .0835, .0895, 0, -.001, pants], [.16, .0885, .0955, sx * .002, .004, pants], [.21, .085, .096, sx * -.001, .008, pants], [.25, .074, .088, sx * -.012, .01, pants], [.275, .05, .066, sx * -.022, .01, pants]], 38, 26, .04, f); }
    if (cl) pocket(k, .09, .13, .026, pants, sx * .088, -.03, .004, -sx * Math.PI / 2, 0); if (mil && s === 'R') k.of(CLOTH).add(loft([[.05, .085, .09, 0, 0, dark], [.075, .087, .092, 0, 0, dark]], 20), null).of(); if (o.stripe) for (const e of [-.012, 0, .012]) stripe(k, y => sx * (.0605 + (y + .22) * .072), e, -.215, .2, o.stripe);
    out['thigh' + s] = k;
    k = new Kit(); { const f = F(y => .0052 * near(y, .17, .06) + (cl ? .0055 : .006) * near(y, cl ? -.1 : -.16, .05) + .001, 125, ph * 5 + sx), tuck = cl ? [[-.155, .05, .054, 0, .006, pants], [-.14, .063, .067, 0, .007, pants], [-.1, .063, .068, 0, .007, pants]] : [[-.212, .052, .062, 0, .004, pants], [-.2, .053, .062, 0, .004, pants], [-.1, .053, .058, 0, .006, pants]]; tube(k, [...tuck, [-.01, .0575, .0645, 0, .01, pants], [.08, .0615, .068, 0, .011, pants], [.16, .0605, .063, 0, .002, pants], [.205, .061, .063, 0, -.003, pants], [.22, .0585, .06, 0, -.002, pants]], 38, 24, .04, f); }
    if (mil) { k.of(POLY).add(loft([[.1, .034, .02, 0, -.054, dark], [.112, .047, .026, 0, -.052, dark], [.18, .054, .03, 0, -.049, dark], [.235, .05, .028, 0, -.046, dark], [.252, .034, .02, 0, -.044, dark]], 18, .45), null).box(.05, .05, .008, '#24282a', 0, .175, -.081).of(CLOTH); for (const y of [.125, .215]) k.add(loft([[y - .011, .065, .07, 0, .002, dark], [y + .011, .066, .071, 0, .002, dark]], 18), null); k.of(); }
    if (o.stripe) for (const e of [-.012, 0, .012]) stripe(k, y => sx * (.054 + (y + .2) * .02), e, -.2, .2, o.stripe); out['shin' + s] = k;

    out['foot' + s] = footwear(o, cl, dummy, sx);
    out['hand' + s] = palm(o, sx);
  }
  const res = {}, tag = [[sk, dummy ? POLY : FLESHY], [o.glove, LEATHER], [m, CLOTH], [pants, CLOTH], [top, dummy ? POLY : CLOTH], [o.kit, CLOTH]].filter(t => t[0]).map(([c, k]) => [new THREE.Color(c), k]);
  const a = new THREE.Color(o.top), b = new THREE.Color(o.leg), eq = (c, i, k) => Math.abs(c.getX(i) - k.r) + Math.abs(c.getY(i) - k.g) + Math.abs(c.getZ(i) - k.b) < 1e-4;
  for (const n in out) {
    const g = res[n] = out[n].geo(), c = g.attributes.color, u = (g.attributes.surf ? g : made(g, 0)).attributes.surf, f = new Float32Array(c.count);
    for (let i = 0; i < c.count; i++) { if (!u.array[i]) for (const [q, k] of tag) if (eq(c, i, q)) { u.array[i] = k; break; } if (o.camo && u.array[i] === CLOTH && lum(c, i, a, b)) f[i] = o.camo; }
    g.setAttribute('camo', new THREE.BufferAttribute(f, 1)); weigh(g, n); if (n !== 'head') continue;
    if (haired) g.hair = [n1, c.count - n1]; g.bare = []; if (!dummy) for (let i = 0; i < c.count; i++) if (u.array[i] === FLESHY) g.bare.push(i); g.tone = c.array.slice();
  }
  return res;
}
const _red = new THREE.Color('#b0402e'), _blue = new THREE.Color('#5d4658');
// Camouflage also belongs on the darker and lighter pieces cut from the same cloth
export function camoTag(g, camo, ...l) { const c = g.attributes.color, u = g.attributes.surf, f = new Float32Array(c.count), L = l.map(h => new THREE.Color(h)); if (camo) for (let i = 0; i < c.count; i++) if ((!u || u.array[i] === CLOTH || !u.array[i]) && lum(c, i, ...L)) f[i] = camo; g.setAttribute('camo', new THREE.BufferAttribute(f, 1)); }
const lum = (c, i, ...l) => l.some(k => { const r = c.getX(i) / k.r, g = c.getY(i) / k.g, b = c.getZ(i) / k.b; return r > .5 && r < 1.3 && Math.abs(r - g) < .06 && Math.abs(g - b) < .06; });
function stripe(k, xAt, e, y0, y1, c) { const N = 14, P = [], I = [], s = Math.sign(xAt(0)); for (let i = 0; i <= N; i++) { const y = y0 + (y1 - y0) * i / N, x = xAt(y) + s * .003; for (const z of [e - .0035, e + .0035]) P.push(x, y, z); } for (let i = 0; i < N; i++) { const a = i * 2; if (s > 0) I.push(a, a + 2, a + 1, a + 1, a + 2, a + 3); else I.push(a, a + 1, a + 2, a + 1, a + 3, a + 2); } const g = new THREE.BufferGeometry(); g.setAttribute('position', new THREE.Float32BufferAttribute(P, 3)); g.setAttribute('uv', new THREE.Float32BufferAttribute(new Float32Array(P.length / 3 * 2), 2)); g.setIndex(I); g.computeVertexNormals(); k.of(CLOTH).add(g, c).of(); }

// Boots lace up over the ankle, shoes stop below it. Toe is at -Z
function footwear(o, cl, dummy, sx) {
  const k = new Kit(), b = o.boot, light = new THREE.Color(b).getHSL({}).l > .5, high = cl || dummy, sole = light ? '#c9c4b8' : '#151413', lace = light ? '#8f8b80' : '#2b2620'; const S = [[.092, -.045], [.1, -.02], [.094, -.012], [-.125, -.016], [-.138, -.024], [-.13, -.038], [-.1, -.045], [.02, -.045], [.03, -.04], [.05, -.04], [.056, -.045]];
  const W = [[-.145, .012], [-.14, .02], [-.132, .031], [-.118, .0395], [-.09, .0445], [-.05, .043], [0, .0395], [.055, .0405], [.08, .037], [.094, .0285], [.1, .019]], wide = z => { let i = 0; while (i < W.length - 2 && z > W[i + 1][0]) i++; const [a, u] = W[i], [c, v] = W[i + 1]; return u + (v - u) * Math.max(0, Math.min(1, (z - a) / (c - a))); };
  const line = []; S.forEach(([z, y], i) => { const [z2, y2] = S[(i + 1) % S.length], n = Math.max(1, Math.ceil(Math.abs(z2 - z) / .012)); for (let j = 0; j < n; j++) line.push([z + (z2 - z) * j / n, y + (y2 - y) * j / n]); });
  const sl = plate(line, .08), P = sl.attributes.position; for (let i = 0; i < P.count; i++) P.setX(i, P.getX(i) / .04 * wide(P.getZ(i) - .004)); sl.computeVertexNormals();
  k.of(LEATHER).add(sl, sole, 0, 0, -.004); // sole, rounded like a footprint, then the upper from heel to toe
  const up = [[-.1, .03, .024, 0, .012, b], [-.092, .036, .034, 0, .014, b], [-.05, .038, .04, 0, .018, b], [.0, .037, .038, 0, .017, b], [.045, .04, .031, 0, .01, b], [.085, .0415, .025, 0, .003, b], [.118, .036, .02, 0, -.002, b], [.134, .024, .013, 0, -.006, b], [.139, .01, .006, 0, -.009, b]]; k.add(loft(dense(up, 22), 22, .12), null, 0, 0, 0, -Math.PI / 2);
  k.add(loft(dense(high ? [[.0, .036, .05, 0, .044, b], [.03, .038, .052, 0, .042, b], [.06, .0415, .05, 0, .04, b], [.1, .046, .052, 0, .038, b], [.125, .049, .055, 0, .037, b], [.13, .046, .052, 0, .037, b]].slice(0, dummy ? 3 : 9) : [[.0, .036, .05, 0, .044, b], [.022, .036, .049, 0, .042, b], [.034, .037, .047, 0, .042, b], [.038, .033, .043, 0, .042, b]], high ? 16 : 7), 20, .1, folds(y => .002 * near(y, .045, .03), 220, sx)), null);
  if (!high && !dummy) k.of(CLOTH).add(loft([[.03, .032, .04, 0, .041, '#23262b'], [.09, .035, .042, 0, .038, '#23262b']], 16), null); if (dummy) return k;
  for (let i = 0; i < 4; i++) k.of(CLOTH).box(.044 - i * .002, .0042, .0052, lace, 0, .0425 + i * .0062, -.035 + i * .0145, .5, (i % 2 ? .22 : -.22)); if (high) for (let i = 0; i < 5; i++) k.box(.036, .005, .004, lace, 0, .062 + i * .0145, -.0105 - (i * .0008), 0, 0, i % 2 ? .16 : -.16); k.of(METAL); for (let i = 0; i < (high ? 5 : 0); i++) for (const s of [-1, 1]) k.ball(.0026, '#4b4d50', s * .021, .062 + i * .0145, -.007, 1, 6); k.of(LEATHER);
  if (light) for (const s of [-1, 1]) for (let i = 0; i < 3; i++) k.box(.003, .034, .007, o.top, s * .0385, .014, -.012 + i * .015, .5); else k.box(.02, .03, .006, b, 0, high ? .115 : .03, .093); for (let i = 0; i < 9; i++) { const z = -.12 + i * .0245 + (i > 5 ? .012 : 0); k.box(wide(z) * 2 + .002, .006, .008, sole, 0, -.044, z); } return k.of();
}
// The hand hangs down with the palm toward the body: thickness along X, thumb side at -Z
function palm(o, sx) {
  const g = o.glove || o.skin, k = new Kit(), gl = !!o.glove; k.of(gl ? LEATHER : o.team === 4 ? POLY : FLESHY); const s = sx > 0 ? -1 : 1; // s points into the palm
  k.add(loft(dense([[-.05, .0085, .039, 0, -.001, g], [-.044, .0135, .0425, 0, -.001, g], [-.025, .0155, .043, 0, 0, g], [.01, .017, .0395, 0, 0, g], [.035, .0185, .034, 0, 0, g], [.055, .0225, .03, 0, 0, g], [.075, .0245, .0305, 0, 0, g]], 18), 20, .3), null); k.ball(.0165, g, s * .008, .008, -.029, [.95, 1.75, .95], 12).ball(.0135, g, s * .007, .012, .026, [.8, 1.9, .85], 10);
  for (const [z, r] of [[-.03, .0082], [-.0105, .0088], [.009, .0085], [.0275, .0074]]) { k.ball(r, g, -s * .0095, -.045, z, [.95, 1.1, .95], 8); if (!gl) k.add(new THREE.CylinderGeometry(.0016, .0022, .055, 6), g, -s * .0152, -.014, z * .85, z * 2, 0, 0); }
  if (gl) { k.of(POLY).box(.01, .018, .07, '#101112', -s * .0165, -.036, -.001); for (const z of [-.03, -.0105, .009, .0275]) k.ball(.0068, '#1b1d20', -s * .021, -.037, z, [.7, 1.2, 1], 7); k.of(LEATHER).add(loft([[.036, .021, .036, 0, 0, shade(g, .8)], [.04, .0245, .0385, 0, 0, shade(g, .8)], [.074, .0275, .0405, 0, 0, shade(g, .8)], [.08, .026, .039, 0, 0, shade(g, .8)]], 18, .2), null); } return k.of();
}

export function buildFingers(o, side) {
  const g = new THREE.Group(), c = o.glove || o.skin, s = side === 'R' ? -1 : 1, kind = o.glove ? LEATHER : o.team === 4 ? POLY : FLESHY; // curl direction, toward palm
  const mat = bodyMat(), nail = shade(o.skin, 1.35); g.bones = [];
  const coat = k => { const q = k.geo(), n = q.attributes.position.count; q.setAttribute('camo', new THREE.BufferAttribute(new Float32Array(n), 1)); const m = new THREE.Mesh(q, mat); m.castShadow = m.receiveShadow = true; return m; };
  const finger = (z, len, x = 0, y = -.045, w = 1) => {
    const a = new THREE.Group(), b = new THREE.Group(), l1 = len * .52, l2 = len * .5; a.position.set(x, y, z);
    const k = new Kit().of(kind); k.add(loft(dense([[-l1 - .003, .0068 * w, .0072 * w, 0, 0, c], [-l1, .0082 * w, .0084 * w, 0, 0, c], [-l1 * .55, .0076 * w, .0079 * w, 0, 0, c], [-l1 * .15, .0086 * w, .0088 * w, 0, 0, c], [.006, .0078 * w, .0082 * w, 0, 0, c]], 9), 12), null);
    const q = new Kit().of(kind); q.add(loft(dense([[-l2, .0026 * w, .003 * w, s * .0012, 0, c], [-l2 + .003, .0052 * w, .0058 * w, s * .0008, 0, c], [-l2 * .78, .0068 * w, .0073 * w, 0, 0, c], [-l2 * .42, .0076 * w, .0078 * w, 0, 0, c], [-l2 * .2, .0072 * w, .0075 * w, 0, 0, c], [.002, .0079 * w, .0081 * w, 0, 0, c]], 10), 12), null); if (!o.glove && o.team !== 4) q.of(9).add(new THREE.SphereGeometry(1, 8, 6).scale(.0014, .0055 * w, .0046 * w), nail, -s * .0062 * w, -l2 * .8, 0, 0, 0, s * .1);
    a.add(coat(k)); b.position.y = -l1; b.add(coat(q)); a.add(b); g.add(a); return [a, b];
  };
  [-.03, -.0105, .009, .0275].forEach((z, i) => g.bones.push(finger(z, [.078, .085, .08, .064][i], 0, -.045, [1, 1.04, 1, .88][i])));
  const [ta, tb] = finger(-.036, .07, s * .003, -.002, 1.16); // thumb
  g.thumb = [ta, tb];
  g.curl = (k, thumb = k) => {
    for (const [a, b] of g.bones) { a.rotation.z = s * k * 1.35; b.rotation.z = s * k * 1.5; }
    ta.rotation.set(.75 - thumb * .3, 0, s * (thumb * 1.0)); tb.rotation.z = s * thumb * .7;
  };
  g.curl(.25);
  return g;
}

// ---- one skin over many bones ----
// Each part's corners near a joint follow the bones on both sides of it, by an amount that depends only on where they are, so the
// two halves of an elbow always meet. Heights and places are those of the rest pose in character.js.
export const ORDER = ['pelvis', 'chest', 'head', 'uarmR', 'farmR', 'handR', 'thighR', 'shinR', 'footR', 'uarmL', 'farmL', 'handL', 'thighL', 'shinL', 'footL'];
const AT = { pelvis: [0, .98, 0], chest: [0, 1.28, 0], head: [0, 1.665, 0], uarm: [.215, 1.295, 0], farm: [.215, 1.02, 0], hand: [.215, .835, 0], thigh: [.1, .71, 0], shin: [.1, .295, 0], foot: [.1, .045, -.03] };
const ss = (a, b, x) => { x = clamp((x - a) / (b - a), 0, 1); return x * x * (3 - 2 * x); };
function weigh(g, name) {
  const s = name.match(/[RL]$/)?.[0], n = name.replace(/[RL]$/, ''), sx = s === 'L' ? -1 : 1, c = AT[n], p = g.attributes.position, I = new Uint16Array(p.count * 4), W = new Float32Array(p.count * 4), id = m => ORDER.indexOf(m), me = id(name);
  for (let i = 0; i < p.count; i++) {
    const x = p.getX(i) + c[0] * sx, y = p.getY(i) + c[1], z = p.getZ(i) + c[2]; let o = me, w = 0; const low = (nm, j, b) => { const v = 1 - ss(j - b, j + b, y); if (v > w) { w = v; o = id(nm); } }, high = (nm, j, b) => { const v = ss(j - b, j + b, y); if (v > w) { w = v; o = id(nm); } };
    if (n === 'pelvis') { high('chest', 1.07, .09); if (w < .02) { const v = (1 - ss(.86, .96, y)) * ss(.015, .06, Math.abs(x)) * .75; if (v > w) { w = v; o = id(x > 0 ? 'thighR' : 'thighL'); } } }
    else if (n === 'chest') { low('pelvis', 1.07, .09); high('head', 1.51, .035); const v = ss(.15, .24, Math.abs(x)) * ss(1.32, 1.41, y); if (v > w) { w = v; o = id(x > 0 ? 'uarmR' : 'uarmL'); } }
    else if (n === 'head') low('chest', 1.51, .035);
    else if (n === 'uarm') { low('farm' + s, 1.15, .055); const v = (1 - ss(.15, .24, Math.abs(x))) * ss(1.33, 1.44, y); if (v > w) { w = v; o = id('chest'); } }
    else if (n === 'farm') { high('uarm' + s, 1.15, .055); low('hand' + s, .89, .02); } else if (n === 'hand') high('farm' + s, .89, .02);
    else if (n === 'thigh') { low('shin' + s, .5, .06); const v = ss(.86, .97, y) * .8; if (v > w) { w = v; o = id('pelvis'); } } else if (n === 'shin') { high('thigh' + s, .5, .06); low('foot' + s, .09, .03); } else if (n === 'foot') high('shin' + s, .1, .035);
    I[i * 4] = me; I[i * 4 + 1] = o; W[i * 4] = 1 - w; W[i * 4 + 1] = w;
  }
  g.setAttribute('skinIndex', new THREE.BufferAttribute(I, 4)); g.setAttribute('skinWeight', new THREE.BufferAttribute(W, 4));
}
// Cut the skin between two parts, when one of them comes off
// Every part is rounded off inside its neighbour. Cut across, that cap has to go, or it hides what is in there
export function trim(g, at, s, R) { const P = g.attributes.position; for (let i = 0; i < P.count; i++) if (s * (P.getY(i) - at.y) > 0 && Math.hypot(P.getX(i) - at.x, P.getZ(i) - at.z) < R) P.setY(i, at.y); P.needsUpdate = true; }
export function unjoin(g, other) { const I = g.attributes.skinIndex, W = g.attributes.skinWeight, o = ORDER.indexOf(other); for (let i = 0; i < I.count; i++) if (I.getY(i) === o && W.getY(i)) W.setXYZW(i, 1, 0, 0, 0); W.needsUpdate = true; }

// Camouflage: three layers of soft-edged blotches, laid over the body from three sides
function camoTex() {
  const S = 256, d = new Uint8Array(S * S * 4), rnd = dice(91), grid = f => { const g = Float32Array.from({ length: f * f }, () => rnd()); return (x, y) => { const u = x / S * f, v = y / S * f, i = u | 0, j = v | 0, a = u - i, b = v - j, s = a * a * (3 - 2 * a), t = b * b * (3 - 2 * b), G = (p, q) => g[q % f * f + p % f]; return (G(i, j) * (1 - s) + G(i + 1, j) * s) * (1 - t) + (G(i, j + 1) * (1 - s) + G(i + 1, j + 1) * s) * t; }; };
  const L = [0, 1, 2].map(() => [grid(9), grid(21), grid(47)]); for (let y = 0; y < S; y++) for (let x = 0; x < S; x++) for (let c = 0; c < 4; c++) d[(y * S + x) * 4 + c] = c > 2 ? 255 : clamp((((L[c][0](x, y) * .5 + L[c][1](x, y) * .33 + L[c][2](x, y) * .17) - [.52, .57, .61][c]) * 11 + .5), 0, 1) * 255;
  const t = new THREE.DataTexture(d, S, S); t.wrapS = t.wrapT = THREE.RepeatWrapping; t.magFilter = THREE.LinearFilter; t.minFilter = THREE.LinearMipmapLinearFilter; t.generateMipmaps = true; t.anisotropy = 4; t.needsUpdate = true; return t;
}
let _mat;
export function bodyMat() {
  if (_mat) return _mat; const map = { value: camoTex() };
  return (_mat = surfaced(new THREE.MeshStandardMaterial({ vertexColors: true }), s => {
    soaked(s);
    s.uniforms.camoMap = map; s.vertexShader = 'attribute float camo; flat varying float vCamo;\n' + s.vertexShader.replace('#include <begin_vertex>', '#include <begin_vertex>\n vCamo = camo;');
    s.fragmentShader = 'uniform sampler2D camoMap; flat varying float vCamo;\n' + camoGLSL() + s.fragmentShader.replace('/*tint*/', `if (vCamo > .5) { vec3 w = pow(abs(normalize(vN0 + 1e-5)), vec3(5.)); w /= w.x + w.y + w.z; vec3 q = vO * 1.75; if (vCamo > 2.5) { int i = int(vCamo + .5); diffuseColor.rgb *= camoAt(q.zy, i) * w.x + camoAt(q.xz, i) * w.y + camoAt(q.xy, i) * w.z; } else { vec3 m = texture2D(camoMap, q.zy).rgb * w.x + texture2D(camoMap, q.xz).rgb * w.y + texture2D(camoMap, q.xy).rgb * w.z;
      bool g = vCamo > 1.5; vec3 c = g ? vec3(.62, .66, .34) : vec3(.5, .56, .62); c = mix(c, g ? vec3(.26, .3, .13) : vec3(.2, .25, .3), m.r); c = mix(c, g ? vec3(.36, .2, .1) : vec3(.09, .11, .14), m.g); c = mix(c, g ? vec3(.055, .05, .035) : vec3(.86, .92, .96), m.b); diffuseColor.rgb *= c * 1.35; } }\n`);
  }));
}
