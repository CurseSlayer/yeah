// The arithmetic of a shot, in real units: grams, millimetres, metres a second, joules. Nothing here knows about the game, so every
// number can be checked by hand. How far a bullet has slowed, what a plate does to it and what is left for the body all come from here.

// g: mass. d: diameter in mm. curve and i: which drag curve it follows, and how well. mush: how much wider it is after hitting
// something. open: the same in flesh. hard: how much steel it needs to be stopped by, compared with one that does not deform. yaw, neck: how much broader it
// gets when it turns over in flesh, and after how many metres. up: gas and powder leaving with it, as a share of its own weight
export const ROUNDS = {
  r556: { name: '5.6 mm rifle', g: 4, d: 5.7, curve: 'G7', i: 1.16, mush: 1.15, hard: 1.3, yaw: 6, neck: .11, up: .42 },
  r762: { name: '7.6 mm rifle', g: 9.5, d: 7.82, curve: 'G7', i: 1.1, mush: 1.2, hard: 1.35, yaw: 4.5, neck: .15, up: .31 },
  r762h: { name: '7.6 mm steel core', g: 9.8, d: 7.82, curve: 'G7', i: 1.08, mush: 1, hard: 1.1, yaw: 4, neck: .17, up: .31 },
  r65: { name: '6.5 mm match', g: 8.4, d: 6.71, curve: 'G7', i: .98, mush: 1.1, hard: 1.18, yaw: 5, neck: .13, up: .32 },
  r127: { name: '12.7 mm', g: 42.8, d: 12.95, curve: 'G7', i: 1.07, mush: 1.05, hard: 1.22, yaw: 3, neck: .2, up: .36 },
  p9: { name: '9 mm pistol', g: 8, d: 9.02, curve: 'G1', i: .95, mush: 1.55, open: 1.1, hard: 1.8, yaw: 1.35, neck: .12, up: .05 },
  p9s: { name: 'slow heavy 9 mm', g: 16, d: 9.2, curve: 'G1', i: .72, mush: 1, hard: 1.25, yaw: 2.6, neck: .13, up: .04 },
  p45: { name: '11 mm pistol', g: 14.9, d: 11.43, curve: 'G1', i: .95, mush: 1.5, open: 1.12, hard: 1.9, yaw: 1.2, neck: .15, up: .03 },
  p44: { name: '11 mm magnum', g: 15.6, d: 10.9, curve: 'G1', i: .98, mush: 1.6, open: 1.45, hard: 1.7, yaw: 1.3, neck: .1, up: .1 },
  p50: { name: '12.7 mm pistol', g: 19.4, d: 12.7, curve: 'G1', i: .97, mush: 1.5, open: 1.35, hard: 1.65, yaw: 1.3, neck: .1, up: .1 },
  p38: { name: '9 mm revolver', g: 10.2, d: 9.07, curve: 'G1', i: 1, mush: 1.4, open: 1.15, hard: 1.9, yaw: 1.2, neck: .12, up: .03 },
  p22: { name: '5.6 mm rimfire', g: 2.6, d: 5.7, curve: 'G1', i: 1.05, mush: 1.35, open: 1.2, hard: 2, yaw: 1.7, neck: .07, up: .04 },
  p57: { name: '5.7 mm dart', g: 2, d: 5.7, curve: 'G7', i: 1.35, mush: 1, hard: 1.15, yaw: 4, neck: .06, up: .2 },
  p762: { name: '7.6 mm pistol', g: 5.5, d: 7.85, curve: 'G1', i: .95, mush: 1.22, hard: 1.6, yaw: 1.7, neck: .09, up: .09 },
  shot: { name: 'buckshot', g: 3.5, d: 8.4, curve: 'ball', i: 1, mush: 1.25, open: 1.2, hard: 2.1, yaw: 1, neck: 1, up: .12 },
  r68: { name: '6.8 mm high-pressure rifle', g: 8.7, d: 7.04, curve: 'G7', i: 1, mush: 1.12, hard: 1.2, yaw: 5, neck: .13, up: .36 },
  r127s: { name: 'slow heavy 12.7 mm', g: 48, d: 12.95, curve: 'G7', i: .98, mush: 1, hard: 1.15, yaw: 2.4, neck: .2, up: .07 },
  r20: { name: '20 mm', g: 110, d: 20.1, curve: 'G7', i: 1.25, mush: 1, hard: 1.05, yaw: 2, neck: .3, up: .36 },
  dart: { name: 'sleeping dart', g: 1.5, d: 2.4, curve: 'G1', i: 2.6, mush: 1, hard: 1.9, yaw: 1, neck: .05, up: 0 },
  frag: { name: 'steel splinter', g: .35, d: 5, curve: 'chip', i: 1, mush: 1, hard: 1.3, yaw: 1, neck: 1, up: 0 },
};
export const ROUND_KEYS = Object.keys(ROUNDS);
for (const k of ROUND_KEYS) { const r = ROUNDS[k]; r.key = k; r.m = r.g / 1000; r.A = Math.PI * (r.d / 2000) ** 2; }
export const LOADS = {
  liana: 'r762', tur: 'r127', slon: 'r20', malina: 'p45', kvartet: 'p45', drema: 'dart',
  rifle: 'r556', carbine: 'r556', bullpup: 'r556', shorty: 'r556', burst: 'r556', saw: 'r556', lmg: 'r556', marksman: 'r762', battle: 'r762', belt: 'r762', orlov: 'r762', hunter: 'r762h', kolibri: 'r65', heavyrifle: 'r127', molot: 'r127', hush: 'r127s', xrifle: 'r68', cub: 'r762', pan: 'r762', linden: 'r762h',
  smg: 'p9', pistol: 'p9', machine: 'p9', wasp: 'p9', truba: 'p9', duty: 'p9', snail: 'p9', dart: 'p57', marta: 'p762', mallet: 'p50', duo: 'shot', quiet: 'p9s', shakal: 'p9s', veteran: 'p45', brick: 'p45', derringer: 'p45', revolver: 'p44', lever: 'p44', handcannon: 'p50', snub: 'p38', pocket: 'p22', plinker: 'p22', pdw: 'p57', drum: 'p762', shotgun: 'shot', sawnoff: 'shot', autoshot: 'shot', twins: 'shot', baraban: 'shot',
};
export const joules = (r, v) => .5 * r.m * v * v;
export const speedOf = (r, j) => Math.sqrt(2 * j / r.m);

