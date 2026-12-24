// Vests and helmets. Each has a class (the hardest round it stops) and a number of hits it takes before it is only cloth and dents.
// A round's bite comes from its gun: about .9 for a pistol, 1.5 for a magnum, 2.4 for a rifle, 3.4 for a hunting rifle, over 4 for the 12.7.
import * as THREE from 'three';
import { Kit, loft, dense } from './mesh.js';

export const VESTS = [
  { name: 'No vest', cls: 0, hits: 0, kg: 0, does: 'Light and quick, with nothing between you and the bullet' },
  { name: 'Soft vest', cls: 1.55, hits: 5, kg: 2.6, does: 'Stops pistol rounds, buckshot and knives. Rifles go straight through' },
  { name: 'Plate carrier', cls: 2.95, hits: 4, kg: 7.5, plate: true, does: 'Plates front and back stop rifle rounds. The sides are only soft' },
  { name: 'Heavy armour', cls: 3.75, hits: 7, kg: 13, plate: true, full: true, does: 'Stops nearly everything, covers sides and groin. You will not run far' },
];
export const HELMS = [
  { name: 'Bare head', cls: 0, hits: 0, kg: 0, does: 'You see and hear best like this' },
  { name: 'Steel helmet', cls: 1, hits: 2, kg: 1.3, does: 'Old pressed steel. Stops a pistol round or two' },
  { name: 'Ballistic helmet', cls: 1.7, hits: 3, kg: 1.6, does: 'Stops pistols and magnums. Your face is open' },
  { name: 'Visor helmet', cls: 2.2, hits: 4, kg: 3.4, face: true, does: 'Like the ballistic one, with thick glass over the face' },
];
export const ARMOR = { vest1: VESTS[1], vest2: VESTS[2], vest3: VESTS[3], helm1: HELMS[1], helm2: HELMS[2], helm3: HELMS[3] };
export const ARMOR_KEYS = Object.keys(ARMOR);

const DARK = '#111214';
export function vestKit(o, lv) {
  const k = new Kit(), v = o.kit, web = o.team === 0 ? '#1c3039' : '#3b3d2b';
  if (lv === 1) { // thin and plain, worn over the clothes
    k.add(loft(dense([[-.2, .168, .126, 0, 0, '#23262a'], [-.17, .178, .134, 0, 0, '#23262a'], [.05, .2, .143, 0, 0, '#23262a'], [.12, .188, .142, 0, 0, '#23262a'], [.175, .125, .108, 0, .005, '#23262a']], 14), 24, .2), null);
    for (const x of [-1, 1]) { k.box(.03, .02, .2, '#15171a', x * .1, .185, .0); k.box(.012, .07, .2, '#15171a', x * .182, -.1, 0); } k.box(.16, .035, .01, '#8b8f86', 0, .06, -.139); return k;
  }
  k.add(loft(dense([[-.17, .172, .132, 0, 0, v], [-.15, .182, .142, 0, 0, v], [.06, .19, .148, 0, 0, v], [.12, .165, .14, 0, 0, v], [.17, .12, .115, 0, .005, v]], 16), 22, .35), null);
  k.box(.21, .27, .024, v, 0, -.0, -.148).box(.24, .28, .03, v, 0, -.01, .15);
  for (const x of [-.1, 0, .1]) { k.box(.078, .12, .04, web, x, -.09, -.172); k.box(.08, .03, .045, DARK, x, -.04, -.173); }
  k.box(.2, .1, .014, web, 0, .06, -.164);
  if (o.team === 0) { k.box(.17, .04, .006, '#c8a24a', 0, .05, .168); k.box(.05, .12, .035, '#0b0b0c', .125, .1, -.15).box(.034, .03, .004, '#5b6455', .125, .125, -.169).box(.006, .15, .006, '#0b0b0c', .142, .22, -.145); }
  if (lv === 3) { // collar, shoulders, side plates and a flap over the groin
    k.add(loft([[.17, .118, .115, 0, .002, v], [.235, .108, .112, 0, .006, v], [.25, .112, .116, 0, .008, v]], 18, .1), null);
    for (const x of [-1, 1]) { k.box(.03, .2, .2, web, x * .196, -.05, 0); k.add(loft([[-.09, .07, .08, 0, 0, v], [.0, .082, .092, 0, 0, v], [.05, .05, .07, 0, 0, v]], 12, .4), null, x * .225, .13, 0, 0, 0, x * -.25); }
    k.box(.2, .17, .022, v, 0, -.255, -.135, .1).box(.19, .02, .026, web, 0, -.2, -.142, .1).box(.36, .04, .3, DARK, 0, -.17, 0);
  }
  return k;
}
export function helmKit(o, lv) {
  const k = new Kit(), h = o.pot || '#4c4f3a';
  if (lv === 1) { k.add(loft(dense([[.012, .126, .142, 0, .006, h], [.02, .124, .14, 0, .006, h], [.035, .112, .127, 0, .008, h], [.08, .108, .124, 0, .008, h], [.13, .08, .094, 0, .008, h], [.158, .03, .04, 0, .008, h]], 12), 20), null).box(.004, .09, .01, '#2a2118', .083, -.03, -.02).box(.004, .09, .01, '#2a2118', -.083, -.03, -.02); return k; }
  k.add(loft(dense([[.0, .104, .11, 0, .022, h], [.035, .112, .126, 0, .01, h], [.08, .108, .124, 0, .008, h], [.125, .085, .098, 0, .008, h], [.155, .04, .048, 0, .008, h]], 12), 20), null);
  k.box(.17, .012, .05, h, 0, .05, -.125, .2).box(.03, .07, .05, '#1d2226', .108, -.01, .01).box(.03, .07, .05, '#1d2226', -.108, -.01, .01);
  if (lv === 2) k.box(.15, .034, .02, '#12161a', 0, .085, -.118).box(.13, .026, .012, '#39505c', 0, .086, -.13);
  else { const arc = (y, r) => k.add(new THREE.TorusGeometry(.146, r, 6, 16, 1.5).rotateZ(-Math.PI / 2 - .75).rotateX(Math.PI / 2), '#1d2226', 0, y, .008, 0, 0, 0, [1, 1.6, 1]); arc(.052, .0065); arc(-.088, .0045); for (const x of [-1, 1]) k.box(.009, .14, .012, '#1d2226', x * .098, -.018, -.1, 0, x * -.72).ycyl(.014, .02, '#30363a', x * .112, .05, -.05).box(.008, .016, .07, '#1d2226', x * .108, .052, -.075, 0, x * -.25); }
  return k;
}
let _glass; export function visor() { const g = new THREE.CylinderGeometry(.145, .14, .145, 18, 1, true, Math.PI - .72, 1.44); g.translate(0, -.02, .008); return new THREE.Mesh(g, _glass ||= new THREE.MeshStandardMaterial({ color: '#8fa6a2', roughness: .08, metalness: .2, transparent: true, opacity: .3, side: THREE.DoubleSide, depthWrite: false })); }
