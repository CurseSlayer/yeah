// What can be bolted to a gun. fit() returns a copy of the gun's numbers with the parts worked in, and dress() adds them to its model.
// A gun's parts are five small numbers, one per slot, so they pack into two bytes for the network.
import * as THREE from 'three';
import { V } from './physics.js';
import { GUNS, tube, ring, irons } from './guns.js';

const STEEL = '#26282b', DARK = '#17181a', WORN = '#4b4d50', RED = '#ff2a18', GREEN = '#4dff6a';
export const SLOTS = ['sight', 'muzzle', 'under', 'side', 'mag'];
export const SLOT_NAME = { sight: 'Sight', muzzle: 'Muzzle', under: 'Under the barrel', side: 'On the rail', mag: 'Magazine' };
export const ATT = {
  sight: [{ name: 'Iron sights', does: 'Nothing to break, nothing in the way' }, { name: 'Red dot', does: 'Quick to find, both eyes open', w: .15, aim: 1.06, h: .032 }, { name: 'Holographic', does: 'A ring and a dot in a wide window', w: .28, h: .034 }, { name: '2x prism', does: 'Twice as close, still quick', w: .35, mag: 2, aim: .94, h: .034 }, { name: '4x scope', does: 'Fine crosshair with marks for holding over', w: .5, mag: 4, aim: .85, h: .036 }, { name: '3-9x scope', does: 'The wheel changes the power. Slow to find anything near', w: .75, mag: 6, zoom: true, aim: .72, h: .04 }],
  muzzle: [{ name: 'Bare muzzle', does: 'As it left the factory' }, { name: 'Suppressor', does: 'Much quieter, no flash, a longer gun', w: .45, dmg: .95, recoil: .88, climb: .9, flash: .12, aim: .94, len: .165 }, { name: 'Muzzle brake', does: 'Less kick, more noise and flash', w: .12, recoil: .72, climb: .7, noise: 1.25, flash: 1.5, len: .06 }, { name: 'Flash hider', does: 'Hardly any flash, a little steadier', w: .08, climb: .9, flash: .3, len: .05 }, { name: 'Tight choke', does: 'Keeps the shot together further out', w: .1, spread: .55, len: .045 }, { name: 'Long barrel', does: 'Hits harder and straighter, handles slower', w: .6, dmg: 1.07, speed: 1.1, spread: .65, aim: .88, len: .12 }],
  under: [{ name: 'Nothing', does: 'Hold it by the handguard' }, { name: 'Upright grip', does: 'Keeps the muzzle down', w: .15, climb: .76, recoil: .94 }, { name: 'Angled grip', does: 'Comes up to the eye faster', w: .12, aim: 1.2, climb: .92 }, { name: 'Bipod', does: 'Crouch or lie down and aim: hardly any kick', w: .5, bipod: true, aim: .95 }],
  side: [{ name: 'Nothing', does: 'Nothing to give you away' }, { name: 'Laser', does: 'Shows where the barrel points, to everyone. L switches it off', w: .1, laser: true, loose: .8 }, { name: 'Torch', does: 'Lights up dark rooms. L switches it off', w: .15, torch: true }, { name: 'Laser and torch', does: 'Both in one box. L switches them off', w: .25, laser: true, torch: true, loose: .8 }],
  mag: [{ name: 'Standard', does: 'What it was built for' }, { name: 'Extended', does: 'Half as many rounds again, slower to load', w: .3, cap: 1.5, reload: 1.18 }, { name: 'Pull tab', does: 'A loop of tape on the bottom: quicker to change', reload: .72 }],
};
// Top of the receiver, where a sight sits: [height, distance]
const RAIL = { rifle: [.089, -.07], carbine: [.086, -.07], marksman: [.086, -.08], hunter: [.066, -.07], smg: [.082, -.08], quiet: [.077, -.08], lmg: [.094, -.12], shotgun: [.071, -.07], pistol: [.05, .02], machine: [.056, .02], revolver: [.062, -.05], handcannon: [.07, -.11], veteran: [.053, .02], battle: [.089, -.08], bullpup: [.09, -.06], pdw: [.084, -.07], drum: [.071, -.07], autoshot: [.09, -.08], lever: [.076, -.07], heavyrifle: [.096, -.1], shorty: [.086, -.06], burst: [.088, -.07], wasp: [.078, -.06], belt: [.1, -.12], plinker: [.066, -.07], twins: [.074, -.06], thumper: [.084, -.05], brick: [.084, -.07], snub: [.052, -.03] };
export const STD = { carbine: [1, 0, 0, 0, 0], bullpup: [1, 0, 0, 0, 0], pdw: [1, 0, 0, 0, 0], marksman: [4, 0, 0, 0, 0], heavyrifle: [5, 0, 0, 0, 0], shorty: [2, 0, 0, 0, 0], burst: [3, 0, 0, 0, 0] };
export const bare = type => [...(STD[type] || [0, 0, 0, 0, 0])];

