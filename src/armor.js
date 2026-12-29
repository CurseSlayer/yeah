// Vests and helmets. What each is made of is given in real thickness, and ballistics.js works out whether a round gets through.
// mm: a plate as strong as so many millimetres of steel. cloth: woven aramid, kilos a square metre. bar: joules it soaks up before one
// block of it is broken. cls is only for blades and axes, which push instead of punching
import * as THREE from 'three';
import { Kit, loft, dense, CLOTH, POLY, METAL, PLAIN, PAINTED, GLOSS } from './mesh.js';

export const VESTS = [
  { name: 'No vest', cls: 0, hits: 0, kg: 0, does: 'Light and quick, with nothing between you and the bullet' },
  { name: 'Soft vest', cls: 1.55, cloth: 5.6, bar: 700, hits: 5, kg: 2.6, does: 'Stops pistol rounds, buckshot and knives. Rifles go straight through' },
  { name: 'Plate carrier', cls: 2.95, mm: 10.5, cloth: 5.2, bar: 2300, hits: 4, kg: 7.5, plate: true, does: 'Plates front and back stop most rifle rounds. The sides are only soft' },
  { name: 'Heavy armour', cls: 3.75, mm: 15, cloth: 6, bar: 2300, hits: 7, kg: 13, plate: true, full: true, does: 'Stops every rifle round but the 12.7, covers sides and groin. You will not run far' },
];
export const HELMS = [
  { name: 'Bare head', cls: 0, hits: 0, kg: 0, does: 'You see and hear best like this' },
  { name: 'Steel helmet', cls: 1, mm: 1.25, bar: 420, hits: 2, kg: 1.3, does: 'A millimetre and a quarter of pressed steel. Turns slow pistol rounds and splinters' },
  { name: 'Ballistic helmet', cls: 1.7, cloth: 8.5, bar: 700, hits: 3, kg: 1.6, does: 'Stops pistols and magnums. Your face is open' },
  { name: 'Visor helmet', cls: 2.2, mm: 1.2, cloth: 9.5, bar: 800, hits: 4, kg: 3.4, face: true, does: 'Like the ballistic one, with thick glass over the face' },
];
export const ARMOR = { vest1: VESTS[1], vest2: VESTS[2], vest3: VESTS[3], helm1: HELMS[1], helm2: HELMS[2], helm3: HELMS[3] };
export const ARMOR_KEYS = Object.keys(ARMOR);