// ---- air ----
const CURVES = { // drag coefficient against speed in Machs
  G7: [[0, .12], [.7, .12], [.85, .13], [.925, .17], [.975, .3], [1, .38], [1.05, .404], [1.2, .388], [1.5, .345], [2, .298], [2.5, .266], [3, .242], [4, .21]],
  G1: [[0, .26], [.5, .203], [.7, .217], [.8, .255], [.9, .342], [1, .481], [1.1, .588], [1.2, .639], [1.4, .663], [1.6, .647], [2, .593], [2.5, .54], [3, .513], [4, .5]],
  ball: [[0, .47], [.5, .5], [.7, .57], [.9, .74], [1, .82], [1.2, .95], [1.5, 1], [2, .98], [3, .93], [5, .92]], chip: [[0, .9], [.8, 1], [1.1, 1.25], [2, 1.2], [4, 1.1]],
};
const along = (T, x) => { let i = 1; while (i < T.length - 1 && T[i][0] < x) i++; const [a, p] = T[i - 1], [b, q] = T[i]; return p + (q - p) * Math.min(1, Math.max(0, (x - a) / (b - a))); };
export const drag = (r, mach) => along(CURVES[r.curve], mach) * r.i;
// How fast it loses speed, in metres a second every second
export const slowing = (r, v, air) => .5 * air.rho * v * v * drag(r, v / air.c) * r.A / r.m;

