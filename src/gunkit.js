// The parts bin the guns are put together from. Outlines are drawn in the side view as [distance back, height]; forward is negative.
import * as THREE from 'three';
import { loft, dense, METAL, POLY, GRAIN, LEATHER, PLAIN } from './mesh.js';

export const STEEL = '#26282b', DARK = '#17181a', WORN = '#4b4d50', WOOD = '#64452a', BRASS = '#b58a3c', BLACK = '#1f2223', HOLE = '#050505';
const T = Math.PI, raw = (k, w, h, d, c, x, y, z) => k.add(new THREE.BoxGeometry(w, h, d), c, x, y, z);

// A solid drawn out along the barrel: rings of [forward distance, half width, half height, x, y, colour]
export const along = (k, rings, seg = 16, sq = 0, n = 0) => k.add(loft(n ? dense(rings, n) : rings, seg, sq), null, 0, 0, 0, -T / 2);
export const barrel = (k, z0, z1, r, y, c = STEEL, r2 = r) => { k.cyl(r, z0 - z1, c, 0, y, (z0 + z1) / 2, r2, 18); k.of(PLAIN).cyl(r2 * .55, .0016, HOLE, 0, y, z1 - .0004, r2 * .55, 12).of(); };
// Accessory rail: a dovetail with a tooth every centimetre
export function rail(k, z0, z1, y, w = .021, c = DARK) { k.box(w * .72, .006, z0 - z1, c, 0, y - .0055, (z0 + z1) / 2); for (let z = z0 - .003; z > z1 + .002; z -= .01) raw(k, w, .0042, .0052, c, 0, y - .0021, z - .0026); return k; }
export function sideRail(k, z0, z1, x, y, c = DARK) { const s = Math.sign(x); k.box(.004, .012, z0 - z1, c, x, y, (z0 + z1) / 2); for (let z = z0 - .003; z > z1 + .002; z -= .01) raw(k, .004, .019, .0052, c, x + s * .0025, y, z - .0026); }
// Trigger, its guard and the two pins that hold them
export function trigger(k, { y = .016, z = -.037, c = STEEL, w = .028, pins = true, big = 0, dz = 0 } = {}) {
  const g = new THREE.TorusGeometry(1, .075, 7, 18, T); g.scale(.0295 + big, .034 + big, .055); g.rotateZ(T); g.rotateY(T / 2); k.add(g, c, 0, y, z);
  k.side([[-.0405, .024], [-.0335, .024], [-.034, .002], [-.0385, -.0105], [-.0425, -.0165], [-.0445, -.0155], [-.0415, -.007], [-.0395, .002]].map(([a, b]) => [a - z * 0 + dz, b + y - .016]), .0062, WORN);
  if (pins) for (const [a, b] of [[z + .012, y + .011], [z + .046, y + .012]]) k.xcyl(.0032, w + .0016, WORN, 0, b, a, .0032, 10);
}
// A grip shaped like the inside of a fist
const wooden = c => { const q = new THREE.Color(c); return q.r > q.b * 1.8; };
export function grip(k, c = BLACK, { a = .3, len = .098, w = .0148, d = .0215, y = .014, z = .004, swell = 1, kind } = {}) {
  const R = []; for (let i = 0; i <= 14; i++) { const t = i / 14, yy = y - len * t, f = 1 + .07 * Math.sin(t * 19) * swell * (t < .8 ? 1 : 0), b = Math.sin(t * T) * .12 + (t > .9 ? -.12 : 0) + (t < .08 ? .1 : 0); R.push([yy, w * (1 + b), d * (f + b * .5), 0, z + len * t * a + (t < .15 ? (.15 - t) * .04 : 0), c]); }
  if (kind !== undefined) k.of(kind); k.add(loft(R.reverse(), 16, .22), null); k.of();
  // panels let into both sides, cut with a grid so it does not slip, and the screw that holds them
  const X = w * 1.135, at = (t, e) => [z + len * t * a + e * d, y - len * t], col = new THREE.Color(c).multiplyScalar(wooden(c) ? 1.16 : .74), ln = new THREE.Color(c).multiplyScalar(wooden(c) ? .55 : 1.5); if (wooden(c)) k.of(GRAIN); k.side([at(.2, -.58), at(.16, .5), at(.3, .7), at(.78, .66), at(.86, .5), at(.86, -.5), at(.74, -.66), at(.36, -.66)], X * 2, col); k.of(PLAIN); for (let i = 0; i < 11; i++) { const t = .27 + i * .05, [Z, Y] = at(t, 0); k.add(new THREE.BoxGeometry(X * 2 + .0006, .0009, d * 1.14), ln, 0, Y, Z); } for (let i = -3; i < 4; i++) { const [Z, Y] = at(.52, i * .17); k.add(new THREE.BoxGeometry(X * 2 + .0006, len * .53, .0009), ln, 0, Y, Z, -Math.atan(a)); } k.of(); { const [Z, Y] = at(.52, 0); k.xcyl(.0034, X * 2 + .0016, WORN, 0, Y, Z, .0034, 12).of(PLAIN).add(new THREE.BoxGeometry(X * 2 + .002, .0011, .005), HOLE, 0, Y, Z, .7).of(); } k.box(w * 2.02, .004, d * 1.9, DARK, 0, y - len - .001, z + len * a);
}
// ---- stocks, all ending where the shoulder is, about .25 behind the hand ----
export const STOCK = {
  // one piece of wood from the receiver back
  wood(k, c = WOOD, { y = .03, z0 = .045, drop = .036, h0 = .034, h1 = .105, w = .034, pad = WORN, z1 = .25, comb = 0 } = {}) { const t = z1 - z0, Y = y - drop; k.side([[z0, y + h0 / 2], [z0 + t * .28, y + h0 * .42 - drop * .2], [z0 + t * .42, y + h0 * .5 - drop * .18 + comb], [z1, Y + h1 * .42 + comb], [z1, Y - h1 * .58], [z0 + t * .72, Y - h1 * .36], [z0 + t * .36, y - h0 * .72 - drop * .2], [z0, y - h0 / 2]], w, c); k.of(LEATHER).box(w * 1.01, h1 * 1.02, .009, pad, 0, Y - h1 * .08 + comb / 2, z1 + .003).of(); sling(k, 0, Y - h1 * .4, z0 + t * .8); },
  // straight grip and butt in one, for hunting and lever guns
  sport(k, c = WOOD, { y = .028, w = .033, z1 = .252, h1 = .116, pad = DARK, slope = .034, z0 = .0 } = {}) { k.side([[z0, y + .014], [z0 + .02, y + .011], [.05, y - .003], [.075, y - .007], [.11, y - .004], [z1, y - slope + .026], [z1, y - slope + .024 - h1], [.19, y - slope - .052], [.135, y - .055], [.108, y - .053], [.084, y - .063], [.062, y - .066], [.044, y - .055], [.028, y - .036], [z0, y - .02]], w, c); k.of(LEATHER).box(w * 1.02, h1, .011, pad, 0, y - slope + .024 - h1 / 2, z1 + .005).of(); sling(k, 0, y - slope - .0655, .212); },
  // sliding stock on a tube
  slide(k, c = BLACK, { y = .05, z = .02 } = {}) { k.cyl(.0142, .165, DARK, 0, y, z + .09); for (let i = 0; i < 5; i++) k.box(.007, .003, .008, HOLE, 0, y - .0142, z + .05 + i * .024); k.cyl(.018, .012, STEEL, 0, y, z + .012); k.side([[z + .095, y + .02], [z + .215, y + .02], [z + .222, y - .085], [z + .205, y - .092], [z + .135, y - .024], [z + .095, y - .02]], .03, c).side([[z + .15, y - .028], [z + .2, y - .028], [z + .203, y - .072]], .0304, DARK); k.of(LEATHER).side([[z + .216, y + .024], [z + .228, y + .02], [z + .234, y - .088], [z + .222, y - .092]], .034, DARK).of(); },
  // hard plastic, fixed
  poly(k, c = BLACK, { y = .034, z0 = .045, z1 = .245, w = .033 } = {}) { k.side([[z0, y + .024], [z0 + .06, y + .02], [z0 + .075, y + .028], [z1, y + .022], [z1 + .002, y - .092], [z1 - .02, y - .094], [z0 + .085, y - .034], [z0 + .03, y - .024], [z0, y - .024]], w, c); k.side([[z0 + .1, y + .006], [z1 - .03, y + .004], [z1 - .03, y - .05], [z0 + .12, y - .018]], w + .0012, DARK); k.of(LEATHER).box(w * 1.02, .118, .011, DARK, 0, y - .035, z1 + .006); for (let i = 0; i < 9; i++) k.add(new THREE.BoxGeometry(w * 1.03, .0028, .003), HOLE, 0, y + .013 - i * .012, z1 + .0108); k.of(); sling(k, 0, y - .07, z1 - .05); k.side([[z0 + .085, y + .0235], [z1 - .02, y + .018], [z1 - .02, y + .013], [z0 + .085, y + .016]], w + .0016, c).side([[z1 - .016, y + .016], [z1 - .006, y + .016], [z1 - .004, y - .082], [z1 - .016, y - .084]], w + .0016, c); rivets(k, [[z1 - .01, y + .004], [z1 - .01, y - .072], [z0 + .018, y]], w / 2 + .0006, WORN, .0028); },
  // two steel rods and a plate
  wire(k, { y = .05, x = .0135, z1 = .235, h = .09 } = {}) { for (const s of [-1, 1]) k.cyl(.0033, z1 - .01, WORN, s * x, y, z1 / 2 + .005).ycyl(.0033, h, WORN, s * x, y - h / 2 + .004, z1); k.box(x * 2 + .008, .012, .006, WORN, 0, y, z1 + .002).box(x * 2 + .008, .014, .006, WORN, 0, y - h, z1 + .002).box(x * 2 + .012, .02, .014, STEEL, 0, y, .012); },
  // folded sheet steel, hinged at the back of the receiver
  fold(k, { y = .046, z1 = .235, c = STEEL } = {}) { k.box(.026, .03, .016, STEEL, 0, y - .004, .036).xcyl(.006, .03, WORN, 0, y - .012, .046); k.side([[.05, y + .008], [z1, y + .01], [z1, y - .004], [.05, y - .008]], .014, c).side([[.05, y - .012], [.08, y - .014], [z1 - .012, y - .08], [z1 - .012, y - .092], [.05, y - .024]], .012, c); k.of(LEATHER).box(.03, .112, .01, DARK, 0, y - .042, z1 + .004).of(); },
};
export function sling(k, x, y, z) { const g = new THREE.TorusGeometry(.0085, .0015, 6, 12); g.rotateY(T / 2); k.add(g, WORN, x, y - .006, z); }

