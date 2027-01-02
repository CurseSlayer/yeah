// The gun rack. Every maker and model here is invented; the numbers are what a real gun of that kind would do.
// Gun frame: origin sits in the web of the firing hand, barrel along -Z, +Y up.
//   mag    detachable magazine          pump   worked by hand after each shot, loads loose rounds
//   melee  no trigger, swung instead     tool   the sandbox tractor beam
//   brk    opens up to load loose rounds: 'drop' barrels tip down, 'side' cylinder swings out
import * as THREE from 'three';
import { V } from './physics.js';
import { MODELS } from './gunmodels.js';
import { peep, trigger, grip } from './gunkit.js';
import { ROUNDS, LOADS, joules, bites, flesh, harm } from './ballistics.js';

const STEEL = '#26282b', DARK = '#17181a', WORN = '#4b4d50', WOOD = '#64452a', BRASS = '#b58a3c', POLY = '#1f2223', TAN = '#7d6a4a', RED = '#ff2a18';
export const tube = (k, r, len, c, x, y, z) => k.add(new THREE.CylinderGeometry(r, r, len, 16, 1, true).rotateX(Math.PI / 2), c, x, y, z);
export const ring = (k, r, w, c, x, y, z) => k.add(new THREE.TorusGeometry(r, w, 6, 18), c, x, y, z);
export const irons = (k, zf, zr, y) => peep(k, zf, zr, y, y - .026, y - .024);

const blunt = slot => ({ melee: true, slot, auto: true, rpm: 60, speed: 0, cap: 0, sight: .1, recoil: 0, climb: 0, spread: 0, support: V(0, -.05, 0), muzzle: V(0, .4, 0), magAt: V(), bolt: V(0, -.05, .01), boltTravel: 0, eject: V(), sound: 'whoosh', boltMesh(k) { k.box(.004, .004, .004, DARK, 0, 0, 0); } });