// One sky for everybody: temperature, how thick the air is, how fast sound goes, and a wind that gusts
export class Air {
  constructor() { this.set(19, 2.5, .8); }
  set(T, speed, dir) { this.T = T; this.rho = 101325 / (287.05 * (T + 273.15)); this.c = 331.3 * Math.sqrt(1 + T / 273.15); this.speed = speed; this.dir = dir; this.key = T; this.t = 0; this.mean = { x: Math.sin(dir), z: Math.cos(dir) }; this.gust = 1; this.turn = 0; this.tick(0); }
  tick(dt) { const t = this.t += dt; this.gust = 1 + .3 * Math.sin(t * .23 + 1) + .2 * Math.sin(t * .61) + .12 * Math.sin(t * 1.47 + 2); const a = this.dir + .16 * Math.sin(t * .17) + .07 * Math.sin(t * .71); this.x = Math.sin(a) * this.speed * this.gust; this.z = Math.cos(a) * this.speed * this.gust; }
  // The ground holds the wind back: a tenth of it at ankle height, all of it ten metres up
  share(h) { return h < .06 ? 0 : Math.min(1.25, Math.log(h / .05) / 5.3); }
}

// Where a round is after so many metres, fired level: seconds, speed, drop, and how much of a metre a second of side wind it has caught
const tables = new Map();
export function flight(r, v0, air, x) {
  const key = r.key + Math.round(v0) + '|' + air.key; let T = tables.get(key);
  if (!T) { if (tables.size > 90) tables.clear(); T = [[0, v0, 0, 0]]; let v = v0, vy = 0, y = 0, d = 0, t = 0; const h = .002; while (T.length < 181 && t < 6 && v > 40) { v -= slowing(r, v, air) * h; vy += (9.81 - slowing(r, v, air) * vy / v) * h; y += vy * h; d += v * h; t += h; if (d >= T.length * 5) T.push([t, v, y, t - d / v0]); } tables.set(key, T); }
  const f = Math.min(T.length - 1.001, Math.max(0, x / 5)), i = Math.max(0, Math.floor(f)), a = T[i], b = T[Math.min(T.length - 1, i + 1)], k = Math.max(0, f - i), g = n => a[n] + (b[n] - a[n]) * k; return { t: g(0), v: g(1), drop: g(2), lag: g(3) };
}

// ---- armour ----
// Woven aramid catches a bullet by spreading it out: what counts is the weight of cloth against the weight of bullet behind each square
// metre of its face (Cunniff's rule). Returns the speed at which half of them get through
export const cloth = (r, kgm2) => 545 * Math.sqrt(kgm2 / (r.m / (r.A * r.mush ** 2)) / .1);
// Steel, or anything as strong as so many millimetres of it (de Marre's formula, from naval gunnery). A bullet that flattens needs more
export const steel = (r, mm, cos = 1) => 2200 * r.hard * (r.d / 100) ** .75 * (mm / 100) ** .7 / Math.sqrt(r.m) / Math.max(.3, cos);
// The thickest steel it goes through at this speed, square on
export const bites = (r, v) => 100 * (v * Math.sqrt(r.m) / (2200 * r.hard * (r.d / 100) ** .75)) ** (1 / .7);
// What is left when it gets through: the energy it needed is gone
export const left = (v, limit) => (v > limit ? Math.sqrt(v * v - limit * limit) : 0);
// Layers from the outside in: { mm } of steel or { cloth } in kg a square metre
export function layers(r, v, L, cos) { const v0 = v, tell = []; for (const l of L) { const lim = l.mm ? steel(r, l.mm, cos) : cloth(r, l.cloth); tell.push(lim); v = left(v, lim); if (!v) break; } const need = Math.sqrt(tell.reduce((s, x) => s + x * x, 0)); return { v, stop: !v, need: joules(r, need), spent: joules(r, v0) - joules(r, v), limit: need }; }

