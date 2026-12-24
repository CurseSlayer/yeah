// The gun rack. Every maker and model here is invented; the numbers are what a real gun of that kind would do.
// Gun frame: origin sits in the web of the firing hand, barrel along -Z, +Y up.
//   mag    detachable magazine          pump   worked by hand after each shot, loads loose rounds
//   melee  no trigger, swung instead     tool   the sandbox tractor beam
//   brk    opens up to load loose rounds: 'drop' barrels tip down, 'side' cylinder swings out
import * as THREE from 'three';
import { V } from './physics.js';

const STEEL = '#26282b', DARK = '#17181a', WORN = '#4b4d50', WOOD = '#64452a', BRASS = '#b58a3c', POLY = '#1f2223', TAN = '#7d6a4a', RED = '#ff2a18';
export const tube = (k, r, len, c, x, y, z) => k.add(new THREE.CylinderGeometry(r, r, len, 16, 1, true).rotateX(Math.PI / 2), c, x, y, z);
export const ring = (k, r, w, c, x, y, z) => k.add(new THREE.TorusGeometry(r, w, 6, 18), c, x, y, z);
export const irons = (k, zf, zr, y) => k.box(.014, .03, .012, STEEL, 0, y - .02, zf).box(.003, .016, .003, WORN, 0, y - .004, zf).box(.024, .01, .02, STEEL, 0, y - .012, zr).box(.007, .008, .004, DARK, -.007, y - .004, zr).box(.007, .008, .004, DARK, .007, y - .004, zr);
const stock = (k, c, y = .02) => k.box(.03, .04, .07, c, 0, y + .02, .075, .08).box(.03, .066, .1, c, 0, y + .004, .15, .12).box(.032, .09, .05, c, 0, y - .01, .215, .1).box(.033, .1, .01, DARK, 0, y - .014, .245, .1);

const blunt = slot => ({ melee: true, slot, auto: true, rpm: 60, speed: 0, cap: 0, sight: .1, recoil: 0, climb: 0, spread: 0, support: V(0, -.05, 0), muzzle: V(0, .4, 0), magAt: V(), bolt: V(0, -.05, .01), boltTravel: 0, eject: V(), sound: 'whoosh', boltMesh(k) { k.box(.004, .004, .004, DARK, 0, 0, 0); } });