// ---- sights. y is the line the eye looks along, base the metal they stand on ----
export function peep(k, zf, zr, y, bf = y - .036, br = y - .02) { // a ring at the back, a post between two ears in front
  const g = new THREE.TorusGeometry(.0062, .0014, 8, 20); k.add(g, DARK, 0, y, zr).box(.005, Math.max(.004, y - .007 - br), .007, STEEL, 0, (y - .007 + br) / 2, zr).box(.02, .006, .014, STEEL, 0, br + .002, zr); for (const s of [-1, 1]) k.box(.0028, y + .0015 - br, .012, STEEL, s * .0098, (y + .0015 + br) / 2, zr); const h = (y + br) / 2 - .002; k.xcyl(.0042, .006, WORN, .0142, h, zr, .0042, 14); for (let i = 0; i < 10; i++) { const q = i * .628; k.add(new THREE.BoxGeometry(.0056, .0009, .0009), DARK, .0142, h + Math.cos(q) * .0043, zr + Math.sin(q) * .0043, q); } front(k, zf, y, bf); // a drum to move it sideways
}
export function notch(k, zf, zr, y, bf = y - .036, br = y - .014) { // an open notch on a ramp
  k.side([[zr + .026, br], [zr + .02, br + .006], [zr - .004, y - .005], [zr - .008, y - .005], [zr - .04, br + .001], [zr - .04, br - .003], [zr + .026, br - .003]], .02, STEEL); for (const s of [-1, 1]) k.box(.0076, .0076, .003, DARK, s * .0062, y - .0036, zr); k.box(.02, .004, .003, DARK, 0, y - .009, zr); front(k, zf, y, bf);
}
export function front(k, zf, y, b = y - .036) { k.box(.0024, .016, .0024, WORN, 0, y - .008, zf).side([[zf + .014, b], [zf + .007, y - .012], [zf - .007, y - .012], [zf - .012, b]], .011, STEEL); for (const s of [-1, 1]) k.box(.0022, .02, .011, STEEL, s * .0082, y - .004, zf).box(.006, .003, .011, STEEL, s * .0062, y - .0135, zf); }
export function bead(k, z, y, c = BRASS) { k.ball(.0026, c, 0, y - .0026, z, 1, 8).ycyl(.0012, .008, WORN, 0, y - .007, z, .0012, 6); }
export function pistolSights(k, zf, zr, y) { k.side([[zf + .008, y - .013], [zf + .008, y - .0075], [zf + .004, y], [zf - .003, y - .001], [zf - .008, y - .0075], [zf - .008, y - .013]], .0034, DARK); for (const s of [-1, 1]) k.box(.0066, .0066, .007, DARK, s * .0066, y - .0033, zr); k.box(.02, .003, .009, DARK, 0, y - .0078, zr); k.of(PLAIN).ball(.0011, '#e8e6d8', 0, y - .0028, zf + .0058, 1, 6); for (const s of [-1, 1]) k.ball(.001, '#e8e6d8', s * .0062, y - .0032, zr + .0036, 1, 6); k.of(); }