// ---- walls and flesh ----
// Pushing a hole through something thick: it has to throw the stuff aside (which grows with speed) and break it (which does not)
const STUFF = { wood: { rho: 550, Cd: .3, Y: 40e6 }, concrete: { rho: 2300, Cd: .35, Y: 350e6, flat: 1 }, brick: { rho: 1800, Cd: .35, Y: 120e6, flat: 1 }, dirt: { rho: 1600, Cd: 1.5, Y: 1e7, flat: 1 }, cloth: { rho: 60, Cd: .8, Y: 1.2e6 }, rubber: { rho: 1100, Cd: .5, Y: 6e6 }, glass: { rho: 2500, Cd: .4, Y: 90e6 }, plastic: { rho: 950, Cd: .5, Y: 45e6 } };
export function bore(surf, r, v, L) { const S = STUFF[surf] || STUFF.concrete, A = r.A * (S.flat ? r.mush ** 2 * 1.25 : 1), a = .5 * S.rho * S.Cd * A, b = S.Y * A, q = (v * v + b / a) * Math.exp(-2 * a * L / r.m) - b / a; return q > 0 ? Math.sqrt(q) : 0; }
// The joules it takes to come out of the far side still flying
export function thru(surf, r, L) { const S = STUFF[surf] || STUFF.concrete, A = r.A * (S.flat ? r.mush ** 2 * 1.25 : 1), a = .5 * S.rho * S.Cd * A, b = S.Y * A; return .5 * r.m * ((4900 + b / a) * Math.exp(2 * a * L / r.m) - b / a); }
// What it looks like afterwards, in metres. bore: the hole itself. face: how wide the surface has come away round it, which goes with
// the cube root of the energy in anything brittle. far: the same where it came out, or nothing
const FACE = { concrete: .0047, brick: .0058, dirt: .0075, glass: .012 };
export function pit(surf, r, v0, v, L) {
  const J = joules(r, v0), d = r.d / 1000, c = FACE[surf]; if (c) { const face = Math.max(d * 2.2, c * Math.cbrt(J)); return { bore: d * r.mush, face, far: v ? Math.min(face * 1.75, d * 2 + L * 1.5) : 0 }; }
  if (surf === 'wood') return { bore: d * .95, face: d * 1.7, far: v ? d * 2.4 + Math.min(.05, L * .35) + .0004 * Math.sqrt(joules(r, v)) : 0 };
  if (surf === 'metal') return { bore: d * 1.05, face: v ? d * 1.9 : d * (.9 + .035 * Math.cbrt(J)), far: v ? d * 2.3 : 0 }; return { bore: d * .6, face: d * 1.3, far: v ? d * 1.6 : 0 };
}
export const deep = (surf, r, v) => { const S = STUFF[surf] || STUFF.concrete, A = r.A * (S.flat ? r.mush ** 2 * 1.25 : 1), a = .5 * S.rho * S.Cd * A, b = S.Y * A; return r.m / (2 * a) * Math.log(1 + a * v * v / b); };

