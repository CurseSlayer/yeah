// The gun rack. Every maker and model here is invented; the numbers are what a real gun of that kind would do.
// Gun frame: origin sits in the web of the firing hand, barrel along -Z, +Y up.
//   mag    detachable magazine          pump   worked by hand after each shot, loads loose rounds
//   brk    opens up to load loose rounds: 'drop' barrels tip down, 'side' cylinder swings out
import * as THREE from 'three';
import { V } from './physics.js';

const STEEL = '#26282b', DARK = '#17181a', WORN = '#4b4d50', WOOD = '#64452a', BRASS = '#b58a3c', POLY = '#1f2223', TAN = '#7d6a4a', RED = '#ff2a18';
const tube = (k, r, len, c, x, y, z) => k.add(new THREE.CylinderGeometry(r, r, len, 16, 1, true).rotateX(Math.PI / 2), c, x, y, z);
const ring = (k, r, w, c, x, y, z) => k.add(new THREE.TorusGeometry(r, w, 6, 18), c, x, y, z);
const irons = (k, zf, zr, y) => k.box(.014, .03, .012, STEEL, 0, y - .02, zf).box(.003, .016, .003, WORN, 0, y - .004, zf).box(.024, .01, .02, STEEL, 0, y - .012, zr).box(.007, .008, .004, DARK, -.007, y - .004, zr).box(.007, .008, .004, DARK, .007, y - .004, zr);
const stock = (k, c, y = .02) => k.box(.03, .04, .07, c, 0, y + .02, .075, .08).box(.03, .066, .1, c, 0, y + .004, .15, .12).box(.032, .09, .05, c, 0, y - .01, .215, .1).box(.033, .1, .01, DARK, 0, y - .014, .245, .1);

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
    name: 'Halden C9 carbine', short: 'Halden C9', blurb: '5.6 mm, light, quick, red-dot sight', slot: 1, two: true, auto: true, rpm: 720, dmg: 36, speed: 840, cap: 30, mags: 4, weight: 2.9, sight: .112,
    recoil: .85, climb: 5.2, spread: .003, support: V(0, .036, -.24), muzzle: V(0, .052, -.5), magAt: V(0, -.02, -.105), bolt: V(0, .074, .03), boltTravel: .07, eject: V(.03, .055, -.06), sound: 'carbine',
    box: [[0, .045, -.1, .022, .045, .15], [0, .045, -.36, .016, .024, .14], [0, .02, .13, .016, .045, .1]],
    build(k) {
      k.box(.034, .05, .2, POLY, 0, .032, -.06).box(.032, .024, .22, '#2b2e30', 0, .066, -.07).box(.02, .008, .36, DARK, 0, .082, -.15).box(.028, .092, .034, POLY, 0, -.045, .02, .3).box(.008, .035, .05, POLY, 0, -.002, -.035);
      k.box(.04, .044, .2, '#24282a', 0, .05, -.27); for (let i = 0; i < 4; i++) k.box(.0415, .01, .026, DARK, 0, .05, -.2 - i * .045);
      k.cyl(.0085, .14, STEEL, 0, .052, -.42).cyl(.0125, .05, DARK, 0, .052, -.475).box(.012, .03, .012, STEEL, 0, .074, -.375);
      k.box(.026, .012, .045, DARK, 0, .09, -.07).box(.004, .038, .03, DARK, -.0165, .112, -.075).box(.004, .038, .03, DARK, .0165, .112, -.075).box(.037, .004, .03, DARK, 0, .132, -.075).box(.0022, .0022, .001, RED, 0, .112, -.078);
      k.cyl(.013, .14, DARK, 0, .05, .11).box(.028, .075, .09, POLY, 0, .032, .19).box(.03, .1, .012, DARK, 0, .024, .238);
    },
    mag(k) { k.box(.022, .08, .055, '#2c3032', 0, -.035, 0, -.06).box(.022, .075, .054, '#2c3032', 0, -.1, -.01, -.2).box(.026, .01, .06, DARK, 0, -.138, -.018, -.2); },
    boltMesh(k) { k.box(.042, .008, .018, WORN, 0, 0, 0); },
  },
  marksman: {
    name: 'Morava M8 marksman rifle', short: 'Morava M8', blurb: '7.6 mm, single shots, 3x scope', slot: 1, two: true, auto: false, rpm: 260, dmg: 72, speed: 830, cap: 10, mags: 4, weight: 4.4, sight: .118, zoom: .56,
    recoil: 2, climb: 10.5, spread: .0011, support: V(0, .036, -.27), muzzle: V(0, .054, -.68), magAt: V(0, -.02, -.11), bolt: V(.022, .062, -.04), boltTravel: .08, eject: V(.03, .06, -.06), sound: 'heavy',
    box: [[0, .05, -.1, .022, .05, .16], [0, .05, -.47, .014, .022, .22], [0, .02, .13, .016, .05, .11]],
    build(k) {
      k.box(.036, .055, .26, STEEL, 0, .042, -.08).box(.032, .016, .24, '#303338', 0, .077, -.08).box(.03, .09, .038, TAN, 0, -.045, .018, .3).box(.008, .038, .05, STEEL, 0, -.004, -.035);
      k.box(.04, .046, .23, TAN, 0, .046, -.32).cyl(.0095, .34, STEEL, 0, .054, -.55).cyl(.014, .06, DARK, 0, .054, -.67).box(.012, .03, .012, STEEL, 0, .074, -.56);
      stock(k, TAN, .022); k.box(.03, .02, .1, TAN, 0, .07, .16);
      tube(k, .016, .15, DARK, 0, .118, -.08); tube(k, .021, .05, DARK, 0, .118, -.175); tube(k, .02, .035, DARK, 0, .118, .005); ring(k, .021, .0028, DARK, 0, .118, -.2); ring(k, .02, .003, DARK, 0, .118, .022);
      for (const z of [-.12, -.04]) k.box(.012, .024, .016, STEEL, 0, .094, z); k.box(.0007, .034, .0007, DARK, 0, .118, -.1).box(.034, .0007, .0007, DARK, 0, .118, -.1).box(.012, .014, .014, DARK, 0, .138, -.085).box(.014, .012, .014, DARK, .019, .118, -.085);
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
};
export const GUN_KEYS = Object.keys(GUNS);
export const LONG = GUN_KEYS.filter(k => GUNS[k].slot === 1), SIDE = GUN_KEYS.filter(k => GUNS[k].slot === 2);
