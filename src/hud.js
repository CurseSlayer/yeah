// Screen furniture: what each hand holds, body damage, prompts, and the paperwork.
import { ZONE_HP } from './character.js';
const $ = id => document.getElementById(id);

export class HUD {
  constructor(game) { this.game = game; this.flash = 0; this.el = {}; for (const i of ['hud', 'handL', 'handR', 'prompt', 'toast', 'feed', 'clock', 'score', 'netline', 'goal', 'hurt', 'dead', 'blood', 'mark', 'eyelid', 'big']) this.el[i] = $(i); this.zones = Object.fromEntries(Object.keys(ZONE_HP).map(z => [z, $('z-' + z)])); this.c = {}; }
  set(k, v) { if (this.c[k] === v) return; this.c[k] = v; this.el[k].textContent = v; }
  toast(t, s = 2.6) { this.set('toast', t); this.el.toast.classList.add('on'); this.tt = s; }
  announce(t, s = 3) { this.set('big', t); this.el.big.classList.add('on'); this.bt = s; }
  feed(html) { const d = document.createElement('div'); for (const [t, k] of html) { const s = document.createElement('span'); s.textContent = t; if (k) s.className = k; d.append(s); } this.el.feed.append(d); while (this.el.feed.children.length > 5) this.el.feed.firstChild.remove(); setTimeout(() => d.remove(), 7000); }
  hurt(d) { this.flash = Math.min(1, this.flash + d * .018 + .1); }
  hand(s) {
    const p = this.game.player, h = p.hands[s], it = h.item, btn = s === 'R' ? 'LMB' : 'RMB'; let name = 'empty', sub = `${btn} reach, grab, punch`;
    if (!p.handOk(s)) { name = p.parts['hand' + s].attached ? 'broken' : 'gone'; sub = 'unusable'; }
    else if (it?.kind === 'gun') { const g = it, r = g.def.pump ? g.mag / g.def.cap : g.mag / g.def.cap; const single = g.def.pump || g.def.brk, load = g.open ? `open, ${g.mag} in` : !single && !g.hasMag ? 'no magazine' : g.mag === 0 ? 'empty' : r > .85 ? 'full' : r > .55 ? 'over half' : r > .3 ? 'under half' : 'nearly empty'; name = g.def.short; const n = g.def.mag ? (p.spare[g.type]?.length || 0) + ' mags' : (p.loose[g.type] || 0) + (g.def.round === 'shell' ? ' shells' : ' cartridges'); sub = `${load}, ${g.def.brk ? g.open ? 'not ready' : 'closed' : g.chambered ? 'chambered' : 'not chambered'}, ${n}${g.def.auto ? (g.fireAuto ? ', auto' : ', single') : ''}`; }
    else if (it?.kind === 'mag') { name = 'magazine'; sub = `${it.rounds} rounds for the ${it.def.short}`; } else if (it) { name = it.name; sub = h.wind > .05 ? `winding up ${Math.round(h.wind * 100)}%` : `hold ${btn}, release to throw`; }
    else if (h.act) { name = 'busy'; sub = p.auto ? 'reloading' : 'working'; } else if (h.grab) { name = 'gripping'; sub = 'release to let go'; } else if (p.bandaging > 0) { name = 'bandaging'; sub = 'hold still'; }
    else if (p.gun && p.gun.hand !== s && p.freeSupport(p.gun)) { name = p.gun.def.two ? 'on the foregrip' : 'free'; sub = `${btn} aim`; }
    const key = name + sub; if (this.c['h' + s] !== key) { this.c['h' + s] = key; const e = this.el['hand' + s]; e.children[0].textContent = name; e.children[1].textContent = sub; }
  }
  frame(dt) {
    const g = this.game, p = g.player, e = this.el; if (!p) return;
    this.hand('L'); this.hand('R');
    for (const z in this.zones) { const r = Math.max(0, p.hp[z] / ZONE_HP[z]), k = p.hp[z] <= 0 ? 'out' : r < .45 ? 'bad' : r < .95 ? 'hit' : ''; if (this.c[z] !== k) { this.c[z] = k; this.zones[z].setAttribute('class', k); } }
    e.blood.style.height = p.blood + '%'; const bleeding = p.bleeding > .15 && p.alive;
    let pr = ''; const hint = p.hint(); const it = p.alive && p.state === 'up' ? p.lookItem() : null;
    if (!p.alive) pr = ''; else if (p.state === 'down') pr = p.conscious ? 'Getting up' : 'Unconscious'; else if (g.talkTarget) pr = g.talkTarget; else if (hint && !p.acts.length && !p.auto) pr = `${hint[0]}  ${hint[1]}${hint[0] === 'F' ? '' : ', or hold R to do it all'}`; else if (it) { const s = !p.hands.R.item ? 'LMB' : !p.hands.L.item ? 'RMB' : null; pr = s ? `Hold ${s}  pick up ${it.name}` : `Hands full (${it.name})`; } else if (bleeding && !p.bandaging) pr = 'H  bandage, you are bleeding'; this.set('prompt', pr); e.prompt.classList.toggle('on', !!pr);
    if (this.tt > 0 && (this.tt -= dt) <= 0) e.toast.classList.remove('on'); if (this.bt > 0 && (this.bt -= dt) <= 0) e.big.classList.remove('on');
    this.flash = Math.max(0, this.flash - dt * 1.5); e.hurt.style.opacity = Math.min(1, this.flash + (p.blood < 70 ? (70 - p.blood) / 70 : 0) + p.pain * .25).toFixed(2);
    e.eyelid.style.opacity = !p.alive ? .35 : !p.conscious ? .93 : 0;
    // A faint dot where the barrel really points
    const m = g.muzzleDot; if (m && g.opt.dot && p.adsV < .6) { e.mark.style.transform = `translate(${m[0]}px,${m[1]}px)`; e.mark.style.opacity = .75; } else e.mark.style.opacity = 0;
  }
}