// Through a body, a centimetre at a time: narrow at first, then the bullet turns over, breaks or flattens and dumps what it has.
// bone: metres in at which it meets bone, if it does
export function flesh(r, v, L, bone = -1) {
  const v0 = v, h = .01, cm = []; let x = 0, most = 0, E = joules(r, v), hit = false, w = 1; const quick = r.yaw > 3 && v > 700 ? 1.35 : 1;
  while (x < L && v > 0) { const s = Math.min(h, L - x), k = Math.min(1, Math.max(hit ? .75 : 0, (x - r.neck * .6) / (r.neck * .8))), wide = (1 + (r.yaw * quick - 1) * k) * (1 + ((r.open || 1) ** 2 - 1) * Math.min(1, x / .03)), A = r.A * wide; w = wide; let F = .5 * 1040 * .4 * A * v * v + 3.5e6 * A; cm.push(Math.min(F * s, E) / s / 100);
    if (bone >= 0 && !hit && x + s >= bone) { hit = true; F += 110e6 * r.A * 1.6; } const e = Math.max(0, E - F * s); most = Math.max(most, (E - e) / s / 100); E = e; v = speedOf(r, E); x += s; }
  const e = cm[cm.length - 1] || 0; return { v: v > 45 ? v : 0, J: joules(r, v0) - (v > 45 ? E : 0), most, deep: x, cm, e, wide: Math.sqrt(w), broke: hit }; // J: joules left behind. most: at its worst, joules for each centimetre. cm: the same for every centimetre of the way, e: the last of them, wide: how many times its own width the bullet is by then
}
// Flesh is thrown aside and springs back. The hollow this makes for a moment holds the joules that went into it, at about ten atmospheres: millimetres across
export const cavity = e => 1000 * Math.sqrt(400 * Math.max(0, e) / (Math.PI * 1e6));
// Millimetres across. Going in, skin stretches and closes again a little; coming out, the bullet is broad or sideways, and skin that is
// stretched further than about four centimetres tears as well
export const holeIn = r => r.d * .95;
export const holeOut = (r, W) => r.d * W.wide * 1.1 + Math.max(0, cavity(W.e) - 40) * .28;
// How fast blood leaves with it, in metres a second, and how much of it there is
export const spatter = e => ({ v: Math.min(11, 1.6 + cavity(e) / 15), n: Math.round(Math.min(34, 3 + e * .2)) });

// ---- coming apart ----
// Joules that have to be spent inside one part, in one blow, to take it right off. Next to nothing does: a whole charge of buckshot from
// arm's length, a 12.7, a charge going off against it. For the neck it has to be in the neck itself
export const OFF = { neck: 2800, hand: 900, foot: 1250, farm: 1700, shin: 2300, uarm: 2300, thigh: 3800 };
// How thick each is, in centimetres, for something with an edge
export const THICK = { neck: 11.5, hand: 4, foot: 6.5, farm: 5.5, shin: 8, uarm: 8.5, thigh: 14 };
// A skull holds its shape up to about 250 joules let loose inside, and is wide open by 1900
export const skull = J => Math.min(1, Math.max(0, (J - 250) / 1650));
// Kilopascals against the skin: what a blast takes off, and what it only breaks
export const TORN = { limb: 2400, thigh: 5200, head: 8000, broken: 1100, piece: 1500 };
// The chance that a self-loading gun fails to feed the next round. T: barrel in °C, dirt: soot, mud and water from 0 to 1, weak: held
// so loosely that the whole gun goes back instead of the bolt. A clean cool gun: one in 2,500. After four quick magazines: one in 60
export const stoppage = (T, dirt, weak) => .0004 + .017 * Math.min(1.5, Math.max(0, T - 150) / 300) ** 2 + .012 * dirt * dirt + (weak ? .009 : 0);
// Joules let loose in one place in a skull before that part of it comes away. Rounds add up if they strike the same place
export const PIECE = 1500;
// From joules left in a body to the game's measure of a wound: a pistol round through a chest is about 30, a rifle round 50 to 60
export const harm = J => 1.04 * Math.max(0, J) ** .57;

// ---- blast ----
// Pressure of the wave in kilopascals, so many metres from so many kilos of TNT in the open (Mills)
export const blast = (kg, m) => { const Z = Math.max(.4, m / Math.cbrt(kg)); return Math.min(9000, Math.max(0, 1772 / Z ** 3 - 114 / Z ** 2 + 108 / Z)); };
// Haemoglobin: how full of oxygen the blood is at so many mmHg (Severinghaus)
export const saturation = p => (p <= 0 ? 0 : 100 / (23400 / (p ** 3 + 150 * p) + 1));