export const GUNS = {
  rifle: {
    name: 'Zarya R5 rifle', short: 'Zarya R5', blurb: '5.6 mm, automatic, the standard issue', slot: 1, two: true, auto: true, rpm: 600, dmg: 46, speed: 780, cap: 30, mags: 4, weight: 3.6, sight: .098,
    recoil: 1.15, climb: 7.5, spread: .0028, support: V(0, .038, -.25), muzzle: V(0, .056, -.58), magAt: V(0, -.025, -.115), bolt: V(.022, .062, -.05), boltTravel: .075, eject: V(.03, .06, -.06), sound: 'rifle',
    box: [[0, .045, -.12, .022, .045, .16], [0, .045, -.42, .014, .02, .16], [0, .02, .13, .016, .05, .1]],
  },
  carbine: {
    name: 'Halden C9 carbine', short: 'Halden C9', blurb: '5.6 mm, light, quick, takes any sight', slot: 1, two: true, auto: true, rpm: 720, dmg: 36, speed: 840, cap: 30, mags: 4, weight: 2.9, sight: .112,
    recoil: .85, climb: 5.2, spread: .003, support: V(0, .036, -.24), muzzle: V(0, .052, -.5), magAt: V(0, -.02, -.105), bolt: V(0, .074, .03), boltTravel: .07, eject: V(.03, .055, -.06), sound: 'carbine',
    box: [[0, .045, -.1, .022, .045, .15], [0, .045, -.36, .016, .024, .14], [0, .02, .13, .016, .045, .1]],
  },
  marksman: {
    name: 'Morava M8 marksman rifle', short: 'Morava M8', blurb: '7.6 mm, single shots, usually with a scope', slot: 1, two: true, auto: false, rpm: 260, dmg: 72, speed: 830, cap: 10, mags: 4, weight: 4.4, sight: .118,
    recoil: 2, climb: 10.5, spread: .0011, support: V(0, .036, -.27), muzzle: V(0, .054, -.68), magAt: V(0, -.02, -.11), bolt: V(.022, .062, -.04), boltTravel: .08, eject: V(.03, .06, -.06), sound: 'heavy',
    box: [[0, .05, -.1, .022, .05, .16], [0, .05, -.47, .014, .022, .22], [0, .02, .13, .016, .05, .11]],
  },
  hunter: {
    name: 'Tundra 31 bolt rifle', short: 'Tundra 31', blurb: '7.6 mm, five rounds, worked by hand', slot: 1, two: true, auto: false, pump: true, round: 'cartridge', rpm: 60, dmg: 98, speed: 860, cap: 5, loose: 25, weight: 3.9, sight: .083,
    recoil: 2.7, climb: 13, spread: .0008, support: V(0, .024, -.29), muzzle: V(0, .052, -.76), magAt: V(0, 0, -.07), bolt: V(.012, .056, .0), boltTravel: .085, eject: V(.03, .06, -.05), sound: 'heavy', rackT: [.24, .26],
    box: [[0, .04, -.14, .022, .04, .2], [0, .045, -.54, .014, .02, .22], [0, .01, .13, .016, .05, .11]],
  },
  smg: {
    name: 'Osa 9 submachine gun', short: 'Osa 9', blurb: '9 mm, automatic, easy to hold', slot: 1, two: true, auto: true, rpm: 700, dmg: 27, speed: 380, cap: 30, mags: 4, weight: 2.6, sight: .092,
    recoil: .55, climb: 3.6, spread: .005, support: V(0, .03, -.2), muzzle: V(0, .05, -.4), magAt: V(0, -.02, -.12), bolt: V(-.022, .06, -.1), boltTravel: .06, eject: V(.03, .055, -.07), sound: 'smg',
    box: [[0, .045, -.1, .022, .04, .13], [0, .045, -.3, .014, .02, .1]],
  },
  quiet: {
    name: 'Shepot 9S suppressed gun', short: 'Shepot 9S', blurb: 'Slow 9 mm, hard to hear across the yard', slot: 1, two: true, auto: true, quiet: .28, rpm: 620, dmg: 31, speed: 290, cap: 20, mags: 5, weight: 2.9, sight: .09,
    recoil: .5, climb: 3.1, spread: .0034, support: V(0, .03, -.23), muzzle: V(0, .05, -.52), magAt: V(0, -.02, -.105), bolt: V(.022, .062, -.05), boltTravel: .055, eject: V(.03, .055, -.06), sound: 'supp',
    box: [[0, .045, -.1, .022, .04, .13], [0, .05, -.38, .02, .022, .14], [0, .03, .13, .014, .035, .1]],
  },
  lmg: {
    name: 'Medved 60 machine gun', short: 'Medved 60', blurb: '60-round drum, heavy, slow to bring round', slot: 1, two: true, auto: true, rpm: 540, dmg: 48, speed: 800, cap: 60, mags: 2, weight: 6.8, sight: .102, slow: .84,
    recoil: 1.05, climb: 6, spread: .0042, support: V(0, .03, -.27), muzzle: V(0, .056, -.72), magAt: V(0, -.02, -.12), bolt: V(.024, .06, -.05), boltTravel: .085, eject: V(-.03, .05, -.06), sound: 'lmg',
    box: [[0, .045, -.12, .026, .05, .18], [0, .045, -.5, .018, .024, .22], [0, .02, .14, .017, .05, .11]],
  },
  shotgun: {
    name: 'Klin 12 pump shotgun', short: 'Klin 12', blurb: '12 bore, six shells, pump action', slot: 1, two: true, auto: false, pump: true, slide: true, round: 'shell', rpm: 80, dmg: 17, pellets: 9, speed: 400, cap: 6, loose: 18, weight: 3.4, sight: .082,
    recoil: 3.4, climb: 15, spread: .032, support: V(0, .022, -.27), muzzle: V(0, .056, -.62), magAt: V(0, .0, -.1), bolt: V(0, .026, -.27), boltTravel: .1, eject: V(.03, .05, -.07), sound: 'shotgun', rackT: [.07, .16],
    box: [[0, .045, -.1, .022, .04, .14], [0, .045, -.42, .014, .025, .2], [0, .01, .13, .016, .05, .11]],
  },
  pistol: {
    name: 'Kalina P9 pistol', short: 'Kalina P9', blurb: '9 mm, twelve rounds', slot: 2, two: false, auto: false, rpm: 340, dmg: 30, speed: 330, cap: 12, mags: 3, weight: 1.0, sight: .056,
    recoil: .75, climb: 9, spread: .005, support: V(-.012, -.012, .0), muzzle: V(0, .034, -.15), magAt: V(0, -.05, .012), bolt: V(0, .036, -.045), boltTravel: .045, eject: V(.02, .04, -.03), sound: 'pistol',
    box: [[0, .02, -.05, .014, .03, .09], [0, -.03, .01, .013, .04, .02]],
  },
  machine: {
    name: 'Strizh machine pistol', short: 'Strizh', blurb: '9 mm, automatic, hard to control one-handed', slot: 2, two: false, auto: true, rpm: 900, dmg: 24, speed: 340, cap: 20, mags: 3, weight: 1.4, sight: .062,
    recoil: .6, climb: 7.5, spread: .009, support: V(-.012, -.012, .0), muzzle: V(0, .036, -.19), magAt: V(0, -.05, .012), bolt: V(0, .04, -.055), boltTravel: .045, eject: V(.02, .044, -.03), sound: 'smg',
    box: [[0, .02, -.06, .015, .03, .11], [0, -.03, .01, .013, .05, .02]],
  },
  revolver: {
    name: 'Bulat 44 revolver', short: 'Bulat 44', blurb: 'Six heavy rounds, loaded one at a time', slot: 2, two: false, auto: false, brk: 'side', round: 'cartridge', rpm: 150, dmg: 64, speed: 430, cap: 6, loose: 18, weight: 1.35, sight: .067,
    recoil: 1.9, climb: 19, spread: .0036, support: V(-.012, -.012, .0), muzzle: V(0, .042, -.205), magAt: V(0, .02, -.05), bolt: V(0, .03, -.05), boltTravel: 0, eject: V(-.04, .03, -.04), sound: 'magnum',
    box: [[0, .03, -.08, .015, .026, .11], [0, -.03, .015, .013, .045, .02]],
  },
  sawnoff: {
    chambers: [[-.0128, .022, .0478], [.0128, .022, .0478]],
    name: 'Dvoika 12 sawn-off', short: 'Dvoika 12', blurb: 'Two barrels, breaks open to load', slot: 2, two: false, auto: false, brk: 'drop', round: 'shell', rpm: 220, dmg: 16, pellets: 10, speed: 380, cap: 2, loose: 14, weight: 1.9, sight: .068,
    recoil: 3.6, climb: 26, spread: .06, support: V(-.012, -.012, .0), muzzle: V(0, .04, -.27), magAt: V(0, .04, -.05), bolt: V(0, .02, -.1), boltTravel: 0, eject: V(0, .06, -.03), sound: 'shotgun',
    box: [[0, .035, -.13, .024, .022, .14], [0, -.02, .02, .014, .045, .03]],
  },
  battle: {
    name: 'Grom 7 battle rifle', short: 'Grom 7', blurb: '7.6 mm, automatic, kicks hard', slot: 1, two: true, auto: true, rpm: 620, dmg: 62, speed: 820, cap: 20, mags: 4, weight: 4.3, sight: .1,
    recoil: 1.9, climb: 11, spread: .002, support: V(0, .036, -.27), muzzle: V(0, .056, -.66), magAt: V(0, -.022, -.115), bolt: V(-.024, .066, -.12), boltTravel: .08, eject: V(.03, .06, -.06), sound: 'battle',
    box: [[0, .045, -.12, .022, .05, .17], [0, .05, -.46, .014, .022, .2], [0, .015, .13, .016, .05, .11]],
  },
  bullpup: {
    name: 'Kestrel B5 bullpup', short: 'Kestrel B5', blurb: '5.6 mm, long barrel in a short rifle', slot: 1, two: true, auto: true, rpm: 760, dmg: 39, speed: 880, cap: 30, mags: 4, weight: 3.3, sight: .124,
    recoil: .9, climb: 4.6, spread: .0024, support: V(0, .03, -.19), muzzle: V(0, .058, -.42), magAt: V(0, -.012, .135), bolt: V(-.024, .074, -.12), boltTravel: .07, eject: V(.03, .06, .1), sound: 'bullpup',
    box: [[0, .045, -.1, .024, .045, .13], [0, .04, .13, .022, .05, .12], [0, .055, -.32, .014, .02, .09]],
  },
  pdw: {
    name: 'Vesna P5 defence weapon', short: 'Vesna P5', blurb: 'Tiny fast rounds, forty of them, almost no kick', slot: 1, two: true, auto: true, rpm: 880, dmg: 23, speed: 680, cap: 40, mags: 3, weight: 2.1, sight: .104,
    recoil: .4, climb: 2.9, spread: .0042, support: V(0, .02, -.16), muzzle: V(0, .05, -.32), magAt: V(0, -.05, .012), bolt: V(0, .076, -.02), boltTravel: .05, eject: V(.03, .055, -.04), sound: 'light',
    box: [[0, .045, -.09, .02, .04, .14], [0, -.03, .01, .014, .05, .02], [0, .04, .13, .012, .03, .1]],
  },
  drum: {
    name: 'Kuzma 43 submachine gun', short: 'Kuzma 43', blurb: 'Old, wooden, and 71 rounds in the drum', slot: 1, two: true, auto: true, rpm: 850, dmg: 25, speed: 440, cap: 71, mags: 2, weight: 4.6, sight: .09,
    recoil: .5, climb: 3.4, spread: .0062, support: V(0, .008, -.17), muzzle: V(0, .05, -.52), magAt: V(0, -.005, -.13), bolt: V(.022, .05, -.06), boltTravel: .08, eject: V(0, .08, -.08), sound: 'drum',
    box: [[0, .045, -.12, .022, .035, .16], [0, .05, -.4, .02, .02, .14], [0, .0, .13, .016, .05, .12]],
  },
  autoshot: {
    name: 'Grad 12A automatic shotgun', short: 'Grad 12A', blurb: '12 bore, box magazine, one shot per pull', slot: 1, two: true, auto: false, rpm: 230, dmg: 16, pellets: 9, speed: 400, cap: 8, mags: 3, weight: 3.8, sight: .098,
    recoil: 3, climb: 13, spread: .036, support: V(0, .036, -.26), muzzle: V(0, .056, -.56), magAt: V(0, -.02, -.12), bolt: V(.024, .062, -.05), boltTravel: .09, eject: V(.03, .06, -.06), sound: 'autoshot', shellGun: true,
    box: [[0, .045, -.12, .024, .05, .17], [0, .05, -.42, .016, .024, .15], [0, .02, .13, .016, .05, .11]],
  },
  lever: {
    name: 'Taiga 44 lever rifle', short: 'Taiga 44', blurb: 'Seven heavy pistol rounds, worked with a lever', slot: 1, two: true, auto: false, pump: true, round: 'cartridge', rpm: 90, dmg: 74, speed: 560, cap: 7, loose: 28, weight: 3.1, sight: .084,
    recoil: 2.2, climb: 12, spread: .0018, support: V(0, .024, -.28), muzzle: V(0, .056, -.62), magAt: V(.02, .036, -.09), bolt: V(0, -.03, -.03), boltTravel: .06, eject: V(0, .08, -.06), sound: 'lever', rackT: [.17, .18],
    box: [[0, .04, -.12, .02, .04, .16], [0, .045, -.44, .013, .025, .2], [0, .01, .13, .016, .05, .11]],
  },
  heavyrifle: {
    name: 'Molot 12.7 heavy rifle', short: 'Molot 12.7', blurb: '12.7 mm, five rounds, goes through walls of wood', slot: 1, two: true, auto: false, pump: true, round: 'cartridge', rpm: 40, dmg: 190, speed: 850, cap: 5, loose: 15, weight: 9.5, sight: .128, slow: .72,
    recoil: 4.6, climb: 16, spread: .0007, support: V(0, .032, -.3), muzzle: V(0, .058, -.98), magAt: V(0, 0, -.1), bolt: V(.016, .062, .0), boltTravel: .11, eject: V(.03, .06, -.06), sound: 'big', rackT: [.34, .36],
    box: [[0, .045, -.14, .026, .05, .2], [0, .055, -.66, .018, .024, .32], [0, .02, .14, .02, .055, .12]],
  },
  handcannon: {
    name: 'Berkut 50 pistol', short: 'Berkut 50', blurb: 'Seven enormous rounds and a sore wrist', slot: 2, two: false, auto: false, rpm: 200, dmg: 68, speed: 440, cap: 7, mags: 3, weight: 1.9, sight: .066,
    recoil: 2, climb: 18, spread: .0042, support: V(-.012, -.012, .0), muzzle: V(0, .042, -.2), magAt: V(0, -.05, .012), bolt: V(0, .044, .02), boltTravel: .05, eject: V(.02, .05, -.01), sound: 'handcannon',
    box: [[0, .028, -.07, .017, .034, .12], [0, -.03, .012, .014, .05, .022]],
  },
  veteran: {
    name: 'Stoyan 45 pistol', short: 'Stoyan 45', blurb: '11 mm, eight slow heavy rounds', slot: 2, two: false, auto: false, rpm: 300, dmg: 41, speed: 260, cap: 8, mags: 3, weight: 1.15, sight: .058,
    recoil: 1, climb: 11, spread: .0044, support: V(-.012, -.012, .0), muzzle: V(0, .036, -.165), magAt: V(0, -.05, .012), bolt: V(0, .038, -.05), boltTravel: .046, eject: V(.02, .042, -.03), sound: 'pistol',
    box: [[0, .022, -.055, .014, .03, .1], [0, -.03, .01, .013, .045, .02]],
  },
  pocket: {
    name: 'Mysh 22 pocket pistol', short: 'Mysh 22', blurb: 'Weak and quiet, disappears in a coat', slot: 2, two: false, auto: false, quiet: .45, rpm: 380, dmg: 17, speed: 300, cap: 7, mags: 2, weight: .45, sight: .046,
    recoil: .3, climb: 5, spread: .009, support: V(-.012, -.012, .0), muzzle: V(0, .028, -.09), magAt: V(0, -.04, .01), bolt: V(0, .029, -.018), boltTravel: .03, eject: V(.016, .034, -.02), sound: 'tiny',
    box: [[0, .016, -.03, .011, .022, .055], [0, -.02, .008, .01, .032, .016]],
  },
  // ---- the second crate ----
  shorty: {
    name: 'Halden K7 short carbine', short: 'Halden K7', blurb: '5.6 mm with hardly any barrel: loud, bright, quick through doors', slot: 1, two: true, auto: true, rpm: 800, dmg: 33, speed: 720, cap: 30, mags: 4, weight: 2.5, sight: .12,
    recoil: 1, climb: 7, spread: .0046, support: V(0, .034, -.19), muzzle: V(0, .052, -.36), magAt: V(0, -.02, -.105), bolt: V(0, .074, .03), boltTravel: .065, eject: V(.03, .055, -.06), sound: 'carbine', rate: 1.09,
    box: [[0, .045, -.09, .022, .045, .14], [0, .045, -.28, .016, .024, .08], [0, .03, .13, .014, .035, .09]],
  },
  burst: {
    name: 'Sokol B3 burst rifle', short: 'Sokol B3', blurb: '5.6 mm, three rounds for every pull', slot: 1, two: true, auto: false, burst: 3, rpm: 1050, dmg: 41, speed: 900, cap: 30, mags: 4, weight: 3.5, sight: .122,
    recoil: .95, climb: 4.4, spread: .0019, support: V(0, .034, -.25), muzzle: V(0, .056, -.57), magAt: V(0, -.024, -.115), bolt: V(-.022, .066, -.07), boltTravel: .07, eject: V(.03, .06, -.06), sound: 'bullpup', rate: 1.06,
    box: [[0, .045, -.12, .022, .045, .16], [0, .045, -.4, .014, .022, .16], [0, .02, .13, .016, .05, .1]],
  },
  wasp: {
    name: 'Shershen 9 machine pistol', short: 'Shershen 9', blurb: '9 mm at eighteen rounds a second. Then it is empty', slot: 1, two: true, auto: true, rpm: 1100, dmg: 22, speed: 360, cap: 32, mags: 4, weight: 1.9, sight: .088,
    recoil: .5, climb: 4.6, spread: .0085, support: V(0, .014, -.15), muzzle: V(0, .048, -.27), magAt: V(0, -.05, .012), bolt: V(0, .074, -.06), boltTravel: .05, eject: V(.03, .055, -.05), sound: 'smg', rate: 1.14,
    box: [[0, .045, -.08, .018, .035, .13], [0, -.03, .01, .014, .05, .02], [0, .04, .12, .012, .02, .08]],
  },
  brick: {
    name: 'Kirpich 45 submachine gun', short: 'Kirpich 45', blurb: '11 mm, slow and heavy, hits like one', slot: 1, two: true, auto: true, rpm: 520, dmg: 39, speed: 270, cap: 24, mags: 4, weight: 3.7, sight: .098,
    recoil: .85, climb: 4.4, spread: .0052, support: V(0, .024, -.21), muzzle: V(0, .052, -.39), magAt: V(0, -.02, -.115), bolt: V(.024, .06, -.07), boltTravel: .07, eject: V(.032, .055, -.07), sound: 'pistol', rate: .86,
    box: [[0, .045, -.1, .024, .045, .15], [0, .045, -.3, .018, .022, .1], [0, .02, .13, .014, .045, .1]],
  },
  belt: {
    name: 'Kaban 76 belt machine gun', short: 'Kaban 76', blurb: '7.6 mm, a hundred rounds in a box, and it weighs like it', slot: 1, two: true, auto: true, rpm: 650, dmg: 60, speed: 820, cap: 100, mags: 1, weight: 9.4, sight: .112, slow: .74,
    recoil: 1.35, climb: 6.4, spread: .0036, support: V(0, .03, -.29), muzzle: V(0, .06, -.8), magAt: V(-.03, -.01, -.13), belt: { in: V(-.029, .07, -.125), out: V(-.058, -.03, -.13), r: .006, len: .066, pitch: .0138, tip: '#8a5a34' }, magHold: V(-.045, -.1, 0), bolt: V(.028, .056, -.03), boltTravel: .1, eject: V(.034, .04, -.1), sound: 'battle', rate: .92,
    box: [[0, .045, -.13, .03, .055, .2], [0, .055, -.56, .018, .024, .24], [0, .02, .15, .018, .055, .12]],
  },
  plinker: {
    name: 'Belka 22 small-bore rifle', short: 'Belka 22', blurb: 'For squirrels and tin cans. Nearly silent, nearly harmless', slot: 1, two: true, auto: false, quiet: .4, rpm: 420, dmg: 19, speed: 330, cap: 15, mags: 4, weight: 2.1, sight: .085,
    recoil: .25, climb: 1.8, spread: .0016, support: V(0, .02, -.26), muzzle: V(0, .05, -.6), magAt: V(0, -.01, -.09), bolt: V(.02, .054, -.05), boltTravel: .045, eject: V(.026, .055, -.05), sound: 'tiny',
    box: [[0, .035, -.12, .02, .035, .17], [0, .04, -.42, .012, .018, .18], [0, .005, .13, .015, .045, .11]],
  },
  twins: {
    chambers: [[-.0128, .028, .0538], [.0128, .028, .0538]],
    name: 'Dubrava 12 double shotgun', short: 'Dubrava 12', blurb: 'Two long barrels for ducks, or whatever flies', slot: 1, two: true, auto: false, brk: 'drop', round: 'shell', rpm: 260, dmg: 19, pellets: 10, speed: 420, cap: 2, loose: 20, weight: 3.2, sight: .078,
    recoil: 3.3, climb: 14, spread: .022, support: V(0, .014, -.26), muzzle: V(0, .048, -.72), magAt: V(0, .046, -.06), bolt: V(0, .02, -.118), boltTravel: 0, eject: V(0, .07, -.04), sound: 'shotgun', rate: .95,
    box: [[0, .035, -.1, .022, .035, .12], [0, .045, -.46, .022, .016, .26], [0, .0, .13, .016, .05, .11]],
  },
  thumper: {
    name: 'Tuman 40 grenade launcher', short: 'Tuman 40', blurb: 'One fat round that bursts where it lands. Stand well back', slot: 1, two: true, auto: false, brk: 'drop', launch: true, round: 'shell', rpm: 60, dmg: 60, speed: 62, cap: 1, loose: 8, weight: 3, sight: .088,
    recoil: 3, climb: 13, spread: .004, support: V(0, .012, -.2), muzzle: V(0, .05, -.4), magAt: V(0, .05, -.05), bolt: V(0, .02, -.06), boltTravel: 0, eject: V(0, .08, -.03), sound: 'thump',
    box: [[0, .04, -.08, .026, .035, .1], [0, .05, -.28, .026, .028, .14], [0, .01, .13, .016, .05, .11]],
  },
  snub: {
    name: 'Rys 38 short revolver', short: 'Rys 38', blurb: 'Five rounds and two inches of barrel', slot: 2, two: false, auto: false, brk: 'side', round: 'cartridge', rpm: 200, dmg: 37, speed: 290, cap: 5, loose: 15, weight: .75, sight: .058,
    recoil: 1.2, climb: 14, spread: .0075, support: V(-.012, -.012, .0), muzzle: V(0, .036, -.115), magAt: V(0, .018, -.04), bolt: V(0, .026, -.04), boltTravel: 0, eject: V(-.04, .03, -.03), sound: 'magnum', rate: 1.16,
    box: [[0, .025, -.05, .014, .024, .07], [0, -.025, .012, .012, .036, .018]],
  },
  // ---- the third crate ----
  orlov: {
    name: 'Orlov 44 self-loader', short: 'Orlov 44', blurb: '7.6 mm, eight rounds as fast as you can pull', slot: 1, two: true, auto: false, rpm: 330, dmg: 78, speed: 850, cap: 8, mags: 6, weight: 4.3, sight: .096,
    recoil: 2.2, climb: 11, spread: .0014, support: V(0, .03, -.29), muzzle: V(0, .056, -.66), magAt: V(0, .002, -.09), bolt: V(.022, .06, -.05), boltTravel: .08, eject: V(.02, .08, -.06), sound: 'heavy', rate: 1.08,
    box: [[0, .045, -.1, .022, .04, .16], [0, .05, -.44, .018, .03, .2], [0, .01, .13, .016, .05, .11]],
  },
  kolibri: {
    name: 'Kolibri 6 target rifle', short: 'Kolibri 6', blurb: '6.5 mm on a metal frame. As straight as they come', slot: 1, two: true, auto: false, pump: true, round: 'cartridge', rpm: 60, dmg: 92, speed: 910, cap: 8, loose: 32, weight: 5.6, sight: .125, slow: .9,
    recoil: 1.8, climb: 8, spread: .0004, support: V(0, .03, -.3), muzzle: V(0, .056, -.775), magAt: V(0, 0, -.085), bolt: V(.012, .058, .0), boltTravel: .09, eject: V(.03, .06, -.05), sound: 'heavy', rate: 1.14, rackT: [.22, .24],
    box: [[0, .04, -.14, .022, .04, .2], [0, .05, -.56, .015, .02, .22], [0, .01, .14, .016, .05, .11]],
  },
  saw: {
    name: 'Medved 56 squad gun', short: 'Medved 56', blurb: '5.6 mm, a soft bag of eighty, light enough to run with', slot: 1, two: true, auto: true, rpm: 760, dmg: 38, speed: 860, cap: 80, mags: 2, weight: 6.2, sight: .106, slow: .86,
    recoil: .9, climb: 5, spread: .0036, support: V(0, .03, -.27), muzzle: V(0, .058, -.59), magAt: V(-.008, -.012, -.12), belt: { in: V(-.0245, .063, -.115), out: V(-.036, -.006, -.12), r: .0047, len: .05, pitch: .0112, tip: '#8a5a34' }, magHold: V(-.035, -.06, 0), bolt: V(.024, .056, -.03), boltTravel: .085, eject: V(.034, .04, -.09), sound: 'lmg', rate: 1.12,
    box: [[0, .045, -.12, .026, .05, .17], [0, .05, -.42, .018, .026, .17], [0, .02, .14, .016, .05, .11]],
  },
  shakal: {
    name: 'Shakal 9 night carbine', short: 'Shakal 9', blurb: 'Slow heavy 9 mm rounds with the suppressor built in', slot: 1, two: true, auto: true, quiet: .3, rpm: 640, dmg: 47, speed: 305, cap: 25, mags: 4, weight: 3.4, sight: .12,
    recoil: .8, climb: 4.6, spread: .0026, support: V(0, .034, -.24), muzzle: V(0, .052, -.56), magAt: V(0, -.02, -.105), bolt: V(0, .074, .03), boltTravel: .065, eject: V(.03, .055, -.06), sound: 'supp', rate: .84,
    box: [[0, .045, -.09, .022, .045, .14], [0, .05, -.38, .02, .024, .18], [0, .03, .13, .014, .035, .09]],
  },
  baraban: {
    name: 'Baraban 12 street gun', short: 'Baraban 12', blurb: '12 bore, twelve shells in a clockwork drum', slot: 1, two: true, auto: true, rpm: 260, dmg: 15, pellets: 9, speed: 390, cap: 12, mags: 2, weight: 5.2, sight: .1, slow: .9,
    recoil: 2.7, climb: 12, spread: .042, support: V(0, .03, -.32), muzzle: V(0, .058, -.53), magAt: V(0, .022, -.155), bolt: V(.024, .064, -.03), boltTravel: .07, eject: V(.03, .06, -.06), sound: 'autoshot', rate: .93, shellGun: true,
    box: [[0, .03, -.13, .05, .06, .16], [0, .05, -.4, .018, .026, .14], [0, .02, .13, .014, .045, .11]],
  },
  truba: {
    name: 'Truba 9 submachine gun', short: 'Truba 9', blurb: '9 mm, a pipe with a magazine in its side. Always works', slot: 1, two: true, auto: true, rpm: 540, dmg: 29, speed: 365, cap: 32, mags: 4, weight: 2.8, sight: .09,
    recoil: .5, climb: 3.4, spread: .0056, support: V(0, .034, -.27), muzzle: V(0, .05, -.43), magAt: V(-.04, .05, -.14), magDir: V(-1, 0, 0), magHold: V(-.11, -.02, 0), bolt: V(.02, .056, -.06), boltTravel: .08, eject: V(.03, .055, -.14), sound: 'smg', rate: .88,
    box: [[0, .045, -.1, .02, .035, .17], [0, .05, -.33, .018, .02, .1], [0, .02, .14, .012, .045, .1]],
  },
  duty: {
    name: 'Halden P17 pistol', short: 'Halden P17', blurb: '9 mm, seventeen rounds, plain and dependable', slot: 2, two: false, auto: false, rpm: 400, dmg: 28, speed: 360, cap: 17, mags: 3, weight: .85, sight: .057,
    recoil: .65, climb: 8, spread: .0046, support: V(-.012, -.012, .0), muzzle: V(0, .036, -.14), magAt: V(0, -.05, .012), bolt: V(0, .036, -.045), boltTravel: .045, eject: V(.02, .04, -.03), sound: 'pistol', rate: 1.08,
    box: [[0, .02, -.05, .014, .03, .09], [0, -.03, .01, .015, .05, .022]],
  },
  derringer: {
    name: 'Pchela 45 derringer', short: 'Pchela 45', blurb: 'Two barrels, one in each sleeve if you like', slot: 2, two: false, auto: false, brk: 'drop', round: 'cartridge', rpm: 170, dmg: 46, speed: 230, cap: 2, loose: 12, weight: .4, sight: .05,
    recoil: 1.8, climb: 20, spread: .016, support: V(-.012, -.012, .0), muzzle: V(0, .028, -.115), magAt: V(0, .02, -.03), bolt: V(0, .014, -.036), boltTravel: 0, eject: V(0, .05, -.02), sound: 'magnum', rate: 1.22,
    box: [[0, .024, -.05, .012, .02, .06], [0, -.012, .024, .012, .034, .02]],
  },
  rotary: {
    name: 'Tuman 6 rotary launcher', short: 'Tuman 6', blurb: 'Six fat rounds in a drum, each one loaded by hand', slot: 1, two: true, auto: false, brk: 'side', launch: true, round: 'shell', rpm: 100, dmg: 60, speed: 62, cap: 6, loose: 12, weight: 5.8, sight: .152, slow: .84,
    recoil: 2.6, climb: 11, spread: .008, support: V(0, .0, -.3), muzzle: V(0, .05, -.415), magAt: V(0, .05, -.13), bolt: V(0, .042, -.125), boltTravel: 0, eject: V(0, .08, -.03), sound: 'thump', rate: 1.08,
    box: [[0, .045, -.13, .055, .06, .13], [0, .05, -.34, .028, .03, .1], [0, .01, .13, .016, .05, .11]],
  },
  rocket: {
    name: 'Grom 84 rocket launcher', short: 'Grom 84', blurb: 'For vehicles. Mind who is standing behind you', slot: 1, two: true, auto: false, brk: 'load', launch: true, rocket: true, round: 'rocket', rpm: 30, dmg: 60, speed: 96, cap: 1, loose: 3, weight: 6.5, sight: .13, slow: .8,
    recoil: 1.2, climb: 4, spread: .003, support: V(0, .0, -.2), muzzle: V(0, .06, -.72), magAt: V(0, .06, -.46), bolt: V(0, .06, -.44), boltTravel: 0, eject: V(0, .08, -.03), sound: 'thump', rate: .7,
    box: [[0, .06, -.02, .038, .038, .42], [0, .06, -.55, .045, .045, .12]],
  },
  // ---- the fourth crate ----
  xrifle: {
    name: 'Halden X68 rifle', short: 'Halden X68', blurb: '6.8 mm at twice the pressure. Made to go through modern plates', slot: 1, two: true, auto: true, rpm: 640, speed: 915, cap: 20, mags: 5, weight: 4.1, sight: .112,
    recoil: 1.7, climb: 9, spread: .0015, support: V(0, .035, -.27), muzzle: V(0, .054, -.6), magAt: V(0, -.02, -.112), bolt: V(-.02, .072, -.11), boltTravel: .07, eject: V(.03, .06, -.06), sound: 'battle', rate: 1.14,
    box: [[0, .045, -.11, .022, .045, .16], [0, .05, -.42, .018, .024, .17], [0, .03, .13, .016, .045, .1]],
  },
  cub: {
    name: 'Kestrel K8 marksman bullpup', short: 'Kestrel K8', blurb: '7.6 mm, a full-length barrel in a gun you can turn round with', slot: 1, two: true, auto: false, rpm: 310, speed: 810, cap: 10, mags: 5, weight: 4.4, sight: .126,
    recoil: 1.95, climb: 9, spread: .0012, support: V(0, .03, -.2), muzzle: V(0, .06, -.52), magAt: V(0, -.012, .14), bolt: V(-.026, .076, -.12), boltTravel: .08, eject: V(.03, .06, .11), sound: 'heavy', rate: 1.05,
    box: [[0, .045, -.1, .024, .045, .14], [0, .04, .14, .022, .05, .13], [0, .06, -.38, .014, .02, .14]],
  },
  linden: {
    name: 'Lipa 91 infantry rifle', short: 'Lipa 91', blurb: '7.6 mm, five rounds, a century old and still straight. Takes a bayonet', slot: 1, two: true, auto: false, pump: true, round: 'cartridge', rpm: 60, speed: 865, cap: 5, loose: 30, weight: 4, sight: .084,
    recoil: 2.6, climb: 12, spread: .001, support: V(0, .022, -.31), muzzle: V(0, .052, -.86), magAt: V(0, 0, -.08), bolt: V(.012, .056, .0), boltTravel: .09, eject: V(.03, .06, -.05), sound: 'heavy', rate: .94, rackT: [.27, .3],
    box: [[0, .04, -.14, .022, .04, .2], [0, .045, -.58, .015, .022, .27], [0, .01, .13, .016, .05, .11]],
  },
  molot: {
    name: 'Molot S12 heavy self-loader', short: 'Molot S12', blurb: '12.7 mm, ten rounds, one after another. Lie down first', slot: 1, two: true, auto: false, rpm: 130, speed: 850, cap: 10, mags: 2, weight: 12.6, sight: .14, slow: .64,
    recoil: 4.1, climb: 13, spread: .0009, support: V(0, .03, -.32), muzzle: V(0, .06, -.99), magAt: V(0, -.022, -.13), bolt: V(.027, .066, -.06), boltTravel: .11, eject: V(.034, .06, -.08), sound: 'big', rate: 1.06,
    box: [[0, .045, -.15, .028, .05, .22], [0, .06, -.68, .02, .026, .31], [0, .02, .14, .02, .055, .12]],
  },
  hush: {
    name: 'Tishina 12 quiet rifle', short: 'Tishina 12', blurb: 'A 12.7 mm round slower than sound. Nobody hears where it came from', slot: 1, two: true, auto: false, pump: true, quiet: .34, round: 'cartridge', rpm: 45, speed: 315, cap: 5, loose: 20, weight: 7, sight: .134, slow: .84,
    recoil: 3, climb: 11, spread: .0012, support: V(0, .028, -.2), muzzle: V(0, .062, -.64), magAt: V(0, .012, .12), bolt: V(.018, .066, .1), boltTravel: .1, eject: V(.03, .06, .08), sound: 'supr', rate: .74, rackT: [.32, .34],
    box: [[0, .045, -.1, .026, .045, .15], [0, .04, .14, .024, .05, .13], [0, .062, -.42, .026, .026, .22]],
  },
  pan: {
    name: 'Tarelka 47 pan machine gun', short: 'Tarelka 47', blurb: '7.6 mm out of a dinner plate. Heavy, slow, and it never stops', slot: 1, two: true, auto: true, rpm: 550, speed: 840, cap: 47, mags: 2, weight: 9, sight: .148, slow: .75,
    recoil: 1.35, climb: 6.2, spread: .0034, support: V(0, .026, -.31), muzzle: V(0, .056, -.84), magAt: V(0, .102, -.12), magDir: V(0, 1, 0), magHold: V(-.12, .0, 0), turns: -1, bolt: V(.024, .05, -.02), boltTravel: .1, eject: V(0, .0, -.1), sound: 'lmg', rate: .86,
    box: [[0, .045, -.14, .028, .045, .2], [0, .055, -.6, .02, .024, .25], [0, .02, .14, .018, .055, .12]],
  },
  snail: {
    name: 'Ulitka 9 submachine gun', short: 'Ulitka 9', blurb: '9 mm, sixty-four rounds in a spiral tube under the barrel', slot: 1, two: true, auto: true, rpm: 690, speed: 385, cap: 64, mags: 2, weight: 2.9, sight: .094,
    recoil: .5, climb: 3.2, spread: .0052, support: V(0, .0, -.23), muzzle: V(0, .056, -.43), magAt: V(0, .022, -.2), bolt: V(.022, .062, -.05), boltTravel: .06, eject: V(.03, .06, -.06), sound: 'smg', rate: .95,
    box: [[0, .045, -.1, .02, .04, .15], [0, .02, -.24, .024, .025, .13], [0, .04, .13, .012, .03, .1]],
  },
  duo: {
    name: 'Kabluk 12 twin-tube shotgun', short: 'Kabluk 12', blurb: '12 bore, two tubes, fourteen shells, no longer than your arm', slot: 1, two: true, auto: false, pump: true, slide: true, round: 'shell', rpm: 85, pellets: 9, speed: 395, cap: 14, loose: 28, weight: 3.6, sight: .118,
    recoil: 3.3, climb: 13, spread: .034, support: V(0, .012, -.21), muzzle: V(0, .062, -.42), magAt: V(0, .012, .1), bolt: V(0, .016, -.21), boltTravel: .09, eject: V(0, .0, .1), sound: 'shotgun', rate: 1.05, rackT: [.08, .16],
    box: [[0, .045, -.08, .026, .045, .14], [0, .04, .14, .022, .05, .12], [0, .05, -.32, .022, .026, .1]],
  },
  dart: {
    name: 'Lisa 57 pistol', short: 'Lisa 57', blurb: 'Twenty tiny fast darts. Soft armour hardly notices them pass', slot: 2, two: false, auto: false, rpm: 420, speed: 640, cap: 20, mags: 3, weight: .8, sight: .057,
    recoil: .5, climb: 6, spread: .0042, support: V(-.012, -.012, .0), muzzle: V(0, .036, -.17), magAt: V(0, -.05, .012), bolt: V(0, .036, -.05), boltTravel: .045, eject: V(.02, .04, -.03), sound: 'light', rate: 1.1,
    box: [[0, .02, -.06, .014, .03, .1], [0, -.03, .01, .015, .05, .022]],
  },
  marta: {
    name: 'Marta 96 pistol', short: 'Marta 96', blurb: '7.6 mm, ten rounds in front of the trigger, a handle like a broom', slot: 2, two: false, auto: false, rpm: 300, speed: 435, cap: 10, mags: 4, weight: 1.15, sight: .067,
    recoil: .9, climb: 12, spread: .0036, support: V(-.012, -.012, .0), muzzle: V(0, .042, -.24), magAt: V(0, -.004, -.075), bolt: V(0, .046, .022), boltTravel: .035, eject: V(.0, .06, -.01), sound: 'magnum', rate: 1.24,
    box: [[0, .03, -.08, .013, .028, .14], [0, -.03, .012, .012, .045, .018]],
  },
  mallet: {
    name: 'Kuvalda 50 long revolver', short: 'Kuvalda 50', blurb: 'Five rounds the size of a thumb. Hold it with both hands', slot: 2, two: false, auto: false, brk: 'side', round: 'cartridge', rpm: 110, speed: 530, cap: 5, loose: 15, weight: 2.1, sight: .07,
    recoil: 2.7, climb: 22, spread: .003, support: V(-.012, -.012, .0), muzzle: V(0, .043, -.3), magAt: V(0, .02, -.05), bolt: V(0, .03, -.055), boltTravel: 0, eject: V(-.04, .03, -.04), sound: 'handcannon', rate: .88,
    box: [[0, .03, -.12, .016, .028, .16], [0, -.03, .015, .013, .045, .02]],
  },
  flare: {
    name: 'Raketa 26 flare pistol', short: 'Raketa 26', blurb: 'Hangs a small sun over the field for half a minute', slot: 2, two: false, auto: false, brk: 'drop', launch: true, nade: 'flare', round: 'shell', what: 'light', rpm: 90, dmg: 10, speed: 72, cap: 1, loose: 8, weight: .8, sight: .068,
    recoil: 1.1, climb: 12, spread: .01, support: V(-.012, -.012, .0), muzzle: V(0, .04, -.19), magAt: V(0, .04, -.04), bolt: V(0, .02, -.05), boltTravel: 0, eject: V(0, .06, -.02), sound: 'thump', rate: 1.35,
    box: [[0, .035, -.09, .018, .022, .1], [0, -.02, .02, .014, .045, .02]],
  },
  liana: {
    name: 'Liana 76 belt machine gun', short: 'Liana 76', blurb: 'The belt hangs free and the rate is frightening. Short bursts', slot: 1, two: true, auto: true, rpm: 1050, dmg: 60, speed: 800, cap: 75, mags: 2, weight: 10.8, sight: .104, slow: .72,
    recoil: 1.2, climb: 7.4, spread: .0052, support: V(0, .028, -.34), muzzle: V(0, .056, -.84), magAt: V(-.05, .012, -.12), magHold: V(-.05, -.07, 0), belt: { in: V(-.027, .062, -.12), out: null, loose: true, n: 24, r: .006, len: .066, pitch: .0138, tip: '#8a5a34' }, bolt: V(.028, .05, -.03), boltTravel: .1, eject: V(0, .0, -.12), sound: 'lmg', rate: 1.16,
    box: [[0, .045, -.13, .028, .05, .2], [0, .055, -.56, .022, .024, .26], [0, .02, .15, .018, .055, .12]],
  },
  tur: {
    name: 'Tur 127 heavy machine gun', short: 'Tur 127', blurb: '12.7 mm from a belt. Meant for a tripod, so lie down with it', slot: 1, two: true, auto: true, rpm: 470, dmg: 190, speed: 820, cap: 50, mags: 1, weight: 17.5, sight: .134, slow: .56,
    recoil: 2.7, climb: 9, spread: .003, support: V(0, .03, -.34), muzzle: V(0, .066, -1.12), magAt: V(-.045, -.02, -.15), magHold: V(-.07, -.12, 0), belt: { in: V(-.036, .08, -.15), out: V(-.082, -.046, -.15), r: .0098, len: .125, pitch: .0222, tip: '#7d3b2a', hw: .036 }, bolt: V(.026, .062, -.03), boltTravel: .13, eject: V(.04, .03, -.16), sound: 'heavy', rate: .96, rackT: [.3, .24],
    box: [[0, .05, -.16, .036, .06, .24], [0, .062, -.76, .022, .026, .36], [0, .02, .16, .022, .06, .12]],
  },
  slon: {
    name: 'Slon 20 anti-tank rifle', short: 'Slon 20', blurb: '20 mm. It was made for tanks, and it still bruises the shoulder behind it', slot: 1, two: true, auto: false, rpm: 46, dmg: 400, speed: 760, cap: 5, mags: 3, weight: 19, sight: .14, slow: .5,
    recoil: 6.4, climb: 21, spread: .0009, support: V(0, .03, -.34), muzzle: V(0, .066, -1.3), magAt: V(0, .006, -.13), bolt: V(.024, .06, -.02), boltTravel: .15, eject: V(.04, .03, -.13), sound: 'big', rate: .82, rackT: [.34, .3],
    box: [[0, .05, -.16, .034, .055, .25], [0, .062, -.86, .022, .026, .44], [0, .02, .17, .022, .06, .13]],
  },
  malina: {
    name: 'Malina 45S silenced gun', short: 'Malina 45S', blurb: 'Fat slow rounds that never break the sound barrier', slot: 1, two: true, auto: true, quiet: .24, rpm: 560, dmg: 40, speed: 265, cap: 25, mags: 5, weight: 3.3, sight: .092,
    recoil: .7, climb: 3.4, spread: .0038, support: V(0, .026, -.24), muzzle: V(0, .05, -.56), magAt: V(0, -.055, .012), bolt: V(0, .079, -.09), boltTravel: .06, eject: V(.03, .055, -.05), sound: 'supp', rate: .86,
    box: [[0, .045, -.1, .022, .04, .13], [0, .05, -.4, .023, .024, .16], [0, .03, .13, .014, .035, .1]],
  },
  kvartet: {
    chambers: [[-.0092, .0062, .0035, .0066], [.0092, .0062, .0035, .0066], [-.0092, .0262, .0035, .0066], [.0092, .0262, .0035, .0066]],
    name: 'Kvartet 45 four-barrel pistol', short: 'Kvartet 45', blurb: 'Four barrels, four rounds and nothing that can jam', slot: 2, two: false, auto: false, brk: 'drop', round: 'cartridge', rpm: 210, dmg: 46, speed: 245, cap: 4, loose: 20, weight: .95, sight: .062,
    recoil: 1.5, climb: 15, spread: .011, support: V(-.012, -.012, .0), muzzle: V(0, .034, -.142), magAt: V(0, .024, -.03), bolt: V(0, .016, -.038), boltTravel: 0, eject: V(0, .06, -.02), sound: 'magnum', rate: 1.1,
    box: [[0, .03, -.06, .018, .026, .08], [0, -.02, .02, .014, .045, .02]],
  },
  drema: {
    chambers: [[0, .02, .004, .0072]],
    name: 'Drema 5 dart pistol', short: 'Drema 5', blurb: 'One sleeping dart. Ten seconds later they are on the floor, alive', slot: 2, two: false, auto: false, brk: 'drop', round: 'cartridge', what: 'sleep', sleep: true, quiet: .12, rpm: 90, dmg: 3, speed: 95, cap: 1, loose: 14, weight: .9, sight: .066,
    recoil: .25, climb: 2.5, spread: .003, support: V(-.012, -.012, .0), muzzle: V(0, .038, -.22), magAt: V(0, .03, -.03), bolt: V(0, .018, -.04), boltTravel: 0, eject: V(0, .06, -.02), sound: 'supp', rate: 1.5,
    box: [[0, .032, -.1, .014, .022, .11], [0, -.02, .02, .014, .045, .02]],
  },
  flamer: {
    name: 'Zarya 3 flamethrower', short: 'Zarya 3', blurb: 'Burning petrol, twenty metres of it. Mind the wind, and never point it at your own feet', slot: 1, two: true, auto: true, launch: true, flame: true, what: 'fire', rpm: 1100, dmg: 20, speed: 19, cap: 110, mags: 1, weight: 9.8, sight: .104, slow: .7,
    recoil: .05, climb: .25, spread: .02, support: V(0, .03, -.3), muzzle: V(0, .052, -.66), magAt: V(0, .003, -.13), magHold: V(-.05, -.08, 0), bolt: V(.018, .05, -.02), boltTravel: .03, eject: V(.03, .05, -.05), sound: 'hiss',
    box: [[0, .045, -.1, .026, .045, .16], [0, .05, -.45, .022, .024, .2], [0, .02, .14, .016, .05, .11]],
  },
  taser: {
    name: 'Skat X2 stun gun', short: 'Skat X2', blurb: 'Two darts on wires. Five seconds of cramp, and then handcuffs', slot: 2, two: false, auto: false, launch: true, taser: true, what: 'shock', rpm: 50, dmg: 2, speed: 55, cap: 2, mags: 3, weight: .4, sight: .056,
    recoil: .2, climb: 2, spread: .004, support: V(-.012, -.012, .0), muzzle: V(0, .03, -.13), magAt: V(0, .028, -.095), bolt: V(0, .036, .02), boltTravel: 0, eject: V(.02, .04, -.03), sound: 'dry', rate: .8,
    box: [[0, .02, -.05, .017, .028, .08], [0, -.03, .01, .015, .045, .02]],
  },
  // ---- no trigger: things to hit people with. The handle runs up through the fist, the business end is on top ----
  knife: { ...blunt(3), name: 'Kitchen knife', short: 'Knife', blurb: 'Quiet. Find the gap in the vest', two: false, weight: .3, dmg: 34, blade: true, reach: .3, swing: .42, box: [[0, .02, .0, .008, .13, .016]],
    build(k) { k.side([[-.012, -.088], [.012, -.09], [.02, -.075], [.014, -.04], [.018, .0], [.012, .016], [-.012, .016], [-.01, -.03], [-.014, -.07]], .019, '#2f251c', 0, 0, .012).side([[-.017, .014], [.013, .014], [.014, .2], [.006, .222], [-.008, .2], [-.02, .13]], .0032, '#b9bdc0', 0, 0, .008); for (const y of [-.06, -.02]) k.xcyl(.003, .0205, WORN, 0, y, .012); } },
  pipe: { ...blunt(3), name: 'Steel pipe', short: 'Pipe', blurb: 'Breaks bones, breaks doors', two: false, weight: 1.6, dmg: 30, reach: .55, swing: .62, box: [[0, .16, -.01, .014, .3, .014]],
    build(k) { k.ycyl(.0135, .62, '#6e7174', 0, .17, -.008).ycyl(.02, .05, '#55585b', 0, .46, -.008).ycyl(.0165, .13, '#23211f', 0, -.04, -.008); } },
  axe: { ...blunt(3), name: 'Fire axe', short: 'Fire axe', blurb: 'Slow, and takes limbs off', two: true, weight: 2.6, dmg: 62, blade: true, chop: true, reach: .62, swing: .85, support: V(0, .2, -.01), box: [[0, .14, -.01, .014, .34, .016], [0, .46, -.04, .014, .05, .09]],
    build(k) { k.of(3); k.ycyl(.0145, .76, '#8a6a42', 0, .14, -.008, .013); k.of(6).ycyl(.0162, .17, '#2a211c', 0, -.13, -.008).of(1); k.side([[.05, .505], [-.02, .51], [-.1, .53], [-.112, .47], [-.1, .405], [-.02, .435], [.05, .44], [.115, .468], [.115, .476]], .021, '#8e1f18').side([[-.094, .528], [-.113, .53], [-.124, .468], [-.113, .404], [-.094, .407]], .0085, '#b9bdc0').box(.017, .012, .03, '#6b4a2c', 0, .516, -.008).of(); } },
  // ---- the sandbox tool ----
  beam: { ...blunt(4), melee: false, tool: true, name: 'Tractor beam', short: 'Tractor beam', blurb: 'Hold to carry anything, other button freezes it, wheel moves it', two: true, weight: 2.4, sight: .1, support: V(0, .03, -.2), muzzle: V(0, .052, -.36), box: [[0, .045, -.12, .03, .05, .2]],
    build(k) {
      k.side([[.05, .076], [.05, .022], [.02, .012], [-.15, .012], [-.172, .03], [-.172, .08]], .06, '#c98a1b').box(.05, .02, .2, DARK, 0, .09, -.06); trigger(k, { w: .05 }); grip(k, DARK); k.box(.04, .03, .1, DARK, 0, .016, -.2).cyl(.022, .14, '#3a3d40', 0, .052, -.24).box(.05, .06, .06, '#3a3d40', 0, .046, .08);
      for (let i = 0; i < 3; i++) { const a = i * 2.094 + .5; k.box(.01, .01, .11, '#c98a1b', Math.cos(a) * .034, .052 + Math.sin(a) * .034, -.33, 0, 0, a); } k.ball(.017, '#8dffd0', 0, .052, -.33, 1, 10); for (let i = 0; i < 3; i++) ring(k, .026, .004, '#8a5a2a', 0, .052, -.19 - i * .024);
    } },
};
for (const k in MODELS) if (GUNS[k]) Object.assign(GUNS[k], MODELS[k]);
// What each gun fires, and what follows from that: joules at the muzzle, millimetres of steel it goes through, how hard it kicks. See ballistics.js
export function reckon(d) {
  const r = ROUNDS[d.load]; if (!r || d.launch) return d; const n = d.pellets || 1, shot = r.g * n / 1000; d.J = joules(r, d.speed) * n; d.pen = bites(r, d.speed); d.dmg = harm(flesh(r, d.speed, .22).J) * (d.pellets ? .8 : 1);
  const p = shot * d.speed + shot * r.up * Math.max(1200, d.speed * 1.5); d.kick = p * p / 2 / d.weight; return d; // free recoil: the gun goes back with as much push as the bullet and its gas go forward
}
for (const k in LOADS) { GUNS[k].load = LOADS[k]; reckon(GUNS[k]); }
export const GUN_KEYS = Object.keys(GUNS);
export const LONG = GUN_KEYS.filter(k => GUNS[k].slot === 1), HAND = GUN_KEYS.filter(k => GUNS[k].melee), SHOOT = GUN_KEYS.filter(k => GUNS[k].slot < 3), SIDE = GUN_KEYS.filter(k => GUNS[k].slot === 2);
