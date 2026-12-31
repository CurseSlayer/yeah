// Screen furniture: what each hand holds, body damage, prompts, and the paperwork.
import { ZONE_HP, rounds } from './character.js';
import { MED as AIDS } from './health.js';
import { VESTS, HELMS } from './armor.js';
const $ = id => document.getElementById(id), PART = { head: 'Head', chest: 'Chest', pelvis: 'Belly', uarm: 'Upper arm', farm: 'Forearm', hand: 'Hand', thigh: 'Thigh', shin: 'Shin', foot: 'Foot' };

export class HUD {
  constructor(game) { this.game = game; this.flash = 0; this.el = {}; for (const i of ['hud', 'handL', 'handR', 'prompt', 'toast', 'feed', 'clock', 'score', 'flags', 'netline', 'goal', 'hurt', 'dead', 'blood', 'mark', 'eyelid', 'big', 'feel', 'ails', 'shotnote', 'halfblind', 'range']) this.el[i] = $(i); this.zones = Object.fromEntries(Object.keys(ZONE_HP).map(z => [z, $('z-' + z)])); this.c = {}; }
  set(k, v) { if (this.c[k] === v) return; this.c[k] = v; this.el[k].textContent = this.game.touch?.words(v) ?? v; }
  retell() { const g = this.game; if (g.goalT !== undefined) this.set('goal', g.goalT); g.netT = null; if (g.mode) g.scoreText?.(); }
  toast(t, s = 2.6) { this.set('toast', t); this.el.toast.classList.add('on'); this.tt = s; }
  announce(t, s = 3) { this.set('big', t); this.el.big.classList.add('on'); this.bt = s; }
  feed(html) { const d = document.createElement('div'); for (const [t, k] of html) { const s = document.createElement('span'); s.textContent = t; if (k) s.className = k; d.append(s); } this.el.feed.append(d); while (this.el.feed.children.length > 5) this.el.feed.firstChild.remove(); setTimeout(() => d.remove(), 7000); }
  quiet() { for (const k of ['toast', 'big']) this.el[k].classList.remove('on'); this.tt = this.bt = 0; }
  feel(t) { if (this.felt === t) return; this.felt = t; if (t) this.set('feel', t); this.el.feel.style.opacity = t ? .85 : 0; }
  // The sums behind your last shot
  readout(o) {
    const { R, g, W, wall: w, shot: s } = o, N = v => Math.round(v).toLocaleString('en'), J = v => N(.5 * R.m * v * v), many = (o.gun.pellets || 1) > 1; s.walls ||= []; s.lines ||= []; const put = (k, t) => { const l = s.lines.find(l => l[0] === k); if (l && k) l[1] = t; else s.lines.push([k, t]); }; if (W) { s.n++; s.J += W.J; }
    s.head ||= `${R.name}, ${o.dist.toFixed(o.dist < 10 ? 1 : 0)} m: ${Math.round(o.v)} m/s, ${J(o.v)} J`;
    if (w) { if (s.walls.length >= (many ? 1 : 3)) return; const t = (w.skip !== undefined ? `${w.what}: skipped off at ${w.skip}°, ${J(w.v)} J left` : `${w.what}: ${w.need ? `needs ${w.need > 3e4 ? 'more than any rifle has' : N(w.need) + ' J'}, ` : ''}${w.v ? `went through, ${J(w.v)} J left` : `stopped it${w.dug > .005 ? ` ${(w.dug * 100).toFixed(w.dug < .1 ? 1 : 0)} cm in` : ''}`}`); s.walls.push(t); put(0, t); }
    else {
      if (g && !(many && s.arm)) put('arm' + (many ? '' : o.who.idx), s.arm = `${g.a.name}${g.glass ? ' visor' : g.mm && g.a.mm ? `, like ${g.mm} mm of steel` : g.a.mm ? ', beside the plate' : ', woven'}${g.deg > 20 ? `, struck at ${g.deg}°` : ''}: needs ${N(g.need)} J, ${g.stop ? 'held' : `beaten, ${J(g.v)} J left`}`);
      if (W) put('body' + (many ? '' : o.who.idx + o.part), many ? `${s.n} pellet${s.n > 1 ? 's' : ''} in, ${N(s.J)} J left inside` : `${PART[o.part.replace(/[RL]$/, '')]}: ${N(W.J)} J left inside${o.bone ? ', bone hit' : ''}, ${W.v ? `out at ${Math.round(W.v)} m/s` : 'stayed in'}`);
    }
    const e = this.el.shotnote; e.replaceChildren(...[s.head, ...s.lines.slice(0, 6).map(l => l[1])].map(t => Object.assign(document.createElement('p'), { textContent: t }))); e.hidden = false; this.shotT = 7;
  }
  // Which way the wind blows, seen from where you look
  air() { const g = this.game, A = g.air, p = g.player, e = $('air'), y = g.fpv ? g.cam.rotation.y : p.yaw, s = Math.hypot(A.x, A.z), a = Math.atan2(A.x * Math.cos(y) - A.z * Math.sin(y), -A.x * Math.sin(y) - A.z * Math.cos(y)); e.firstChild.style.transform = `rotate(${a.toFixed(2)}rad)`; e.firstChild.style.opacity = s < .4 ? 0 : 1; const t = s < .4 ? `still, ${A.T}°C` : `${s.toFixed(1)} m/s, ${A.T}°C`; if (this.c.air !== t) { this.c.air = t; e.lastChild.textContent = t; e.setAttribute('aria-label', `Wind ${t}, blowing ${['away from you', 'to your right', 'towards you', 'to your left'][Math.round((a + 6.283) / 1.571) % 4]}`); } }
  hurt(d) { this.flash = Math.min(1, this.flash + d * .018 + .1); }
  hand(s) {
    const p = this.game.player, h = p.hands[s], it = h.item, btn = s === 'R' ? 'LMB' : 'RMB'; let name = 'empty', sub = `${btn} reach, grab, punch`;
    if (!p.handOk(s)) { name = p.parts['hand' + s].attached ? 'broken' : 'gone'; sub = 'unusable'; }
    else if (it?.def?.melee) { name = it.def.short; sub = `${btn} swing`; } else if (it?.def?.tool) { name = it.def.short; sub = it.beam ? 'wheel moves it, other button freezes it' : `hold ${btn} to catch something`; }
    else if (it?.kind === 'gun') { const g = it, r = g.def.pump ? g.mag / g.def.cap : g.mag / g.def.cap; const single = g.def.pump || g.def.brk, load = g.jam ? 'jammed' : g.open ? `open, ${g.mag} in` : !single && !g.hasMag ? 'no magazine' : g.mag === 0 ? 'empty' : r > .85 ? 'full' : r > .55 ? 'over half' : r > .3 ? 'under half' : 'nearly empty'; name = g.def.short; const n = g.def.mag ? (m => m + (m === 1 ? ' mag' : ' mags'))(p.spare[g.type]?.length || 0) : (p.loose[g.type] || 0) + ' ' + rounds(g.def); sub = `${load}, ${g.def.brk ? g.open ? 'not ready' : 'closed' : g.chambered ? 'chambered' : 'not chambered'}, ${n}${g.def.auto ? (g.fireAuto ? ', auto' : ', single') : ''}${g.T > 150 ? ', barrel hot' : ''}`; }
    else if (it?.kind === 'mag') { name = 'magazine'; sub = `${it.rounds} rounds for the ${it.def.short}`; } else if (it) { name = it.name; sub = h.wind > .05 ? `winding up ${Math.round(h.wind * 100)}%` : `hold ${btn}, release to throw`; }
    else if (h.act) { name = 'busy'; sub = p.auto ? 'reloading' : 'working'; } else if (h.grab) { name = 'gripping'; sub = 'release to let go'; } else if (p.bandaging > 0) { name = p.aid.who === p ? 'treating yourself' : `treating ${p.aid.who.name}`; sub = `${AIDS[p.aid.key].name.toLowerCase()}, ${Math.round(p.aid.t / p.aid.dur * 100)}%`; }
    else if (p.gun && p.gun.def.slot < 3 && p.gun.hand !== s && p.freeSupport(p.gun)) { name = p.gun.def.two ? 'on the foregrip' : 'free'; sub = `${btn} aim`; }
    if (this.game.touch.on) { if (this.game.player?.ride) name = sub = ''; sub = sub.replace(`${btn} reach, grab, punch`, 'tap to punch, hold to grab').replace(`${btn} swing`, '').replace(`hold ${btn} to catch something`, 'hold Carry to catch something').replace(`hold ${btn}, release to throw`, 'hold Throw, then let go').replace(`${btn} aim`, ''); sub = this.game.touch.words(sub); } const key = name + sub; if (this.c['h' + s] !== key) { this.c['h' + s] = key; const e = this.el['hand' + s]; e.children[0].textContent = name; e.children[1].textContent = sub; }
  }
  // Armour as a row of blocks, one for every hit it can still take
  armor(p, hit) {
    const row = (list, w) => { const d = document.createElement('div'), t = document.createElement('span'), a = list[w.lv]; t.textContent = a.name; d.append(t); for (let i = 0; i < a.hits; i++) { const b = document.createElement('i'); if (i < Math.ceil(w.hp)) b.className = 'ok'; d.append(b); } d.setAttribute('aria-label', `${a.name}, ${Math.ceil(w.hp)} of ${a.hits} hits left`); return d; };
    $('armor').replaceChildren(...[[HELMS, p.helm], [VESTS, p.vest]].filter(x => x[1].lv).map(x => row(...x))); if (hit) { $('armor').classList.remove('jolt'); void $('armor').offsetWidth; $('armor').classList.add('jolt'); }
  }
  frame(dt) {
    const g = this.game, p = g.player, e = this.el; if (!p) return;
    this.hand('L'); this.hand('R');
    for (const z in this.zones) { const r = Math.max(0, p.hp[z] / ZONE_HP[z]), k = p.hp[z] <= 0 ? 'out' : r < .45 ? 'bad' : r < .95 ? 'hit' : ''; if (this.c[z] !== k) { this.c[z] = k; this.zones[z].setAttribute('class', k); } }
    e.blood.style.height = p.blood + '%'; { const a = `${p.vest.lv},${Math.ceil(p.vest.hp)},${p.helm.lv},${Math.ceil(p.helm.hp)}`; if (this.c.arm !== a) { const old = this.c.arm; this.c.arm = a; this.armor(p, old !== undefined); } } const bleeding = p.bleeding > .05 && p.alive;
    let pr = '', car; const hint = p.hint(); const it = p.alive && p.state === 'up' ? p.lookItem() : null;
    if (!p.alive) pr = ''; else if (p.state === 'down') pr = !p.conscious ? p.body.cut ? 'Your head is off. A few seconds are left' : p.body.arrest ? `K  let go. Your heart has stopped, and ${Math.ceil(p.body.organs.brain * 100)}% of your brain is alive. Somebody can still bring you back` : 'Unconscious' : g.talkTarget || (p.limpOn ? 'G  get up' : p.body.para ? 'Your legs will not move' : 'Getting up'); else if (g.talkTarget) pr = g.talkTarget; else if (hint && !p.acts.length && !p.auto) pr = `${hint[0]}  ${hint[1]}${hint[0] === 'F' ? '' : ', or hold R to do it all'}`; else if (it) { const s = !p.hands.R.item ? 'LMB' : !p.hands.L.item ? 'RMB' : null; pr = s ? `Hold ${s}  ${it.kind === 'armor' ? 'put on the' : 'pick up'} ${it.name}${it.kind === 'armor' ? `, ${Math.ceil(it.hp)} hits left` : ''}` : `Hands full (${it.name})`; } else if (bleeding && !p.bandaging) pr = 'H  treat yourself, you are bleeding'; else if (p.alive && p.state === 'up' && !p.ride && (car = g.motor.near(p))) pr = `E  get in the ${car.T.name.toLowerCase()}`; else if (!p.aid && p.body.best(p.med)) pr = 'H  treat yourself, Tab  look closer';
    this.at = (this.at || 0) - dt; if (this.shotT > 0 && (this.shotT -= dt) <= 0) this.el.shotnote.hidden = true; if (this.at <= 0) { this.at = .3; this.air(); { const O = p.body.organs, k = p.alive ? (O.eyeL < .4 ? 1 : 0) + (O.eyeR < .4 ? 2 : 0) : 0; if (this.c.eyes !== k) { this.c.eyes = k; this.el.halfblind.className = ['', 'l', 'r', 'l r'][k]; } } this.set('ails', p.alive ? p.body.report().slice(0, 5).map(r => r[0]).join('\n') : ''); } if (g.touch.on) { g.touch.prompt(pr); pr = ''; } this.set('prompt', pr); e.prompt.classList.toggle('on', !!pr);
    if (this.tt > 0 && (this.tt -= dt) <= 0) e.toast.classList.remove('on'); if (this.bt > 0 && (this.bt -= dt) <= 0) e.big.classList.remove('on');
    this.flash = Math.max(0, this.flash - dt * 1.5); e.hurt.style.opacity = Math.min(1, this.flash + (p.blood < 70 ? (70 - p.blood) / 70 : 0) + p.pain * .25).toFixed(2);
    e.eyelid.style.opacity = !p.alive ? .35 : !p.conscious ? .93 : 0;
    // A faint dot where the barrel really points
    const m = g.muzzleDot; if (m && g.opt.dot && p.adsV < .6) { e.mark.style.transform = `translate(${m[0]}px,${m[1]}px)`; e.mark.style.opacity = .75; } else e.mark.style.opacity = 0;
  }
}