export function options(type, slot) {
  const d = GUNS[type]; if (!d || d.melee || d.tool) return [0]; const long = d.slot === 1;
  if (slot === 'sight') return !RAIL[type] ? [0] : long ? [0, 1, 2, 3, 4, 5] : [0, 1]; if (slot === 'muzzle') return d.brk || d.quiet && type !== 'pocket' && type !== 'plinker' ? [0] : type === 'pocket' ? [0, 1] : d.pellets ? [0, 1, 2, 4] : long ? [0, 1, 2, 3, 5] : [0, 1, 2];
  if (slot === 'under') return !long || d.slide || d.brk || type === 'drum' || type === 'lever' ? [0] : type === 'hunter' || type === 'plinker' ? [0, 3] : [0, 1, 2, 3]; if (slot === 'side') return d.brk || type === 'pocket' ? [0] : [0, 1, 2, 3]; return !d.mag ? [0] : d.cap > 45 ? [0, 2] : [0, 1, 2];
}
export const clean = (type, att) => SLOTS.map((s, i) => (options(type, s).includes(att?.[i]) ? att[i] : bare(type)[i]));
export const code = a => a[0] | a[1] << 3 | a[2] << 6 | a[3] << 9 | a[4] << 11;
export const decode = c => [c & 7, c >> 3 & 7, c >> 6 & 7, c >> 9 & 3, c >> 11 & 3];
export const randomFit = (type, much = .4) => clean(type, SLOTS.map((s, i) => { const o = options(type, s); return Math.random() < much ? o[Math.random() * o.length | 0] : bare(type)[i]; }).map((v, i) => (i === 0 && v > 3 && GUNS[type].auto ? 1 : v)));