export const GUNS = {
  rifle: {
    name: 'Zarya R5 rifle', short: 'Zarya R5', blurb: '5.6 mm, automatic, the standard issue', slot: 1, two: true, auto: true, rpm: 600, dmg: 46, speed: 780, cap: 30, mags: 4, weight: 3.6, sight: .098,
    recoil: 1.15, climb: 7.5, spread: .0028, support: V(0, .038, -.25), muzzle: V(0, .056, -.58), magAt: V(0, -.025, -.115), bolt: V(.022, .062, -.05), boltTravel: .075, eject: V(.03, .06, -.06), sound: 'rifle',
    box: [[0, .045, -.12, .022, .045, .16], [0, .045, -.42, .014, .02, .16], [0, .02, .13, .016, .05, .1]],
    build(k) {
      k.box(.036, .05, .25, STEEL, 0, .04, -.075).box(.034, .022, .2, '#2d2f32', 0, .072, -.06).box(.03, .008, .19, '#33363a', 0, .085, -.06);
      k.box(.03, .09, .038, '#51301b', 0, -.045, .018, .32).box(.008, .04, .05, STEEL, 0, -.004, -.035).box(.006, .02, .008, DARK, 0, .004, -.03, .3);
      k.box(.04, .036, .16, WOOD, 0, .038, -.28).box(.034, .024, .15, WOOD, 0, .07, -.28).box(.042, .008, .03, STEEL, 0, .054, -.215);
      k.cyl(.0085, .3, STEEL, 0, .056, -.43).cyl(.0075, .14, STEEL, 0, .074, -.4).box(.02, .035, .025, STEEL, 0, .066, -.41);
      k.box(.014, .045, .018, STEEL, 0, .073, -.515).box(.003, .02, .003, WORN, 0, .099, -.515).box(.003, .016, .012, STEEL, .008, .1, -.515).box(.003, .016, .012, STEEL, -.008, .1, -.515);
      k.cyl(.012, .055, DARK, 0, .056, -.555, .0115).box(.026, .014, .05, STEEL, 0, .085, -.165, .08).box(.009, .01, .004, DARK, -.0065, .096, -.145).box(.009, .01, .004, DARK, .0065, .096, -.145);
      k.box(.03, .04, .06, WOOD, 0, .04, .075, .08).box(.03, .062, .1, WOOD, 0, .025, .15, .12).box(.032, .085, .05, WOOD, 0, .012, .215, .1).box(.033, .095, .008, WORN, 0, .008, .243, .1);
    },
    mag(k) { for (let i = 0; i < 5; i++) k.box(.024, .043, .056 - i * .0015, i === 0 ? STEEL : '#5b2f1b', 0, -.018 - i * .036, -.004 - i * i * .0042, -i * .1); },
    boltMesh(k) { k.box(.05, .009, .011, WORN, .012, 0, 0).box(.012, .014, .06, '#6a6d70', 0, .002, .01); },
  },
  carbine: {
    name: 'Halden C9 carbine', short: 'Halden C9', blurb: '5.6 mm, light, quick, takes any sight', slot: 1, two: true, auto: true, rpm: 720, dmg: 36, speed: 840, cap: 30, mags: 4, weight: 2.9, sight: .112,
    recoil: .85, climb: 5.2, spread: .003, support: V(0, .036, -.24), muzzle: V(0, .052, -.5), magAt: V(0, -.02, -.105), bolt: V(0, .074, .03), boltTravel: .07, eject: V(.03, .055, -.06), sound: 'carbine',
    box: [[0, .045, -.1, .022, .045, .15], [0, .045, -.36, .016, .024, .14], [0, .02, .13, .016, .045, .1]],
    build(k) {
      k.box(.034, .05, .2, POLY, 0, .032, -.06).box(.032, .024, .22, '#2b2e30', 0, .066, -.07).box(.02, .008, .36, DARK, 0, .082, -.15).box(.028, .092, .034, POLY, 0, -.045, .02, .3).box(.008, .035, .05, POLY, 0, -.002, -.035);
      k.box(.04, .044, .2, '#24282a', 0, .05, -.27); for (let i = 0; i < 4; i++) k.box(.0415, .01, .026, DARK, 0, .05, -.2 - i * .045);
      k.cyl(.0085, .14, STEEL, 0, .052, -.42).cyl(.0125, .05, DARK, 0, .052, -.475).box(.012, .03, .012, STEEL, 0, .074, -.375);
      k.cyl(.013, .14, DARK, 0, .05, .11).box(.028, .075, .09, POLY, 0, .032, .19).box(.03, .1, .012, DARK, 0, .024, .238);
    },
    mag(k) { k.box(.022, .08, .055, '#2c3032', 0, -.035, 0, -.06).box(.022, .075, .054, '#2c3032', 0, -.1, -.01, -.2).box(.026, .01, .06, DARK, 0, -.138, -.018, -.2); },
    boltMesh(k) { k.box(.042, .008, .018, WORN, 0, 0, 0); },
  },
  marksman: {
    name: 'Morava M8 marksman rifle', short: 'Morava M8', blurb: '7.6 mm, single shots, usually with a scope', slot: 1, two: true, auto: false, rpm: 260, dmg: 72, speed: 830, cap: 10, mags: 4, weight: 4.4, sight: .118,
    recoil: 2, climb: 10.5, spread: .0011, support: V(0, .036, -.27), muzzle: V(0, .054, -.68), magAt: V(0, -.02, -.11), bolt: V(.022, .062, -.04), boltTravel: .08, eject: V(.03, .06, -.06), sound: 'heavy',
    box: [[0, .05, -.1, .022, .05, .16], [0, .05, -.47, .014, .022, .22], [0, .02, .13, .016, .05, .11]],
    build(k) {
      k.box(.036, .055, .26, STEEL, 0, .042, -.08).box(.032, .016, .24, '#303338', 0, .077, -.08).box(.03, .09, .038, TAN, 0, -.045, .018, .3).box(.008, .038, .05, STEEL, 0, -.004, -.035);
      k.box(.04, .046, .23, TAN, 0, .046, -.32).cyl(.0095, .34, STEEL, 0, .054, -.55).cyl(.014, .06, DARK, 0, .054, -.67).box(.012, .03, .012, STEEL, 0, .074, -.56);
      stock(k, TAN, .022); k.box(.03, .02, .1, TAN, 0, .07, .16);
    },
    mag(k) { k.box(.025, .085, .07, STEEL, 0, -.036, 0, -.06).box(.028, .01, .074, DARK, 0, -.08, -.002, -.06); },
    boltMesh(k) { k.box(.046, .01, .012, WORN, .01, 0, 0).box(.012, .014, .06, '#6a6d70', 0, .002, .01); },
  },
  hunter: {
    name: 'Tundra 31 bolt rifle', short: 'Tundra 31', blurb: '7.6 mm, five rounds, worked by hand', slot: 1, two: true, auto: false, pump: true, round: 'cartridge', rpm: 60, dmg: 98, speed: 860, cap: 5, loose: 25, weight: 3.9, sight: .083,
    recoil: 2.7, climb: 13, spread: .0008, support: V(0, .024, -.29), muzzle: V(0, .052, -.76), magAt: V(0, 0, -.07), bolt: V(.012, .056, .0), boltTravel: .085, eject: V(.03, .06, -.05), sound: 'heavy', rackT: [.24, .26],
    box: [[0, .04, -.14, .022, .04, .2], [0, .045, -.54, .014, .02, .22], [0, .01, .13, .016, .05, .11]],
    build(k) {
      k.box(.034, .03, .2, STEEL, 0, .05, -.06).box(.036, .034, .42, WOOD, 0, .024, -.24).box(.03, .02, .3, WOOD, 0, .058, -.33).cyl(.0095, .64, STEEL, 0, .052, -.44).box(.028, .016, .1, '#33363a', 0, .012, -.07);
      k.box(.03, .075, .05, WOOD, 0, -.02, .035, .7).box(.03, .05, .12, WOOD, 0, -.008, .11, .2).box(.032, .1, .09, WOOD, 0, -.022, .2, .12).box(.033, .12, .012, WORN, 0, -.028, .248, .12).box(.008, .034, .05, STEEL, 0, 0, -.03);
      k.box(.038, .006, .014, STEEL, 0, .052, -.47).box(.012, .022, .014, STEEL, 0, .066, -.74).box(.003, .014, .003, WORN, 0, .079, -.74).box(.02, .012, .02, STEEL, 0, .068, -.12).box(.007, .008, .004, DARK, -.006, .078, -.12).box(.007, .008, .004, DARK, .006, .078, -.12);
    },
    boltMesh(k) { k.cyl(.0085, .1, '#83868a', -.012, 0, -.03).cyl(.0095, .02, WORN, -.012, 0, .03).box(.03, .007, .008, '#83868a', .012, -.006, .012, 0, 0, -.5).ball(.0085, '#83868a', .03, -.016, .012); },
  },
  smg: {
    name: 'Osa 9 submachine gun', short: 'Osa 9', blurb: '9 mm, automatic, easy to hold', slot: 1, two: true, auto: true, rpm: 700, dmg: 27, speed: 380, cap: 30, mags: 4, weight: 2.6, sight: .092,
    recoil: .55, climb: 3.6, spread: .005, support: V(0, .03, -.2), muzzle: V(0, .05, -.4), magAt: V(0, -.02, -.12), bolt: V(-.022, .06, -.1), boltTravel: .06, eject: V(.03, .055, -.07), sound: 'smg',
    box: [[0, .045, -.1, .022, .04, .13], [0, .045, -.3, .014, .02, .1]],
    build(k) {
      k.box(.036, .055, .24, STEEL, 0, .042, -.08).box(.032, .012, .22, '#303338', 0, .076, -.08).box(.03, .09, .036, DARK, 0, -.045, .016, .28).box(.008, .035, .05, STEEL, 0, -.002, -.035);
      k.box(.042, .042, .13, '#1d1f21', 0, .036, -.255).cyl(.0085, .13, STEEL, 0, .05, -.36).cyl(.014, .05, DARK, 0, .05, -.385);
      k.box(.012, .03, .012, STEEL, 0, .078, -.31).box(.003, .015, .003, WORN, 0, .093, -.31).box(.024, .012, .02, STEEL, 0, .084, .0).box(.007, .008, .004, DARK, -.007, .092, .0).box(.007, .008, .004, DARK, .007, .092, .0);
      for (const x of [-.014, .014]) k.box(.005, .008, .2, WORN, x, .05, .13); k.box(.036, .09, .008, WORN, 0, .025, .232);
    },
    mag(k) { k.box(.024, .15, .034, DARK, 0, -.07, 0, -.05).box(.027, .01, .038, STEEL, 0, -.145, .004, -.05); },
    boltMesh(k) { k.box(.04, .009, .011, WORN, -.008, 0, 0); },
  },
  quiet: {
    name: 'Shepot 9S suppressed gun', short: 'Shepot 9S', blurb: 'Slow 9 mm, hard to hear across the yard', slot: 1, two: true, auto: true, quiet: .28, rpm: 620, dmg: 31, speed: 290, cap: 20, mags: 5, weight: 2.9, sight: .09,
    recoil: .5, climb: 3.1, spread: .0034, support: V(0, .03, -.23), muzzle: V(0, .05, -.52), magAt: V(0, -.02, -.105), bolt: V(.022, .062, -.05), boltTravel: .055, eject: V(.03, .055, -.06), sound: 'supp',
    box: [[0, .045, -.1, .022, .04, .13], [0, .05, -.38, .02, .022, .14], [0, .03, .13, .014, .035, .1]],
    build(k) {
      k.box(.034, .05, .22, '#33382f', 0, .04, -.075).box(.03, .012, .2, STEEL, 0, .071, -.075).box(.028, .09, .035, POLY, 0, -.045, .016, .28).box(.008, .035, .05, STEEL, 0, -.002, -.035);
      k.box(.04, .03, .1, POLY, 0, .024, -.235).cyl(.0205, .32, DARK, 0, .05, -.36); for (let i = 0; i < 5; i++) k.cyl(.0212, .004, '#2c2f31', 0, .05, -.25 - i * .055);
      irons(k, -.49, -.0, .094); k.box(.008, .02, .012, STEEL, 0, .072, -.49).cyl(.009, .17, STEEL, 0, .05, .12).box(.02, .08, .012, DARK, 0, .035, .21).box(.02, .012, .06, DARK, 0, .0, .185);
    },
    mag(k) { k.box(.022, .11, .034, '#2c3032', 0, -.05, 0, -.03).box(.026, .01, .038, DARK, 0, -.106, .003, -.03); },
    boltMesh(k) { k.box(.04, .009, .011, WORN, .01, 0, 0); },
  },
  lmg: {
    name: 'Medved 60 machine gun', short: 'Medved 60', blurb: '60-round drum, heavy, slow to bring round', slot: 1, two: true, auto: true, rpm: 540, dmg: 48, speed: 800, cap: 60, mags: 2, weight: 6.8, sight: .102, slow: .84,
    recoil: 1.05, climb: 6, spread: .0042, support: V(0, .03, -.27), muzzle: V(0, .056, -.72), magAt: V(0, -.02, -.12), bolt: V(.024, .06, -.05), boltTravel: .085, eject: V(-.03, .05, -.06), sound: 'lmg',
    box: [[0, .045, -.12, .026, .05, .18], [0, .045, -.5, .018, .024, .22], [0, .02, .14, .017, .05, .11]],
    build(k) {
      k.box(.044, .064, .3, STEEL, 0, .044, -.09).box(.046, .02, .24, '#34373b', 0, .084, -.09).box(.032, .092, .04, DARK, 0, -.046, .02, .3).box(.008, .04, .055, STEEL, 0, -.004, -.035);
      k.box(.044, .036, .18, '#2a2320', 0, .034, -.33).cyl(.0135, .42, STEEL, 0, .056, -.5); for (let i = 0; i < 7; i++) k.cyl(.0175, .007, '#2f3235', 0, .056, -.44 - i * .024); k.cyl(.016, .05, DARK, 0, .056, -.7, .012);
      k.cyl(.005, .2, WORN, -.014, .022, -.52).cyl(.005, .2, WORN, .014, .022, -.52).box(.04, .014, .02, STEEL, 0, .032, -.62); irons(k, -.64, -.05, .106); k.box(.012, .03, .012, STEEL, 0, .076, -.64).box(.014, .012, .1, STEEL, 0, .108, -.2);
      stock(k, '#2a2320', .022);
    },
    mag(k) { k.box(.026, .05, .05, STEEL, 0, -.015, 0).add(new THREE.CylinderGeometry(.062, .062, .058, 20).rotateX(Math.PI / 2), '#2b2e30', 0, -.088, 0).add(new THREE.CylinderGeometry(.05, .05, .064, 20).rotateX(Math.PI / 2), '#3a3e41', 0, -.088, 0).box(.012, .1, .066, STEEL, 0, -.088, 0); },
    boltMesh(k) { k.box(.05, .011, .013, WORN, .012, 0, 0); },
  },
  shotgun: {
    name: 'Klin 12 pump shotgun', short: 'Klin 12', blurb: '12 bore, six shells, pump action', slot: 1, two: true, auto: false, pump: true, slide: true, round: 'shell', rpm: 80, dmg: 17, pellets: 9, speed: 400, cap: 6, loose: 18, weight: 3.4, sight: .082,
    recoil: 3.4, climb: 15, spread: .032, support: V(0, .022, -.27), muzzle: V(0, .056, -.62), magAt: V(0, .0, -.1), bolt: V(0, .026, -.27), boltTravel: .1, eject: V(.03, .05, -.07), sound: 'shotgun', rackT: [.07, .16],
    box: [[0, .045, -.1, .022, .04, .14], [0, .045, -.42, .014, .025, .2], [0, .01, .13, .016, .05, .11]],
    build(k) {
      k.box(.038, .062, .21, '#34373b', 0, .04, -.075).cyl(.0125, .48, STEEL, 0, .058, -.38).cyl(.0125, .36, STEEL, 0, .028, -.34).box(.034, .02, .012, STEEL, 0, .043, -.5);
      k.ball(.005, BRASS, 0, .076, -.6, 1, 6).box(.02, .012, .012, STEEL, 0, .074, .0).box(.004, .006, .014, DARK, 0, .08, .0);
      k.box(.03, .07, .05, WOOD, 0, -.02, .035, .7).box(.03, .05, .12, WOOD, 0, -.01, .11, .22).box(.032, .1, .09, WOOD, 0, -.025, .2, .12).box(.033, .12, .012, DARK, 0, -.03, .248, .12).box(.008, .035, .05, STEEL, 0, .0, -.03);
    },
    boltMesh(k) { k.cyl(.022, .14, WOOD, 0, 0, 0); for (let i = -3; i < 4; i++) k.cyl(.0232, .006, '#5f3317', 0, 0, i * .018); },
  },
  pistol: {
    name: 'Kalina P9 pistol', short: 'Kalina P9', blurb: '9 mm, twelve rounds', slot: 2, two: false, auto: false, rpm: 340, dmg: 30, speed: 330, cap: 12, mags: 3, weight: 1.0, sight: .056,
    recoil: .75, climb: 9, spread: .005, support: V(-.012, -.012, .0), muzzle: V(0, .034, -.15), magAt: V(0, -.05, .012), bolt: V(0, .036, -.045), boltTravel: .045, eject: V(.02, .04, -.03), sound: 'pistol',
    box: [[0, .02, -.05, .014, .03, .09], [0, -.03, .01, .013, .04, .02]],
    build(k) { k.box(.024, .018, .165, STEEL, 0, .012, -.05).box(.026, .095, .044, '#2a1c14', 0, -.035, .012, .2).box(.007, .026, .045, STEEL, 0, -.008, -.035).cyl(.006, .02, DARK, 0, .034, -.13); },
    mag(k) { k.box(.017, .095, .032, WORN, 0, .012, 0, .2).box(.024, .008, .042, DARK, 0, -.036, .008, .2); },
    boltMesh(k) { k.box(.026, .028, .185, '#3a3d41', 0, 0, 0).box(.004, .007, .006, WORN, 0, .017, -.08).box(.008, .007, .006, DARK, -.007, .017, .082).box(.008, .007, .006, DARK, .007, .017, .082); },
  },
  machine: {
    name: 'Strizh machine pistol', short: 'Strizh', blurb: '9 mm, automatic, hard to control one-handed', slot: 2, two: false, auto: true, rpm: 900, dmg: 24, speed: 340, cap: 20, mags: 3, weight: 1.4, sight: .062,
    recoil: .6, climb: 7.5, spread: .009, support: V(-.012, -.012, .0), muzzle: V(0, .036, -.19), magAt: V(0, -.05, .012), bolt: V(0, .04, -.055), boltTravel: .045, eject: V(.02, .044, -.03), sound: 'smg',
    box: [[0, .02, -.06, .015, .03, .11], [0, -.03, .01, .013, .05, .02]],
    build(k) { k.box(.028, .02, .2, POLY, 0, .012, -.065).box(.027, .1, .046, POLY, 0, -.036, .012, .2).box(.007, .028, .048, POLY, 0, -.008, -.036).cyl(.007, .03, DARK, 0, .038, -.17).box(.02, .012, .06, DARK, 0, -.002, -.115); },
    mag(k) { k.box(.018, .13, .034, WORN, 0, -.008, .004, .2).box(.025, .01, .044, DARK, 0, -.074, .016, .2); },
    boltMesh(k) { k.box(.028, .032, .21, '#33373a', 0, 0, 0).box(.004, .007, .006, WORN, 0, .019, -.095).box(.008, .007, .006, DARK, -.007, .019, .095).box(.008, .007, .006, DARK, .007, .019, .095); for (let i = 0; i < 4; i++) k.box(.0285, .02, .003, DARK, 0, 0, .06 + i * .009); },
  },
  revolver: {
    name: 'Bulat 44 revolver', short: 'Bulat 44', blurb: 'Six heavy rounds, loaded one at a time', slot: 2, two: false, auto: false, brk: 'side', round: 'cartridge', rpm: 150, dmg: 64, speed: 430, cap: 6, loose: 18, weight: 1.35, sight: .067,
    recoil: 1.9, climb: 19, spread: .0036, support: V(-.012, -.012, .0), muzzle: V(0, .042, -.205), magAt: V(0, .02, -.05), bolt: V(0, .03, -.05), boltTravel: 0, eject: V(-.04, .03, -.04), sound: 'magnum',
    box: [[0, .03, -.08, .015, .026, .11], [0, -.03, .015, .013, .045, .02]],
    build(k) {
      k.box(.018, .012, .1, STEEL, 0, .054, -.05).box(.018, .012, .1, STEEL, 0, .004, -.05).box(.018, .05, .014, STEEL, 0, .028, .0).box(.02, .05, .012, STEEL, 0, .028, -.1).cyl(.0095, .12, STEEL, 0, .042, -.15).box(.012, .012, .11, STEEL, 0, .026, -.15).box(.006, .01, .11, '#33363a', 0, .056, -.15);
      k.box(.024, .06, .036, '#5a341c', 0, -.025, .012, .35).box(.026, .045, .04, '#5a341c', 0, -.062, .026, .2).box(.007, .026, .045, STEEL, 0, -.01, -.034).box(.006, .02, .012, WORN, 0, .056, .012, -.5);
      k.box(.004, .008, .012, WORN, 0, .063, -.195).box(.007, .006, .006, DARK, -.006, .062, .0).box(.007, .006, .006, DARK, .006, .062, .0);
    },
    boltMesh(k) { k.cyl(.0205, .062, '#3b3e42', 0, 0, 0); for (let i = 0; i < 6; i++) { const a = i * Math.PI / 3; k.cyl(.0052, .002, BRASS, Math.cos(a) * .0125, Math.sin(a) * .0125, .0315).box(.006, .006, .04, DARK, Math.cos(a + .52) * .0195, Math.sin(a + .52) * .0195, -.01, 0, 0, a + .52); } },
  },
  sawnoff: {
    name: 'Dvoika 12 sawn-off', short: 'Dvoika 12', blurb: 'Two barrels, breaks open to load', slot: 2, two: false, auto: false, brk: 'drop', round: 'shell', rpm: 220, dmg: 16, pellets: 10, speed: 380, cap: 2, loose: 14, weight: 1.9, sight: .068,
    recoil: 3.6, climb: 26, spread: .06, support: V(-.012, -.012, .0), muzzle: V(0, .04, -.27), magAt: V(0, .04, -.05), bolt: V(0, .02, -.06), boltTravel: 0, eject: V(0, .06, -.03), sound: 'shotgun',
    box: [[0, .035, -.13, .024, .022, .14], [0, -.02, .02, .014, .045, .03]],
    build(k) { k.box(.04, .042, .06, '#3f4346', 0, .03, -.025).box(.008, .012, .03, WORN, 0, .056, -.005).box(.028, .06, .045, WOOD, 0, -.012, .024, .6).box(.028, .055, .04, WOOD, 0, -.045, .05, .3).box(.008, .03, .055, STEEL, 0, -.002, -.03); },
    boltMesh(k) { k.cyl(.0125, .21, STEEL, -.0125, .022, -.105).cyl(.0125, .21, STEEL, .0125, .022, -.105).cyl(.0095, .003, DARK, -.0125, .022, -.21).cyl(.0095, .003, DARK, .0125, .022, -.21).box(.006, .006, .2, '#33363a', 0, .036, -.105).ball(.003, BRASS, 0, .041, -.2, 1, 6).box(.04, .024, .12, WOOD, 0, .004, -.07); },
  },
  battle: {
    name: 'Grom 7 battle rifle', short: 'Grom 7', blurb: '7.6 mm, automatic, kicks hard', slot: 1, two: true, auto: true, rpm: 620, dmg: 62, speed: 820, cap: 20, mags: 4, weight: 4.3, sight: .1,
    recoil: 1.9, climb: 11, spread: .002, support: V(0, .036, -.27), muzzle: V(0, .056, -.66), magAt: V(0, -.022, -.115), bolt: V(-.024, .066, -.12), boltTravel: .08, eject: V(.03, .06, -.06), sound: 'battle',
    box: [[0, .045, -.12, .022, .05, .17], [0, .05, -.46, .014, .022, .2], [0, .015, .13, .016, .05, .11]],
    build(k) {
      k.box(.036, .06, .27, STEEL, 0, .042, -.09).box(.032, .018, .25, '#303337', 0, .08, -.09).box(.03, .092, .038, DARK, 0, -.046, .018, .3).box(.008, .038, .052, STEEL, 0, -.004, -.035);
      k.box(.042, .05, .2, '#3b4230', 0, .046, -.31); for (let i = 0; i < 5; i++) k.box(.043, .006, .02, DARK, 0, .058, -.24 - i * .034); k.cyl(.0095, .28, STEEL, 0, .056, -.52).cyl(.013, .07, DARK, 0, .056, -.625); for (let i = 0; i < 3; i++) k.box(.027, .004, .01, '#0c0c0d', 0, .056, -.605 - i * .016);
      irons(k, -.52, -.0, .104); k.box(.012, .03, .012, STEEL, 0, .074, -.52); stock(k, '#3b4230', .022);
    },
    mag(k) { k.box(.026, .1, .068, STEEL, 0, -.045, 0, -.05).box(.029, .01, .072, DARK, 0, -.096, .003, -.05); },
    boltMesh(k) { k.box(.03, .01, .012, WORN, -.01, 0, 0).ball(.007, WORN, -.026, 0, 0, 1, 8); },
  },
  bullpup: {
    name: 'Kestrel B5 bullpup', short: 'Kestrel B5', blurb: '5.6 mm, long barrel in a short rifle', slot: 1, two: true, auto: true, rpm: 760, dmg: 39, speed: 880, cap: 30, mags: 4, weight: 3.3, sight: .124,
    recoil: .9, climb: 4.6, spread: .0024, support: V(0, .03, -.19), muzzle: V(0, .058, -.42), magAt: V(0, -.012, .135), bolt: V(-.024, .074, -.12), boltTravel: .07, eject: V(.03, .06, .1), sound: 'bullpup',
    box: [[0, .045, -.1, .024, .045, .13], [0, .04, .13, .022, .05, .12], [0, .055, -.32, .014, .02, .09]],
    build(k) {
      k.box(.044, .072, .27, '#5d6348', 0, .04, .12).box(.042, .06, .24, '#5d6348', 0, .046, -.11).box(.036, .03, .13, '#4d533b', 0, .008, -.19).box(.046, .11, .012, DARK, 0, .03, .26).box(.03, .09, .036, '#4d533b', 0, -.045, .02, .28).box(.008, .035, .055, '#4d533b', 0, -.004, -.04).box(.01, .008, .1, '#4d533b', 0, -.02, -.07);
      k.cyl(.0088, .22, STEEL, 0, .058, -.32).cyl(.0125, .045, DARK, 0, .058, -.4).box(.022, .012, .3, DARK, 0, .084, -.05);
    },
    mag(k) { k.box(.022, .085, .055, '#2c3032', 0, -.035, 0, -.08).box(.022, .06, .054, '#2c3032', 0, -.095, -.008, -.18).box(.026, .01, .058, DARK, 0, -.126, -.014, -.18); },
    boltMesh(k) { k.box(.026, .01, .016, WORN, -.006, 0, 0); },
  },
  pdw: {
    name: 'Vesna P5 defence weapon', short: 'Vesna P5', blurb: 'Tiny fast rounds, forty of them, almost no kick', slot: 1, two: true, auto: true, rpm: 880, dmg: 23, speed: 680, cap: 40, mags: 3, weight: 2.1, sight: .104,
    recoil: .4, climb: 2.9, spread: .0042, support: V(0, .02, -.16), muzzle: V(0, .05, -.32), magAt: V(0, -.05, .012), bolt: V(0, .076, -.02), boltTravel: .05, eject: V(.03, .055, -.04), sound: 'light',
    box: [[0, .045, -.09, .02, .04, .14], [0, -.03, .01, .014, .05, .02], [0, .04, .13, .012, .03, .1]],
    build(k) {
      k.box(.036, .056, .24, '#303436', 0, .044, -.09).box(.028, .012, .24, DARK, 0, .078, -.09).box(.03, .1, .042, '#303436', 0, -.04, .012, .14).box(.008, .03, .05, POLY, 0, -.004, -.036).box(.026, .05, .03, POLY, 0, -.002, -.17, .1).cyl(.0082, .12, STEEL, 0, .05, -.26).cyl(.012, .04, DARK, 0, .05, -.3);
      for (const x of [-.012, .012]) k.box(.005, .007, .18, WORN, x, .055, .12); k.box(.032, .08, .008, DARK, 0, .03, .212);
    },
    mag(k) { k.box(.02, .16, .034, '#24282a', 0, -.02, .004, .14).box(.025, .01, .042, DARK, 0, -.1, .016, .14); },
    boltMesh(k) { k.box(.04, .008, .014, WORN, 0, 0, 0); },
  },
  drum: {
    name: 'Kuzma 43 submachine gun', short: 'Kuzma 43', blurb: 'Old, wooden, and 71 rounds in the drum', slot: 1, two: true, auto: true, rpm: 850, dmg: 25, speed: 440, cap: 71, mags: 2, weight: 4.6, sight: .09,
    recoil: .5, climb: 3.4, spread: .0062, support: V(0, .008, -.17), muzzle: V(0, .05, -.52), magAt: V(0, -.005, -.13), bolt: V(.022, .05, -.06), boltTravel: .08, eject: V(0, .08, -.08), sound: 'drum',
    box: [[0, .045, -.12, .022, .035, .16], [0, .05, -.4, .02, .02, .14], [0, .0, .13, .016, .05, .12]],
    build(k) {
      k.cyl(.02, .25, STEEL, 0, .05, -.1).box(.036, .026, .24, STEEL, 0, .034, -.1).cyl(.02, .25, '#34373b', 0, .05, -.39, .0205); for (let i = 0; i < 5; i++) for (const x of [-1, 1]) k.box(.004, .012, .03, '#0c0c0d', x * .0195, .05, -.3 - i * .042); k.box(.03, .03, .012, STEEL, 0, .05, -.52).cyl(.009, .03, DARK, 0, .05, -.51);
      k.box(.034, .034, .28, WOOD, 0, .014, -.02).box(.03, .06, .08, WOOD, 0, -.02, .05, .6).box(.03, .05, .1, WOOD, 0, -.012, .12, .2).box(.032, .1, .09, WOOD, 0, -.026, .2, .12).box(.033, .12, .012, WORN, 0, -.03, .248, .12).box(.008, .03, .05, STEEL, 0, -.006, -.04);
      k.box(.004, .018, .012, WORN, 0, .078, -.5).box(.022, .012, .02, STEEL, 0, .076, -.08).box(.007, .008, .004, DARK, -.006, .086, -.08).box(.007, .008, .004, DARK, .006, .086, -.08);
    },
    mag(k) { k.box(.024, .03, .06, STEEL, 0, -.012, 0).add(new THREE.CylinderGeometry(.07, .07, .036, 24).rotateX(Math.PI / 2), '#2a2c2f', 0, -.088, 0).add(new THREE.CylinderGeometry(.055, .055, .042, 24).rotateX(Math.PI / 2), '#393c40', 0, -.088, 0).add(new THREE.CylinderGeometry(.012, .012, .05, 10).rotateX(Math.PI / 2), WORN, 0, -.088, 0); },
    boltMesh(k) { k.box(.03, .009, .011, WORN, .008, 0, 0); },
  },
  autoshot: {
    name: 'Grad 12A automatic shotgun', short: 'Grad 12A', blurb: '12 bore, box magazine, one shot per pull', slot: 1, two: true, auto: false, rpm: 230, dmg: 16, pellets: 9, speed: 400, cap: 8, mags: 3, weight: 3.8, sight: .098,
    recoil: 3, climb: 13, spread: .036, support: V(0, .036, -.26), muzzle: V(0, .056, -.56), magAt: V(0, -.02, -.12), bolt: V(.024, .062, -.05), boltTravel: .09, eject: V(.03, .06, -.06), sound: 'autoshot', shellGun: true,
    box: [[0, .045, -.12, .024, .05, .17], [0, .05, -.42, .016, .024, .15], [0, .02, .13, .016, .05, .11]],
    build(k) {
      k.box(.042, .058, .27, STEEL, 0, .044, -.09).box(.038, .02, .24, '#2f3235', 0, .08, -.08).box(.03, .092, .038, DARK, 0, -.046, .018, .3).box(.008, .038, .052, STEEL, 0, -.004, -.035).box(.046, .05, .17, DARK, 0, .046, -.29); for (let i = 0; i < 4; i++) k.box(.047, .034, .006, '#2b2d2f', 0, .046, -.23 - i * .038);
      k.cyl(.0125, .2, STEEL, 0, .056, -.45).cyl(.017, .05, DARK, 0, .056, -.535); irons(k, -.45, -.02, .102); k.box(.012, .03, .012, STEEL, 0, .076, -.45); stock(k, DARK, .022);
    },
    mag(k) { k.box(.03, .13, .07, DARK, 0, -.06, -.004, -.1).box(.033, .012, .074, STEEL, 0, -.126, -.012, -.1); },
    boltMesh(k) { k.box(.05, .011, .013, WORN, .01, 0, 0); },
  },
  lever: {
    name: 'Taiga 44 lever rifle', short: 'Taiga 44', blurb: 'Seven heavy pistol rounds, worked with a lever', slot: 1, two: true, auto: false, pump: true, round: 'cartridge', rpm: 90, dmg: 74, speed: 560, cap: 7, loose: 28, weight: 3.1, sight: .084,
    recoil: 2.2, climb: 12, spread: .0018, support: V(0, .024, -.28), muzzle: V(0, .056, -.62), magAt: V(.02, .036, -.09), bolt: V(0, -.03, -.03), boltTravel: .06, eject: V(0, .08, -.06), sound: 'lever', rackT: [.17, .18],
    box: [[0, .04, -.12, .02, .04, .16], [0, .045, -.44, .013, .025, .2], [0, .01, .13, .016, .05, .11]],
    build(k) {
      k.box(.03, .066, .17, '#4d463c', 0, .036, -.07).box(.026, .008, .14, STEEL, 0, .072, -.07).cyl(.0095, .47, STEEL, 0, .058, -.38).cyl(.0085, .42, STEEL, 0, .034, -.36).box(.036, .036, .2, WOOD, 0, .036, -.26).box(.034, .034, .014, STEEL, 0, .046, -.43);
      k.box(.028, .05, .06, WOOD, 0, .0, .04, .55).box(.028, .048, .12, WOOD, 0, -.004, .12, .2).box(.03, .1, .08, WOOD, 0, -.022, .205, .12).box(.031, .12, .01, WORN, 0, -.028, .248, .12).box(.006, .03, .01, WORN, 0, .075, .012, -.4);
      k.box(.003, .016, .004, BRASS, 0, .076, -.6).box(.02, .008, .012, STEEL, 0, .072, -.13).box(.006, .008, .004, DARK, -.006, .08, -.13).box(.006, .008, .004, DARK, .006, .08, -.13);
    },
    boltMesh(k) { k.box(.008, .006, .1, WORN, 0, .02, 0).box(.008, .006, .1, WORN, 0, -.024, .03).box(.008, .046, .006, WORN, 0, -.002, -.02).box(.008, .046, .006, WORN, 0, -.002, .08); },
  },
  heavyrifle: {
    name: 'Molot 12.7 heavy rifle', short: 'Molot 12.7', blurb: '12.7 mm, five rounds, goes through walls of wood', slot: 1, two: true, auto: false, pump: true, round: 'cartridge', rpm: 40, dmg: 190, speed: 850, cap: 5, loose: 15, weight: 9.5, sight: .128, slow: .72,
    recoil: 4.6, climb: 16, spread: .0007, support: V(0, .032, -.3), muzzle: V(0, .058, -.98), magAt: V(0, 0, -.1), bolt: V(.016, .062, .0), boltTravel: .11, eject: V(.03, .06, -.06), sound: 'big', rackT: [.34, .36],
    box: [[0, .045, -.14, .026, .05, .2], [0, .055, -.66, .018, .024, .32], [0, .02, .14, .02, .055, .12]],
    build(k) {
      k.box(.046, .066, .34, '#3b3e33', 0, .044, -.12).box(.04, .02, .3, STEEL, 0, .086, -.12).box(.034, .095, .042, DARK, 0, -.048, .02, .3).box(.009, .04, .055, STEEL, 0, -.004, -.036).box(.034, .07, .09, STEEL, 0, -.02, -.1);
      k.cyl(.016, .3, STEEL, 0, .058, -.42).cyl(.0135, .36, STEEL, 0, .058, -.72).box(.05, .036, .075, DARK, 0, .058, -.94).box(.052, .012, .02, '#0b0b0c', 0, .058, -.955).box(.052, .012, .02, '#0b0b0c', 0, .058, -.92); for (const x of [-1, 1]) k.cyl(.006, .24, WORN, x * .02, .028, -.46);
      k.box(.034, .05, .16, '#3b3e33', 0, .036, .12).box(.038, .12, .05, '#3b3e33', 0, .02, .215).box(.042, .13, .018, DARK, 0, .016, .25).box(.036, .024, .12, DARK, 0, .082, .13);
    },
    boltMesh(k) { k.cyl(.0115, .12, '#83868a', -.016, 0, -.03).box(.036, .009, .01, '#83868a', .014, -.008, .014, 0, 0, -.5).ball(.011, '#83868a', .036, -.02, .014); },
  },
  handcannon: {
    name: 'Berkut 50 pistol', short: 'Berkut 50', blurb: 'Seven enormous rounds and a sore wrist', slot: 2, two: false, auto: false, rpm: 200, dmg: 68, speed: 440, cap: 7, mags: 3, weight: 1.9, sight: .066,
    recoil: 2, climb: 18, spread: .0042, support: V(-.012, -.012, .0), muzzle: V(0, .042, -.2), magAt: V(0, -.05, .012), bolt: V(0, .044, .02), boltTravel: .05, eject: V(.02, .05, -.01), sound: 'handcannon',
    box: [[0, .028, -.07, .017, .034, .12], [0, -.03, .012, .014, .05, .022]],
    build(k) { k.box(.03, .024, .2, '#8d8f92', 0, .014, -.06).box(.03, .034, .13, '#a2a5a8', 0, .044, -.13).box(.02, .012, .13, '#8d8f92', 0, .064, -.13).box(.03, .102, .05, DARK, 0, -.036, .014, .2).box(.008, .03, .05, '#8d8f92', 0, -.008, -.038).cyl(.0085, .01, DARK, 0, .044, -.196).box(.004, .008, .008, DARK, 0, .072, -.18); },
    mag(k) { k.box(.019, .1, .038, WORN, 0, .012, 0, .2).box(.027, .009, .048, DARK, 0, -.04, .009, .2); },
    boltMesh(k) { k.box(.032, .036, .11, '#a2a5a8', 0, 0, 0).box(.008, .007, .006, DARK, -.008, .024, .045).box(.008, .007, .006, DARK, .008, .024, .045); for (let i = 0; i < 4; i++) k.box(.033, .022, .003, '#6c6f72', 0, 0, .022 + i * .009); },
  },
  veteran: {
    name: 'Stoyan 45 pistol', short: 'Stoyan 45', blurb: '11 mm, eight slow heavy rounds', slot: 2, two: false, auto: false, rpm: 300, dmg: 41, speed: 260, cap: 8, mags: 3, weight: 1.15, sight: .058,
    recoil: 1, climb: 11, spread: .0044, support: V(-.012, -.012, .0), muzzle: V(0, .036, -.165), magAt: V(0, -.05, .012), bolt: V(0, .038, -.05), boltTravel: .046, eject: V(.02, .042, -.03), sound: 'pistol',
    box: [[0, .022, -.055, .014, .03, .1], [0, -.03, .01, .013, .045, .02]],
    build(k) { k.box(.022, .018, .19, '#5c5a55', 0, .012, -.058).box(.02, .096, .044, '#5c5a55', 0, -.035, .012, .2).box(.027, .078, .036, WOOD, 0, -.036, .013, .2).box(.007, .026, .045, '#5c5a55', 0, -.008, -.035).cyl(.0065, .02, DARK, 0, .036, -.15).box(.006, .014, .012, WORN, 0, .036, .052, -.5); },
    mag(k) { k.box(.015, .1, .032, WORN, 0, .012, 0, .2).box(.02, .008, .04, WORN, 0, -.04, .008, .2); },
    boltMesh(k) { k.box(.024, .03, .2, '#6b6963', 0, 0, 0).box(.003, .007, .006, WORN, 0, .018, -.09).box(.007, .007, .006, DARK, -.0065, .018, .09).box(.007, .007, .006, DARK, .0065, .018, .09); },
  },
  pocket: {
    name: 'Mysh 22 pocket pistol', short: 'Mysh 22', blurb: 'Weak and quiet, disappears in a coat', slot: 2, two: false, auto: false, quiet: .45, rpm: 380, dmg: 17, speed: 300, cap: 7, mags: 2, weight: .45, sight: .046,
    recoil: .3, climb: 5, spread: .009, support: V(-.012, -.012, .0), muzzle: V(0, .028, -.09), magAt: V(0, -.04, .01), bolt: V(0, .029, -.018), boltTravel: .03, eject: V(.016, .034, -.02), sound: 'tiny',
    box: [[0, .016, -.03, .011, .022, .055], [0, -.02, .008, .01, .032, .016]],
    build(k) { k.box(.018, .014, .1, '#7f8286', 0, .01, -.03).box(.02, .068, .034, DARK, 0, -.024, .01, .15).box(.006, .02, .034, '#7f8286', 0, -.006, -.028).cyl(.005, .012, DARK, 0, .028, -.084); },
    mag(k) { k.box(.013, .07, .026, WORN, 0, .012, 0, .15).box(.018, .007, .034, DARK, 0, -.024, .006, .15); },
    boltMesh(k) { k.box(.02, .022, .12, '#8d9094', 0, 0, 0).box(.003, .005, .004, DARK, 0, .013, -.05).box(.006, .005, .004, DARK, -.005, .013, .054).box(.006, .005, .004, DARK, .005, .013, .054); },
  },
  // ---- the second crate ----
  shorty: {
    name: 'Halden K7 short carbine', short: 'Halden K7', blurb: '5.6 mm with hardly any barrel: loud, bright, quick through doors', slot: 1, two: true, auto: true, rpm: 800, dmg: 33, speed: 720, cap: 30, mags: 4, weight: 2.5, sight: .12,
    recoil: 1, climb: 7, spread: .0046, support: V(0, .034, -.19), muzzle: V(0, .052, -.36), magAt: V(0, -.02, -.105), bolt: V(0, .074, .03), boltTravel: .065, eject: V(.03, .055, -.06), sound: 'carbine', rate: 1.09,
    box: [[0, .045, -.09, .022, .045, .14], [0, .045, -.28, .016, .024, .08], [0, .03, .13, .014, .035, .09]],
    build(k) {
      k.box(.034, .05, .2, '#6b5f45', 0, .032, -.06).box(.032, .024, .22, '#5d533d', 0, .066, -.07).box(.02, .008, .28, DARK, 0, .082, -.12).box(.028, .092, .034, POLY, 0, -.045, .02, .3).box(.008, .035, .05, POLY, 0, -.002, -.035).box(.038, .044, .13, '#6b5f45', 0, .05, -.235);
      for (let i = 0; i < 3; i++) k.box(.0395, .01, .022, DARK, 0, .05, -.195 - i * .04); k.cyl(.0085, .06, STEEL, 0, .052, -.32).cyl(.0135, .035, DARK, 0, .052, -.345); for (const x of [-.012, .012]) k.box(.005, .007, .16, WORN, x, .05, .12); k.box(.03, .088, .014, POLY, 0, .024, .2);
    },
    mag(k) { k.box(.022, .08, .055, '#6b5f45', 0, -.035, 0, -.06).box(.022, .07, .054, '#6b5f45', 0, -.098, -.01, -.2).box(.026, .01, .06, DARK, 0, -.134, -.018, -.2); },
    boltMesh(k) { k.box(.042, .008, .018, WORN, 0, 0, 0); },
  },
  burst: {
    name: 'Sokol B3 burst rifle', short: 'Sokol B3', blurb: '5.6 mm, three rounds for every pull', slot: 1, two: true, auto: false, burst: 3, rpm: 1050, dmg: 41, speed: 900, cap: 30, mags: 4, weight: 3.5, sight: .122,
    recoil: .95, climb: 4.4, spread: .0019, support: V(0, .034, -.25), muzzle: V(0, .056, -.57), magAt: V(0, -.024, -.115), bolt: V(-.022, .066, -.07), boltTravel: .07, eject: V(.03, .06, -.06), sound: 'bullpup', rate: 1.06,
    box: [[0, .045, -.12, .022, .045, .16], [0, .045, -.4, .014, .022, .16], [0, .02, .13, .016, .05, .1]],
    build(k) {
      k.box(.036, .056, .26, '#3e4a50', 0, .042, -.08).box(.03, .016, .3, DARK, 0, .078, -.1).box(.03, .09, .036, DARK, 0, -.045, .018, .3).box(.008, .038, .05, STEEL, 0, -.004, -.035).box(.042, .05, .19, '#46535a', 0, .046, -.29);
      for (const x of [-1, 1]) for (let i = 0; i < 4; i++) k.box(.003, .016, .024, DARK, x * .0205, .05, -.225 - i * .042); k.cyl(.0088, .2, STEEL, 0, .056, -.46).cyl(.0125, .05, DARK, 0, .056, -.545).box(.012, .028, .014, STEEL, 0, .072, -.42); stock(k, '#3e4a50', .024);
    },
    mag(k) { k.box(.023, .08, .056, '#4a4d4f', 0, -.036, 0, -.05).box(.023, .07, .055, '#4a4d4f', 0, -.098, -.009, -.17).box(.027, .01, .06, DARK, 0, -.134, -.016, -.17); },
    boltMesh(k) { k.box(.028, .009, .012, WORN, -.006, 0, 0); },
  },
  wasp: {
    name: 'Shershen 9 machine pistol', short: 'Shershen 9', blurb: '9 mm at eighteen rounds a second. Then it is empty', slot: 1, two: true, auto: true, rpm: 1100, dmg: 22, speed: 360, cap: 32, mags: 4, weight: 1.9, sight: .088,
    recoil: .5, climb: 4.6, spread: .0085, support: V(0, .014, -.15), muzzle: V(0, .048, -.27), magAt: V(0, -.05, .012), bolt: V(0, .074, -.06), boltTravel: .05, eject: V(.03, .055, -.05), sound: 'smg', rate: 1.14,
    box: [[0, .045, -.08, .018, .035, .13], [0, -.03, .01, .014, .05, .02], [0, .04, .12, .012, .02, .08]],
    build(k) {
      k.box(.034, .052, .22, '#2a2c2e', 0, .044, -.08).box(.022, .008, .16, DARK, 0, .074, -.08).box(.03, .1, .04, '#2a2c2e', 0, -.036, .012, .1).box(.008, .028, .05, STEEL, 0, -.002, -.034).cyl(.008, .09, STEEL, 0, .048, -.225).box(.03, .034, .05, POLY, 0, .014, -.155);
      for (let i = 0; i < 4; i++) k.box(.0345, .012, .006, DARK, 0, .05, -.12 - i * .014); irons(k, -.16, .01, .09); for (const x of [-.014, .014]) k.box(.004, .006, .17, WORN, x, .06, .11); k.box(.032, .06, .006, WORN, 0, .034, .195);
    },
    mag(k) { k.box(.019, .17, .032, DARK, 0, -.03, .002, .1).box(.024, .01, .04, STEEL, 0, -.115, .012, .1); },
    boltMesh(k) { k.box(.014, .014, .012, WORN, 0, .004, 0); },
  },
  brick: {
    name: 'Kirpich 45 submachine gun', short: 'Kirpich 45', blurb: '11 mm, slow and heavy, hits like one', slot: 1, two: true, auto: true, rpm: 520, dmg: 39, speed: 270, cap: 24, mags: 4, weight: 3.7, sight: .098,
    recoil: .85, climb: 4.4, spread: .0052, support: V(0, .024, -.21), muzzle: V(0, .052, -.39), magAt: V(0, -.02, -.115), bolt: V(.024, .06, -.07), boltTravel: .07, eject: V(.032, .055, -.07), sound: 'pistol', rate: .86,
    box: [[0, .045, -.1, .024, .045, .15], [0, .045, -.3, .018, .022, .1], [0, .02, .13, .014, .045, .1]],
    build(k) {
      k.box(.044, .062, .26, '#4a4c46', 0, .044, -.09).box(.04, .01, .24, '#5a5c55', 0, .079, -.09).box(.03, .092, .038, DARK, 0, -.046, .018, .28).box(.008, .036, .052, STEEL, 0, -.004, -.035).box(.04, .034, .1, WOOD, 0, .022, -.215).cyl(.0165, .12, STEEL, 0, .052, -.28).cyl(.011, .06, DARK, 0, .052, -.36);
      for (let i = 0; i < 3; i++) k.box(.034, .008, .012, '#0c0c0d', 0, .052, -.25 - i * .024); irons(k, -.33, .0, .1); k.box(.03, .05, .1, WOOD, 0, .03, .09, .1).box(.032, .09, .07, WOOD, 0, .014, .175, .12).box(.033, .1, .01, WORN, 0, .008, .215, .12);
    },
    mag(k) { k.box(.027, .15, .038, STEEL, 0, -.07, 0, -.02).box(.031, .01, .042, DARK, 0, -.146, .002, -.02); },
    boltMesh(k) { k.box(.03, .011, .014, WORN, .006, 0, 0); },
  },
  belt: {
    name: 'Kaban 76 belt machine gun', short: 'Kaban 76', blurb: '7.6 mm, a hundred rounds in a box, and it weighs like it', slot: 1, two: true, auto: true, rpm: 650, dmg: 60, speed: 820, cap: 100, mags: 1, weight: 9.4, sight: .112, slow: .74,
    recoil: 1.35, climb: 6.4, spread: .0036, support: V(0, .03, -.29), muzzle: V(0, .06, -.8), magAt: V(-.03, -.01, -.13), bolt: V(.028, .056, -.03), boltTravel: .1, eject: V(.034, .04, -.1), sound: 'battle', rate: .92,
    box: [[0, .045, -.13, .03, .055, .2], [0, .055, -.56, .018, .024, .24], [0, .02, .15, .018, .055, .12]],
    build(k) {
      k.box(.05, .07, .34, '#3a3d35', 0, .044, -.12).box(.056, .02, .19, '#2c2f29', 0, .09, -.13).box(.034, .095, .042, DARK, 0, -.047, .022, .3).box(.009, .04, .055, STEEL, 0, -.004, -.034).box(.046, .034, .2, DARK, 0, .032, -.34);
      k.cyl(.0165, .34, STEEL, 0, .06, -.46).cyl(.012, .2, STEEL, 0, .06, -.69).cyl(.0165, .05, DARK, 0, .06, -.775, .019); for (let i = 0; i < 9; i++) k.cyl(.02, .005, '#33363a', 0, .06, -.34 - i * .028); for (const x of [-1, 1]) k.cyl(.0055, .3, WORN, x * .018, .024, -.56);
      k.box(.012, .05, .012, STEEL, 0, .09, -.7).box(.006, .034, .1, STEEL, 0, .12, -.36).box(.022, .012, .12, WOOD, 0, .137, -.36); irons(k, -.7, -.02, .114); stock(k, '#3a3d35', .026); for (let i = 0; i < 6; i++) k.cyl(.0055, .05, BRASS, -.032 + i * .002, .062 - i * .011, -.13, .004, 7);
    },
    mag(k) { k.box(.07, .11, .13, '#4a4f38', -.012, -.075, 0).box(.074, .012, .134, '#3a3e2c', -.012, -.018, 0).box(.02, .006, .06, WORN, -.012, -.01, 0); for (let i = 0; i < 4; i++) k.cyl(.0055, .05, BRASS, -.012 + i * .006, .002 + i * .008, 0, .004, 7); },
    boltMesh(k) { k.box(.034, .012, .016, WORN, .01, 0, 0); },
  },
  plinker: {
    name: 'Belka 22 small-bore rifle', short: 'Belka 22', blurb: 'For squirrels and tin cans. Nearly silent, nearly harmless', slot: 1, two: true, auto: false, quiet: .4, rpm: 420, dmg: 19, speed: 330, cap: 15, mags: 4, weight: 2.1, sight: .085,
    recoil: .25, climb: 1.8, spread: .0016, support: V(0, .02, -.26), muzzle: V(0, .05, -.6), magAt: V(0, -.01, -.09), bolt: V(.02, .054, -.05), boltTravel: .045, eject: V(.026, .055, -.05), sound: 'tiny',
    box: [[0, .035, -.12, .02, .035, .17], [0, .04, -.42, .012, .018, .18], [0, .005, .13, .015, .045, .11]],
    build(k) {
      k.box(.03, .032, .2, STEEL, 0, .048, -.06).box(.034, .03, .34, '#8a5f35', 0, .02, -.2).cyl(.0078, .46, STEEL, 0, .05, -.36).box(.028, .07, .045, '#8a5f35', 0, -.018, .035, .7).box(.028, .046, .12, '#8a5f35', 0, -.01, .11, .2).box(.03, .09, .09, '#8a5f35', 0, -.022, .2, .12).box(.031, .105, .01, DARK, 0, -.026, .248, .12).box(.008, .03, .05, STEEL, 0, 0, -.03);
      k.box(.004, .022, .008, STEEL, 0, .07, -.585).box(.018, .014, .014, STEEL, 0, .072, -.13).box(.006, .008, .004, DARK, -.005, .081, -.13).box(.006, .008, .004, DARK, .005, .081, -.13);
    },
    mag(k) { k.box(.016, .085, .032, DARK, 0, -.035, 0, -.12).box(.02, .008, .036, STEEL, 0, -.078, -.005, -.12); },
    boltMesh(k) { k.box(.022, .007, .009, WORN, .006, 0, 0); },
  },
  twins: {
    name: 'Dubrava 12 double shotgun', short: 'Dubrava 12', blurb: 'Two long barrels for ducks, or whatever flies', slot: 1, two: true, auto: false, brk: 'drop', round: 'shell', rpm: 260, dmg: 19, pellets: 10, speed: 420, cap: 2, loose: 20, weight: 3.2, sight: .078,
    recoil: 3.3, climb: 14, spread: .022, support: V(0, .014, -.26), muzzle: V(0, .048, -.72), magAt: V(0, .046, -.06), bolt: V(0, .02, -.07), boltTravel: 0, eject: V(0, .07, -.04), sound: 'shotgun', rate: .95,
    box: [[0, .035, -.1, .022, .035, .12], [0, .045, -.46, .022, .016, .26], [0, .0, .13, .016, .05, .11]],
    build(k) { k.box(.042, .046, .07, '#8d8a7e', 0, .034, -.03).box(.01, .01, .03, WORN, 0, .062, .0).box(.03, .05, .06, '#5a321a', 0, .006, .035, .5).box(.029, .048, .12, '#5a321a', 0, -.006, .11, .22).box(.032, .1, .09, '#5a321a', 0, -.024, .2, .12).box(.033, .12, .012, DARK, 0, -.03, .248, .12).box(.008, .032, .06, STEEL, 0, 0, -.025); },
    boltMesh(k) { for (const x of [-.0125, .0125]) k.cyl(.0125, .64, STEEL, x, .028, -.33, .0118).cyl(.0092, .003, DARK, x, .028, -.651); k.box(.006, .006, .62, '#33363a', 0, .042, -.33).ball(.0032, BRASS, 0, .047, -.64, 1, 6).box(.04, .026, .22, '#5a321a', 0, .006, -.16); },
  },
  thumper: {
    name: 'Tuman 40 grenade launcher', short: 'Tuman 40', blurb: 'One fat round that bursts where it lands. Stand well back', slot: 1, two: true, auto: false, brk: 'drop', launch: true, round: 'shell', rpm: 60, dmg: 60, speed: 62, cap: 1, loose: 8, weight: 3, sight: .088,
    recoil: 3, climb: 13, spread: .004, support: V(0, .012, -.2), muzzle: V(0, .05, -.4), magAt: V(0, .05, -.05), bolt: V(0, .02, -.06), boltTravel: 0, eject: V(0, .08, -.03), sound: 'thump',
    box: [[0, .04, -.08, .026, .035, .1], [0, .05, -.28, .026, .028, .14], [0, .01, .13, .016, .05, .11]],
    build(k) { k.box(.044, .05, .08, STEEL, 0, .034, -.02).box(.03, .09, .038, DARK, 0, -.045, .018, .3).box(.008, .036, .054, STEEL, 0, -.004, -.035); stock(k, '#4a4f38', .022); k.box(.03, .03, .05, '#4a4f38', 0, .034, .045); },
    boltMesh(k) { k.cyl(.0265, .34, '#31342e', 0, .03, -.17, .0265, 18).cyl(.0215, .004, '#050505', 0, .03, -.341, .0215, 18).cyl(.0295, .02, DARK, 0, .03, -.33, .0295, 18).box(.05, .03, .15, '#4a4f38', 0, -.002, -.14).box(.004, .03, .006, STEEL, 0, .066, -.3).box(.02, .012, .014, STEEL, 0, .06, -.02); },
  },
  snub: {
    name: 'Rys 38 short revolver', short: 'Rys 38', blurb: 'Five rounds and two inches of barrel', slot: 2, two: false, auto: false, brk: 'side', round: 'cartridge', rpm: 200, dmg: 37, speed: 290, cap: 5, loose: 15, weight: .75, sight: .058,
    recoil: 1.2, climb: 14, spread: .0075, support: V(-.012, -.012, .0), muzzle: V(0, .036, -.115), magAt: V(0, .018, -.04), bolt: V(0, .026, -.04), boltTravel: 0, eject: V(-.04, .03, -.03), sound: 'magnum', rate: 1.16,
    box: [[0, .025, -.05, .014, .024, .07], [0, -.025, .012, .012, .036, .018]],
    build(k) { k.box(.016, .011, .085, '#8e9195', 0, .047, -.04).box(.016, .011, .085, '#8e9195', 0, .003, -.04).box(.016, .044, .012, '#8e9195', 0, .024, .0).box(.018, .044, .011, '#8e9195', 0, .024, -.08).cyl(.0085, .04, '#8e9195', 0, .036, -.097).cyl(.0055, .002, '#050505', 0, .036, -.1175).box(.022, .05, .032, '#3b2216', 0, -.022, .012, .35).box(.024, .03, .036, '#3b2216', 0, -.05, .022, .2).box(.006, .022, .04, STEEL, 0, -.01, -.03).box(.004, .008, .01, WORN, 0, .055, -.105).box(.006, .014, .01, WORN, 0, .048, .012, -.5); },
    boltMesh(k) { k.cyl(.0185, .05, '#9a9da1', 0, 0, 0); for (let i = 0; i < 5; i++) { const a = i * 1.2566; k.cyl(.0048, .002, BRASS, Math.cos(a) * .0112, Math.sin(a) * .0112, .0255); } },
  },
  // ---- no trigger: things to hit people with. The handle runs up through the fist, the business end is on top ----
  knife: { ...blunt(3), name: 'Kitchen knife', short: 'Knife', blurb: 'Quiet. Find the gap in the vest', two: false, weight: .3, dmg: 34, blade: true, reach: .3, swing: .42, box: [[0, .02, .0, .008, .13, .016]],
    build(k) { k.box(.018, .1, .024, '#1d1714', 0, -.035, .014, .12).box(.022, .006, .034, WORN, 0, .018, .008, .12).box(.003, .17, .028, '#b9bdc0', 0, .105, -.002, .12).box(.003, .04, .016, '#b9bdc0', 0, .2, -.016, .35); } },
  pipe: { ...blunt(3), name: 'Steel pipe', short: 'Pipe', blurb: 'Breaks bones, breaks doors', two: false, weight: 1.6, dmg: 30, reach: .55, swing: .62, box: [[0, .16, -.01, .014, .3, .014]],
    build(k) { k.ycyl(.0135, .62, '#6e7174', 0, .17, -.008).ycyl(.02, .05, '#55585b', 0, .46, -.008).ycyl(.0165, .13, '#23211f', 0, -.04, -.008); } },
  axe: { ...blunt(3), name: 'Fire axe', short: 'Fire axe', blurb: 'Slow, and takes limbs off', two: true, weight: 2.6, dmg: 62, blade: true, chop: true, reach: .62, swing: .85, support: V(0, .2, -.01), box: [[0, .14, -.01, .014, .34, .016], [0, .46, -.04, .014, .05, .09]],
    build(k) { k.ycyl(.0145, .74, '#b0392a', 0, .14, -.008, .013).ycyl(.0165, .16, '#2a211c', 0, -.1, -.008).box(.026, .07, .06, '#8e1f18', 0, .47, -.012).box(.016, .075, .06, '#a92a20', 0, .47, -.065).box(.007, .1, .03, '#b9bdc0', 0, .47, -.105).box(.012, .02, .07, '#b9bdc0', 0, .478, .045, -.15); } },
  // ---- the sandbox tool ----
  beam: { ...blunt(4), melee: false, tool: true, name: 'Tractor beam', short: 'Tractor beam', blurb: 'Hold to carry anything, other button freezes it, wheel moves it', two: true, weight: 2.4, sight: .1, support: V(0, .03, -.2), muzzle: V(0, .052, -.36), box: [[0, .045, -.12, .03, .05, .2]],
    build(k) {
      k.box(.06, .07, .22, '#c98a1b', 0, .046, -.06).box(.05, .02, .2, DARK, 0, .09, -.06).box(.03, .09, .038, DARK, 0, -.045, .018, .3).box(.04, .03, .1, DARK, 0, .016, -.2).cyl(.022, .14, '#3a3d40', 0, .052, -.24).box(.05, .06, .06, '#3a3d40', 0, .046, .08);
      for (let i = 0; i < 3; i++) { const a = i * 2.094 + .5; k.box(.01, .01, .11, '#c98a1b', Math.cos(a) * .034, .052 + Math.sin(a) * .034, -.33, 0, 0, a); } k.ball(.017, '#8dffd0', 0, .052, -.33, 1, 10); for (let i = 0; i < 3; i++) ring(k, .026, .004, '#8a5a2a', 0, .052, -.19 - i * .024);
    } },
};
// How hard a round is to stop, compared with a plain pistol bullet: mostly speed, a little weight. See armor.js
for (const d of Object.values(GUNS)) if (d.speed) d.pen = d.speed / 330 * (d.dmg / 46) ** .35 * (d.pellets ? .95 : 1);
export const GUN_KEYS = Object.keys(GUNS);
export const LONG = GUN_KEYS.filter(k => GUNS[k].slot === 1), HAND = GUN_KEYS.filter(k => GUNS[k].melee), SHOOT = GUN_KEYS.filter(k => GUNS[k].slot < 3), SIDE = GUN_KEYS.filter(k => GUNS[k].slot === 2);