const DARK = '#111214', dim = (c, k) => '#' + new THREE.Color(c).multiplyScalar(k).getHexString();
// A band round the body with nothing in the middle
const ring = (rings, n, seg, sq, out) => { const d = dense(rings, n), t = d[d.length - 1], b = d[0]; return loft([...d, [b[0] + .004, t[1] - .012, t[2] - .012, t[3], t[4], '#0d0e10']], seg, sq, out); };
// Rows of webbing with bar-tacks, bent the same way as the panel under them
const molle = (k, y0, y1, hw, z, bend, c) => { for (let y = y0; y <= y1; y += .036) { k.panel([[y, hw], [y + .022, hw]], z, bend, .0035, c); for (let x = -hw + .02; x < hw; x += .038) k.box(.003, .02, .002, dim(c, .6), x, y + .011, -(z - bend * x * x) - .0008, 0, 2 * bend * x); } };
// A magazine pouch: padded body, the magazine showing at the top, a flap or a pull tab over it
const pouch = (k, x, y, z, w, h, d, c, mag) => { k.of(CLOTH).panel([[-h / 2, w * .46], [-h * .42, w * .5], [h * .4, w * .5], [h / 2, w * .47]], d, .8, d, c, x, y, z); for (const s of [-1, 1]) k.box(.003, h * .92, d * .8, dim(c, .75), x + s * w * .49, y, z - d * .45); if (mag) { k.of(POLY).box(w * .72, .05, d * .62, '#1b1d20', x, y + h * .56, z - d * .45, .06).box(w * .76, .012, d * .7, '#26282b', x, y + h * .56 + .028, z - d * .45, .06); k.of(CLOTH).strap([[x, y + h * .1, z - d - .001], [x, y + h * .5, z - d - .003], [x, y + h * .56 + .036, z - d * .55], [x, y + h * .5, z + .002]], w * .3, .003, dim(c, .7)); } else k.panel([[h * .1, w * .5], [h * .14, w * .53], [h * .54, w * .53]], d + .005, .8, .007, dim(c, .88), x, y, z).box(w * .3, .02, .004, dim(c, .6), x, y + h * .12, z - d - .006); };
export function vestKit(o, lv) {
  const k = new Kit(), v = o.kit, web = dim(o.kit, .78), back = Math.PI; k.of(CLOTH);
  if (lv === 1) { // a concealed vest worn over the clothes: two quilted panels, elastic at the sides, broad shoulder straps
    const c = '#24272b', e = '#15171a'; for (const ry of [0, back]) { k.panel([[-.2, .13], [-.185, .147], [-.02, .155], [.05, .142], [.1, .118], [.135, .108], [.16, .1]], ry ? .132 : .15, 2.6, .022, c, 0, 0, 0, 0, ry); for (const y of [-.15, -.05, .05]) k.panel([[y, .13], [y + .004, .13]], ry ? .1325 : .1505, 2.6, .003, '#1a1c1f', 0, 0, 0, 0, ry); }
    k.add(ring([[-.19, .166, .118, 0, 0, e], [-.18, .172, .124, 0, 0, e], [-.08, .176, .126, 0, 0, e], [-.0, .184, .126, 0, 0, e], [.01, .176, .12, 0, 0, e]], 10, 28, .18), null);
    for (const x of [-1, 1]) { k.strap([[x * .085, .14, -.137], [x * .09, .185, -.105], [x * .092, .212, -.05], [x * .092, .222, .01], [x * .09, .208, .06], [x * .085, .16, .118]], .062, .012, c); for (const y of [-.14, -.05]) k.panel([[y, .05], [y + .042, .05]], .146, 3, .006, e, x * .098, 0, 0, 0, x * -.62); }
    k.of(PLAIN).panel([[.052, .062], [.088, .062]], .1545, 2.6, .003, '#8b8f86'); return k.of();
  }
  const full = lv === 3, W = full ? 1.1 : 1, P = [[-.185, .108 * W], [-.17, .126 * W], [.05, .13 * W], [.09, .12 * W], [.14, .088 * W], [.155, .082 * W]];
  // The sides: a wide elastic band with webbing, then the plate bags front and back
  k.add(ring([[-.172, .164, .118, 0, .002, web], [-.165, .172, .126, 0, .002, web], [-.03, .182, .13, 0, .002, web], [-.022, .176, .124, 0, .002, web]], 12, 28, .18), null); for (const y of [-.145, -.1, -.055]) k.add(loft([[y, .176 + (y + .15) * .06, .129, 0, .002, v], [y + .003, .1795 + (y + .15) * .06, .132, 0, .002, v], [y + .021, .1805 + (y + .15) * .06, .133, 0, .002, v], [y + .024, .177 + (y + .15) * .06, .13, 0, .002, v]], 28, .18), null);
  k.panel(P, .165, 2.4, .036, v).panel(P, .158, 2.4, .036, v, 0, 0, 0, 0, back); for (const x of [-1, 1]) k.box(.004, .2, .004, dim(v, .6), x * .118 * W, -.05, -.134).box(.004, .2, .004, dim(v, .6), x * .118 * W, -.05, .128);
  for (const x of [-1, 1]) { k.strap([[x * .072, .125, -.155], [x * .078, .165, -.128], [x * .083, .205, -.075], [x * .085, .226, -.01], [x * .084, .216, .05], [x * .078, .175, .112], [x * .072, .13, .146]], .046, .014, v).strap([[x * .076, .16, -.143], [x * .083, .212, -.085], [x * .085, .238, -.012], [x * .084, .23, .045], [x * .079, .188, .112]], .024, .003, web); k.of(POLY).box(.034, .022, .008, DARK, x * .076, .148, -.158, -.45).of(CLOTH); }
  molle(k, .015, .05, .09, .1685, 2.4, web); k.panel([[.092, .06], [.128, .055]], .1695, 2.4, .004, dim(v, 1.18)); // loop field for patches
  { const m = new Kit(); molle(m, -.15, .06, .1, .1615, 2.4, web); k.add(m.geo(), null, 0, 0, 0, 0, back); }
  for (const x of [-.082, 0, .082]) pouch(k, x, -.09, -.153 + x * x * 2.4, .074, .13, .034, web, true);
  if (o.team === 0 || full) { k.of(POLY).box(.05, .115, .032, '#15171a', .118, .07, -.142, 0, -.45).box(.034, .028, .004, '#5b6455', .124, .098, -.158, 0, -.45).ycyl(.0042, .15, '#0b0b0c', .137, .2, -.128, .003, 8).ycyl(.008, .02, '#0b0b0c', .137, .135, -.128, .007, 10).ycyl(.007, .012, '#2c3032', .112, .133, -.136, .007, 10); k.of(CLOTH).strap([[.1, .13, -.14], [.07, .11, -.166], [.03, .1, -.17], [.02, .06, -.172]], .005, .005, '#0b0b0c', [0, 1, 0]); }
  k.of(POLY).ycyl(.011, .12, '#1b1d20', -.112, .05, -.146, .011, 10); k.of(CLOTH).ycyl(.0125, .02, '#7a2a1a', -.112, .085, -.146, .0125, 10).ycyl(.0125, .02, web, -.112, .015, -.146, .0125, 10); // a tourniquet, held by two elastics
  { const m = new Kit(); pouch(m, 0, 0, 0, .1, .11, .045, web); k.add(m.geo(), null, -.168, -.095, .02, 0, Math.PI / 2 - .1); } if (o.team === 0) { k.of(PLAIN).panel([[.09, .085], [.128, .085]], .1635, 2.4, .003, '#c8a24a', 0, 0, 0, 0, back); }
  { const m = new Kit(); m.of(CLOTH).strap([[-.03, .165, 0], [-.02, .195, -.006], [.02, .195, -.006], [.03, .165, 0]], .022, .005, web, [0, 0, 1]); k.add(m.geo(), null, 0, -.01, .135); } // the drag handle
  if (full) { // collar, shoulders, side plates and a flap over the groin
    k.of(CLOTH).add(ring([[.19, .108, .1, 0, .006, v], [.2, .116, .11, 0, .006, v], [.24, .108, .108, 0, .01, v], [.262, .104, .106, 0, .012, v], [.268, .096, .098, 0, .012, v]], 10, 26, .06, a => (Math.sin(a) < -.75 ? -.02 : 0)), null);
    for (const x of [-1, 1]) { const m = new Kit().of(CLOTH); m.panel([[-.1, .05], [-.085, .062], [.02, .07], [.055, .058], [.075, .034]], .05, 5, .024, v); m.panel([[-.07, .055], [-.05, .058]], .0525, 5, .0035, web).panel([[-.025, .058], [-.005, .06]], .0525, 5, .0035, web); k.add(m.geo(), null, x * .225, .1, .004, 0, -x * Math.PI / 2, 0); const q = new Kit().of(CLOTH); q.panel([[-.09, .06], [-.08, .068], [.06, .068], [.075, .055]], .03, 1.5, .022, v); molle(q, -.055, .03, .055, .033, 1.5, web); k.add(q.geo(), null, x * .176, -.07, -.004, 0, -x * Math.PI / 2, 0); }
    k.panel([[-.345, .045], [-.33, .07], [-.25, .092], [-.185, .1]], .15, 1.4, .024, v, 0, .01).panel([[-.235, .085], [-.213, .087]], .1525, 1.4, .0035, web, 0, .01).panel([[-.28, .072], [-.258, .076]], .1525, 1.4, .0035, web, 0, .01);
  } return k.of();
}
// The rim of a modern shell is cut high over the ears and brow and comes down at the back
const cutShell = (h, r = 1) => { const g = loft(dense([[.0, .1, .108, 0, .012, h], [.012, .108 * r, .122 * r, 0, .012, h], [.045, .1135 * r, .13 * r, 0, .009, h], [.085, .1085 * r, .125 * r, 0, .008, h], [.122, .088 * r, .1 * r, 0, .008, h], [.146, .056, .064, 0, .008, h], [.156, .022, .026, 0, .008, h]], 18), 36), p = g.attributes.position; for (let i = 0; i < p.count; i++) { const x = p.getX(i), y = p.getY(i), z = p.getZ(i) - .008, a = Math.atan2(Math.abs(x), -z), d = Math.max(0, 1 - y / .06), lift = a < .9 ? .034 + .006 * Math.cos(a * 3.4) : a < 1.9 ? .034 - .012 * Math.cos((a - 1.4) * 5) * 0 + .004 * Math.sin((a - .9) * 3.14) : .036 - .062 * Math.min(1, (a - 1.9) / .5) ** 1.5; p.setY(i, y + lift * d); } g.computeVertexNormals(); return g; };
const chin = (k, c, y = .03) => { k.of(CLOTH); for (const x of [-1, 1]) { k.strap([[x * .1, y, -.035], [x * .093, -.03, -.03], [x * .076, -.085, -.035], [x * .055, -.112, -.05]], .013, .003, c, [0, 0, 1]).strap([[x * .1, y, .06], [x * .092, -.035, .012], [x * .08, -.075, -.03]], .012, .003, c, [0, 0, 1]); } k.strap([[-.056, -.112, -.05], [-.034, -.119, -.076], [0, -.121, -.086], [.034, -.119, -.076], [.056, -.112, -.05]], .02, .005, c, [0, 0, 1]).of(POLY).box(.014, .02, .02, DARK, .078, -.083, -.036, .5).of(); };
export function helmKit(o, lv) {
  const k = new Kit(), h = o.pot || '#4c4f3a';
  if (lv === 1) { // pressed steel: a flared rim, a few dents and an old leather strap
    k.of(PAINTED).add(loft(dense([[.004, .129, .146, 0, .006, h], [.008, .131, .148, 0, .006, h], [.018, .124, .14, 0, .006, h], [.036, .1125, .129, 0, .008, h], [.075, .11, .126, 0, .008, h], [.108, .098, .112, 0, .008, h], [.136, .073, .085, 0, .008, h], [.153, .042, .05, 0, .008, h], [.16, .014, .017, 0, .008, h]], 22), 34, 0, (a, y) => -.0035 * Math.max(0, Math.sin(a * 2 + 1.3)) * Math.exp(-(((y - .09) / .02) ** 2)) + (y < .02 ? .003 * Math.cos(a * 2) : 0)), null); k.of(METAL); for (const x of [-1, 1]) k.ball(.0045, '#4b4d50', x * .1115, .05, .008, [.5, 1, 1], 8);
    chin(k, '#3a2a1a', .012); return k;
  }
  const c = dim(h, .8), r = lv === 3 ? 1.03 : 1; k.of(CLOTH).add(cutShell(h, r), null); k.of(POLY); // cloth cover, rails, the mount for night vision, a headset
  for (const x of [-1, 1]) { k.side([[-.075, .058], [-.03, .044], [.035, .044], [.075, .035], [.075, .05], [.035, .062], [-.03, .062], [-.07, .072]], .009, '#1d2023', x * .1125 * r, 0, .008); for (const z of [-.05, -.02, .015, .05]) k.xcyl(.0032, .011, '#4b4d50', x * .1135 * r, .054, z, .0032, 8); }
  k.box(.036, .044, .012, '#1b1d20', 0, .078, -.124 * r, .1).box(.022, .028, .008, '#33363a', 0, .078, -.131 * r, .1); k.of(CLOTH).panel([[-.028, .032], [.028, .03]], .1135 * r, 3, .004, c, 0, .083, .012, 0, Math.PI).panel([[-.018, .024], [.018, .024]], .114, 3, .004, c, 0, .1, .01, 0, 1.45).panel([[-.018, .024], [.018, .024]], .114, 3, .004, c, 0, .1, .01, 0, -1.45);
  if (lv === 2) { // goggles pushed up on the shell, and earpieces with a boom
    k.of(POLY).panel([[-.028, .066], [-.02, .078], [.02, .078], [.027, .07]], .146, 5.2, .02, '#15171a', 0, .101, 0, -.28).of(GLOSS).panel([[-.019, .062], [-.013, .07], [.014, .07], [.019, .064]], .148, 5.2, .004, '#2a3a40', 0, .101, 0, -.28); k.of(CLOTH).strap([[-.074, .128, -.095], [-.1, .1, -.04], [-.112, .083, .03], [-.092, .072, .092], [0, .066, .14], [.092, .072, .092], [.112, .083, .03], [.1, .1, -.04], [.074, .128, -.095]], .024, .003, '#1b1d20', [0, 1, 0]);
    k.of(POLY); for (const x of [-1, 1]) { k.add(loft(dense([[-.014, .024, .032, 0, 0, '#2e332b'], [.004, .0275, .036, 0, 0, '#2e332b'], [.013, .022, .03, 0, 0, '#2e332b'], [.016, .012, .018, 0, 0, '#2e332b']], 9), 18, .25), null, x * .1, -.006, .01, 0, 0, -x * Math.PI / 2); k.box(.006, .05, .012, '#1b1d20', x * .113, .03, .01); } k.strap([[.106, -.02, -.012], [.1, -.05, -.05], [.075, -.062, -.095], [.042, -.062, -.112]], .004, .004, '#0b0b0c', [0, 1, 0]).ball(.008, '#0b0b0c', .038, -.062, -.112, [1.3, .9, .9], 8);
  } else { // the frame of the visor and its hinges
    const arc = (y, q) => k.add(new THREE.TorusGeometry(.148, q, 7, 24, 1.62).rotateZ(-Math.PI / 2 - .81).rotateX(Math.PI / 2), '#1d2226', 0, y, .008, 0, 0, 0, [1, 1.6, 1]); arc(.056, .0072); arc(-.09, .005); for (const x of [-1, 1]) k.box(.01, .15, .013, '#1d2226', x * .105, -.017, -.096, 0, x * -.78).xcyl(.017, .016, '#30363a', x * .121, .05, -.03, .017, 16).xcyl(.007, .02, '#6a6d70', x * .122, .05, -.03, .007, 10).box(.009, .018, .07, '#1d2226', x * .117, .054, -.066, 0, x * -.25);
    k.of(CLOTH).add(loft(dense([[-.09, .1, .098, 0, .03, h], [-.085, .106, .104, 0, .03, h], [-.02, .1125, .122, 0, .012, h], [.03, .111, .124, 0, .008, h]], 10), 30, 0, a => (Math.sin(a) < -.15 ? -.05 : 0)), null);
  }
  chin(k, '#1f2220'); return k.of();
}
let _glass; export function visor() { const g = new THREE.CylinderGeometry(.145, .14, .145, 18, 1, true, Math.PI - .72, 1.44); g.translate(0, -.02, .008); return new THREE.Mesh(g, _glass ||= new THREE.MeshStandardMaterial({ color: '#8fa6a2', roughness: .08, metalness: .2, transparent: true, opacity: .3, side: THREE.DoubleSide, depthWrite: false })); }