const cache = {};
export function fit(type, att) {
  const base = GUNS[type]; if (!base || base.melee || base.tool) return base; att = clean(type, att); const key = type + code(att); if (cache[key]) return cache[key];
  const d = Object.create(base), P = SLOTS.map((s, i) => ATT[s][att[i]]); d.att = att; d.flash = 1; d.aim = 1; d.reload = 1; d.hold = 1; d.loud = base.quiet || 1; d.rail = RAIL[type];
  for (const p of P) { for (const k of ['recoil', 'climb', 'spread', 'dmg', 'speed', 'reload', 'aim', 'flash']) if (p[k]) d[k] *= p[k]; if (p.w) d.weight += p.w * (base.slot === 2 ? .5 : 1); if (p.noise) d.loud *= p.noise; if (p.loose) d.hold *= p.loose; for (const k of ['laser', 'torch', 'bipod']) if (p[k]) d[k] = p[k]; if (p.cap) d.cap = Math.round(base.cap * p.cap); }
  const m = P[1], s = att[0]; if (m.len) { d.muzzle = base.muzzle.clone(); d.muzzle.z -= m.len * (base.slot === 2 ? .8 : 1); } if (att[1] === 1) { d.quiet = (base.quiet || 1) * (base.speed > 480 || base.pellets ? .42 : .26); d.loud = d.quiet; d.sound = base.pellets || base.speed > 480 ? 'supr' : 'supp'; }
  if (s) d.sight = d.rail[0] + (base.slot === 2 ? .017 : P[0].h); else if (STD[type]) d.sight = d.rail[0] + .024;
  if (s) { const [ry, rz] = d.rail, y = d.sight, small = base.slot === 2, L = s === 5 ? .2 : .15, c = rz + .005; // the glass: where it is, how wide, and how much it magnifies
    d.lens = s === 1 ? { y, z: rz - (small ? .008 : .003), w: small ? .02 : .03, h: small ? .019 : .035 } : s === 2 ? { y, z: rz - .02, w: .041, h: .043, holo: true } : s === 3 ? { y, z: rz + .0435, r: .0152, front: rz - .056, fr: .0185, mag: 2 } : { y, z: c + L / 2 + .017, r: .0192, front: c - L / 2 - .034, fr: s === 5 ? .024 : .02, mag: P[0].mag, zoom: s === 5 }; }
  d.gripY = base.support.y - .018; if (att[2] === 1) d.support = V(0, d.gripY - .004, base.support.z - .03); d.lamp = base.slot === 2 ? V(0, base.muzzle.y - .034, base.muzzle.z + .035) : V(.034, base.muzzle.y - .002, base.support.z - .1); d.pen = base.pen * (d.speed / base.speed) ** .5; return (cache[key] = d);
}