// ---- small things that make a slab of steel into a machine ----
export function port(k, z, y, len = .058, h = .017, x = .0182, c = WORN) { k.of(PLAIN).box(.0012, h, len, HOLE, x, y, z).of().box(.0016, h * .62, len * .8, c, x - .0002, y + .001, z + .003).side([[z - len / 2, y - h / 2 - .001], [z + len / 2, y - h / 2 - .001], [z + len / 2, y - h / 2 - .008], [z - len / 2, y - h / 2 - .008]], .0024, STEEL, x + .0004); }
export function lever(k, z, y, x = -.0186, c = WORN, r = .5) { k.xcyl(.005, .003, c, x, y, z, .005, 10).box(.0026, .0055, .02, c, x - Math.sign(-x) * -.0006, y - .001, z + .009, r); }
export function rivets(k, list, x, c = WORN, r = .0024) { list.forEach(([z, y], i) => { k.xcyl(r, x * 2 + .0014, c, 0, y, z, r, 10).of(PLAIN); k.add(new THREE.BoxGeometry(x * 2 + .0018, r * .36, r * 1.5), HOLE, 0, y, z, i * 1.3 + .4).of(); }); } // screws, their slots all turned differently
export const slots = (k, n, z, dz, y, x, h = .009, l = .026, c = HOLE) => { k.of(PLAIN); for (let i = 0; i < n; i++) for (const s of [-1, 1]) k.box(.0045, h, l, c, s * (x - .00165), y, z - i * dz); k.of(); };
export function muzzle(k, kind, z, y, r = .012) { // the end of the barrel, z is where it sticks out to
  if (kind !== 'cone') k.cyl(r * .74, .034, DARK, 0, y, z + ({ hider: .046, brake: .066, slant: .054 }[kind] || .026), r * .74); // the collar it is screwed on by
  if (kind === 'hider') { k.cyl(r, .03, DARK, 0, y, z + .022, r); for (let i = 0; i < 5; i++) { const a = i * T * .4 + .3; k.box(.0042, .0042, .024, DARK, Math.cos(a) * r * .74, y + Math.sin(a) * r * .74, z + .008, 0, 0, a); } } else if (kind === 'slant') { k.cyl(r, .042, DARK, 0, y, z + .023, r); k.side([[z + .004, y - r * .8], [z - .004, y - r * .8], [z + .004, y + r * .4]], r * 1.2, DARK); }
  else if (kind === 'brake') { k.cyl(r, .056, DARK, 0, y, z + .028, r); k.of(PLAIN); for (let i = 0; i < 3; i++) k.box(r * 2.04, r * .8, .0065, HOLE, 0, y, z + .014 + i * .014); k.of(); } else if (kind === 'cone') along(k, [[-z - .06, r * .75, r * .75, 0, y, DARK], [-z - .052, r * .8, r * .8, 0, y, DARK], [-z - .002, r * 1.35, r * 1.35, 0, y, DARK], [-z, r * 1.3, r * 1.3, 0, y, DARK]], 16); else k.cyl(r, .014, STEEL, 0, y, z + .007, r);
  k.of(PLAIN).cyl(r * .52, .0016, HOLE, 0, y, z - .0002, r * .52, 12).of();
}
// Magazines. The top of each is where it meets the gun; bend is how much it curves forward over its length
export function magazine(k, c, { len = .15, d = .056, w = .023, bend = .03, tilt = 0, ribs = 3, floor = DARK, n = 8, top = .042 } = {}) {
  const P = [], Q = []; for (let i = 0; i <= n; i++) { const t = i / n, y = top - (len + top) * t, z = -tilt * (top - y) - bend * t * t, s = -(tilt + 2 * bend * t / (len + top)), l = Math.hypot(1, s), dz = d / 2 / l, dy = -dz * -s; P.push([z - dz, y - dy * -1 * 0 + (s * dz) * -1]); Q.push([z + dz, y + (s * dz)]); }
  k.side([...P, ...Q.reverse()], w, c); const seg = (t, back) => { const y = top - (len + top) * t, z = -tilt * (top - y) - bend * t * t; return [z + back, y]; };
  for (let r = 0; r < ribs; r++) { const u = (r - (ribs - 1) / 2) * d * .27, L = [], R = []; for (let i = 0; i <= 6; i++) { const [z, y] = seg(.24 + i / 6 * .66, u); L.push([z - .0024, y]); R.push([z + .0024, y]); } k.side([...L, ...R.reverse()], w + .0024, c); }
  const [z, y] = seg(1, 0), a = Math.atan(tilt + 2 * bend / (len + top)); k.box(w + .004, .0095, d + .005, floor, 0, y - .001, z, a); k.cyl(.0042, d * .62, BRASS, -.002, top + .003, -.003, .003, 8);
}
export function drumMag(k, r, w, c, y) { const D = (R, L, C) => k.add(new THREE.CylinderGeometry(R, R, L, 32).rotateX(T / 2), C, 0, y, 0); k.of(METAL); D(r, w, c); D(r * .97, w + .004, STEEL); D(r * .72, w + .008, c); D(r * .18, w + .014, WORN); for (let i = 0; i < 8; i++) { const a = i * T / 4; for (const s of [-1, 1]) k.box(r * .42, .004, .003, STEEL, Math.cos(a) * r * .46, y + Math.sin(a) * r * .46, s * (w / 2 + .004), 0, 0, a); } k.of(); }