export function dress(k, d) {
  if (d.slot === 1) { k.box(.022, .034, .036, DARK, 0, .006, .008); if (d.mag && d.magAt.y < .01) k.box(.02, .05, .042, STEEL, d.magAt.x, d.magAt.y + .012, d.magAt.z); } // the grip and the magazine meet the receiver
  if (!d.att) return; const [s, m, u, e] = d.att, small = d.slot === 2, M = Object.getPrototypeOf(d).muzzle, [ry, rz] = d.rail || [0, 0], y = d.sight;
  if (s === 0 && STD[Object.keys(GUNS).find(g => GUNS[g] === Object.getPrototypeOf(d))]) irons(k, d.support.z - .02, rz + .06, y);
  if (s === 1 && small) k.box(.018, .005, .03, DARK, 0, ry + .002, rz).box(.002, .019, .006, DARK, -.0105, y, rz - .008).box(.002, .019, .006, DARK, .0105, y, rz - .008).box(.023, .002, .006, DARK, 0, y + .0105, rz - .008);
  else if (s === 1) { k.box(.026, .014, .045, DARK, 0, ry + .006, rz).box(.004, .036, .03, DARK, -.0165, y, rz).box(.004, .036, .03, DARK, .0165, y, rz).box(.037, .004, .03, DARK, 0, y + .019, rz).box(.012, .01, .012, WORN, .022, y - .012, rz); }
  else if (s === 2) { k.box(.034, .018, .085, '#23262a', 0, ry + .009, rz).box(.004, .044, .04, '#23262a', -.022, y, rz - .015).box(.004, .044, .04, '#23262a', .022, y, rz - .015).box(.048, .005, .042, '#23262a', 0, y + .0235, rz - .015).box(.03, .012, .02, '#3a3e42', 0, ry + .02, rz + .03); }
  else if (s === 3) { k.box(.024, .016, .05, STEEL, 0, ry + .008, rz); tube(k, .0165, .085, DARK, 0, y, rz); tube(k, .0195, .02, DARK, 0, y, rz - .045); ring(k, .0195, .0028, DARK, 0, y, rz - .055); ring(k, .0165, .003, DARK, 0, y, rz + .042); k.box(.012, .01, .014, WORN, 0, y + .019, rz); }
  else if (s > 3) { const L = s === 5 ? .2 : .15, r = s === 5 ? .025 : .021, c = rz + .005; tube(k, .0165, L, DARK, 0, y, c); tube(k, r, .05, DARK, 0, y, c - L / 2 - .01); tube(k, .0205, .035, DARK, 0, y, c + L / 2); ring(k, r, .003, DARK, 0, y, c - L / 2 - .035); ring(k, .0205, .003, DARK, 0, y, c + L / 2 + .018); for (const z of [-.045, .035]) k.box(.012, y - ry - .012, .016, STEEL, 0, (y + ry - .012) / 2, c + z).box(.036, .008, .014, STEEL, 0, y - .017, c + z); k.box(.012, .014, .014, DARK, 0, y + .02, c).box(.014, .012, .014, DARK, .02, y, c); }
  const L = small ? .8 : 1, fat = d.pellets ? .006 : 0; if (m === 1) { const n = .165 * L, r = (small ? .0155 : .0195) + fat; k.cyl(r, n + .02, '#1a1b1d', 0, M.y, M.z - n / 2 + .01, r, 16).cyl(r * .5, .004, '#050505', 0, M.y, M.z - n - .001); for (let i = 0; i < 5; i++) k.cyl(r * 1.035, .003, '#2c2e31', 0, M.y, M.z - n * (.12 + i * .19), r * 1.035, 16); }
  else if (m === 2) { k.box(.028 + fat * 2, .024 + fat * 2, .055 * L, DARK, 0, M.y, M.z - .026 * L).cyl(.0075 + fat, .004, '#050505', 0, M.y, M.z - .056 * L); for (let i = 0; i < 3; i++) k.box(.03 + fat * 2, .012, .007, '#050505', 0, M.y, M.z - (.014 + i * .015) * L); } else if (m === 3) { for (let i = 0; i < 4; i++) { const a = i * 1.571 + .785; k.box(.0045, .0045, .036, STEEL, Math.cos(a) * .0095, M.y + Math.sin(a) * .0095, M.z - .034); } k.cyl(.0125, .02, STEEL, 0, M.y, M.z - .008); }
  else if (m === 4) k.cyl(.0165, .05, WORN, 0, M.y, M.z - .02, .0155, 16).cyl(.011, .004, '#050505', 0, M.y, M.z - .045); else if (m === 5) k.cyl(.0125, .17, STEEL, 0, M.y, M.z - .035, .0125, 14).cyl(.0145, .02, DARK, 0, M.y, M.z - .11, .0145, 14).cyl(.0065, .003, '#050505', 0, M.y, M.z - .121);
  const B = Object.getPrototypeOf(d).support, gz = B.z - .03, gy = d.gripY; if (u === 1) k.box(.026, .012, .05, DARK, 0, gy, gz).ycyl(.0135, .082, '#1f2223', 0, gy - .046, gz, .0125, 12).ycyl(.0155, .008, DARK, 0, gy - .088, gz); else if (u === 2) k.box(.026, .012, .1, DARK, 0, gy, gz - .01).box(.024, .03, .1, '#1f2223', 0, gy - .018, gz - .012, .42); else if (u === 3) { k.box(.03, .014, .03, DARK, 0, gy, gz - .1); for (const x of [-1, 1]) k.ycyl(.0055, .2, STEEL, x * .045, gy - .09, gz - .13, .0045, 8).box(.014, .008, .02, DARK, x * .046, gy - .19, gz - .13); }
  if (e) { const p = d.lamp, two = e === 3; k.box(small ? .024 : .022, two ? .034 : .024, .055, '#1b1d20', p.x, p.y, p.z + .03); if (!small) k.box(.02, .012, .03, DARK, p.x - .016, p.y, p.z + .03); if (e !== 1) k.cyl(.011, .03, '#25282b', p.x, p.y + (two ? .008 : 0), p.z + .002, .0125, 14).cyl(.0095, .002, '#f2f3e2', p.x, p.y + (two ? .008 : 0), p.z - .0135, .0095, 14); if (e !== 2) k.cyl(.0035, .003, RED, p.x, p.y - (two ? .01 : 0), p.z + .001); }
}
export const summary = d => (d.att || []).map((v, i) => (v ? ATT[SLOTS[i]][v].name : '')).filter(Boolean);
