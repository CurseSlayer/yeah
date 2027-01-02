// The spawn menu: everything in the game, one click away, plus undo, clean-up and a few rules to bend.
import { V, Q, STATIC, PROP, HULL, charBit, rand } from './physics.js';
import { Item, GUNS, LONG, SIDE, HAND, BALLS } from './items.js';
import { JUNK } from './props.js';
import { MED, MED_KEYS } from './health.js';
import { icon } from './icons.js';
import { ARMOR } from './armor.js';
import { ATT, SLOTS, SLOT_NAME } from './attach.js';

const $ = id => document.getElementById(id);
export const NPCS = { dummy: 'Dummy', enemy: 'Enemy', friend: 'Friend', civilian: 'Civilian', heavy: 'Armoured enemy', big: 'Big dummy', small: 'Small dummy', corpse: 'Body' };
const guns = l => l.map(k => ['gun', k, GUNS[k].short, GUNS[k].blurb]);
const parts = SLOTS.flatMap(s => ATT[s].map((a, i) => ['att', `${s}:${i}`, a.name, `${SLOT_NAME[s]}. ${a.does}`]).slice(1));
export const SHELVES = {
  Props: Object.entries(JUNK).map(([k, n]) => ['junk', k, n, 'Drag it, throw it, stand on it']),
  Rifles: guns(LONG), Pistols: guns(SIDE), Attachments: parts, Armour: Object.entries(ARMOR).map(([k, a]) => ['armor', k, a.name, `${a.does}. Takes ${a.hits} hits, weighs ${a.kg} kg. Pick it up to wear it`]), 'Tools and blades': [...guns(['beam']), ...guns(HAND)],
  People: Object.entries(NPCS).map(([k, n]) => ['npc', k, n, { dummy: 'Stands there and takes it', enemy: 'Armed, and after you', friend: 'Armed, and on your side', civilian: 'Unarmed bystander', heavy: 'Two metres of plate and a big gun', big: 'Tall and heavy: hard to knock over', small: 'Short and light: flies further', corpse: 'Already dead' }[k]]),
  Medical: MED_KEYS.map(k => ['med', k, MED[k].name, MED[k].does]),
  'Balls and bangs': [...Object.entries(BALLS).map(([k, b]) => ['ball', k, b.name[0].toUpperCase() + b.name.slice(1), 'Kick, throw or dunk it']), ['nade', 'frag', 'Frag grenade', 'Throw it and get away'], ['nade', 'smoke', 'Smoke grenade', 'Nobody sees through it, you included'], ['nade', 'petrol', 'Petrol bottle', 'Breaks where it lands, and everything there burns'], ['junk', 'fuel', 'Fuel barrel', 'Shoot it from far off']],
};
const LIFT = { crate: .33, barrel: .46, fuel: .46, chair: .46, table: .38, sofa: .36, fridge: .82, ramp: .42, slab: .27, bath: .32 };

export class SpawnMenu {
  constructor(game) {
    this.game = game; this.made = []; this.el = $('spawn'); this.shelf = 'Props';
    $('shelves').replaceChildren(...Object.keys(SHELVES).map(n => { const b = document.createElement('button'); b.type = 'button'; b.textContent = n; b.dataset.shelf = n; b.addEventListener('click', () => this.show(n)); return b; }));
    $('undo').addEventListener('click', () => this.undo()); $('clean').addEventListener('click', () => this.clean());
    for (const k of ['god', 'ammo', 'slow', 'lowg']) $(k).addEventListener('change', () => this.rules()); $('wind').addEventListener('input', () => this.rules(true));
  }
  open(on) {
    const g = this.game; if (!!this.on === on || on && (g.mode !== 'yard' || !g.player)) return; this.on = on; this.el.hidden = !on; if (on) { const p = g.player, h = g.phys.cast(p.eye, p.fwd, 9, STATIC | PROP); this.spot = V().copy(p.eye).addScaledVector(p.fwd, h ? h.t : 5); this.n = h?.n || V(0, 1, 0); this.show(this.shelf); for (const e of document.querySelectorAll('#rules label')) e.hidden = !!g.net; }
    g.cursor(on); this.t = g.time;
  }
  show(n) {
    this.shelf = n; for (const b of $('shelves').children) b.setAttribute('aria-pressed', b.dataset.shelf === n);
    $('goods').replaceChildren(...SHELVES[n].map(([kind, type, name, tip]) => { const b = document.createElement('button'), i = new Image(160, 112), t = document.createElement('span'); b.type = 'button'; b.title = tip; b.dataset.kind = kind; b.dataset.type = type; i.alt = ''; i.src = icon(this.game, kind, type); t.textContent = name; b.append(i, t); b.addEventListener('click', () => this.spawn(kind, type)); b.addEventListener('pointerenter', () => { $('tip').textContent = tip; }); return b; }));
  }
  spawn(kind, type) {
    const g = this.game, p = g.player; if (!p) return; const at = this.spot.clone();
    if (kind === 'att') { const [s, v] = type.split(':'), g0 = p.gun, ok = g0 && p.tune(s, +v), i = SLOTS.indexOf(s); if (ok) g.audio.at('magin', p.eye, .7); $('tip').textContent = !g0 ? 'Hold a gun first' : ok ? `${ATT[s][+v].name} ${g0.att[i] === +v ? 'on' : 'off'} your ${g0.def.short}` : `That does not fit the ${g0.def.short}`; return; }
    if (kind === 'npc') { if (g.net && !g.net.host) g.net.ev('npc', type, +at.x.toFixed(2), +at.z.toFixed(2)); else { const c = g.npc(type, at.x, at.z); if (c) this.made.push(c); } }
    else {
      const mine = [...g.items].filter(i => i.spawned); if (mine.length > 70) mine[0].dispose(); at.addScaledVector(this.n, .25); const y = LIFT[type] || .2; at.y = Math.max(at.y, y + .06) + (this.n.y > .5 ? Math.max(0, y - .2) : 0); // stack on whatever is already there, rather than inside it
      for (let i = 0, full = true; full && i < 9; i++) { full = false; g.phys.overlap(at, Math.max(.12, y * .85), PROP, () => { full = true; }); if (full) at.y += .4; }
      const it = new Item(g, kind, type, at.add({ x: rand(-.06, .06), y: 0, z: rand(-.06, .06) }), kind === 'junk' ? Q().setFromAxisAngle(V(0, 1, 0), p.yaw) : kind === 'gun' ? Q().setFromAxisAngle(V(0, 0, 1), Math.PI / 2) : undefined); it.spawned = true; this.made.push(it);
      if (kind === 'gun') { const d = GUNS[type]; if (d.mag) (p.spare[type] ||= []).push(...Array(d.mags).fill(d.cap)); else if (d.round) p.loose[type] = (p.loose[type] || 0) + d.loose; }
    }
    g.audio.at('ui', p.eye, .8); $('tip').textContent = `${kind === 'npc' ? NPCS[type] : kind === 'junk' ? JUNK[type] : GUNS[type]?.short || MED[type]?.name || ARMOR[type]?.name || type} added. ${g.touch.on ? 'Undo last' : 'Z'} takes it back`;
  }
  undo() { const g = this.game; let o; while ((o = this.made.pop())) { if (o instanceof Item ? !o.dead : g.chars.includes(o)) break; } if (!o) return g.hud.toast('Nothing to take back'); if (o instanceof Item) { if (g.net && !g.net.claim(o)) return; o.dispose(); } else g.remove(o); g.audio.at('ui', g.player?.eye || g.cam.position, .7); g.hud.toast('Taken back'); }
  clean() { const g = this.game; for (const o of this.made) if (o instanceof Item) { if (!o.dead && (!g.net || g.net.claim(o))) o.dispose(); } else if (g.chars.includes(o)) g.remove(o); this.made.length = 0; for (const i of [...g.items]) if ((i.kind === 'mag' || i.kind === 'shell') && !i.holder && (!g.net || i.own === g.net.n)) i.dispose(); g.fx.clear(); $('tip').textContent = 'All cleaned up'; }
  rules(blow) { const g = this.game, w = $('wind'); if (!blow) w.value = Math.round(g.air.speed); else if (!g.net && g.mode === 'yard') g.air.set(g.air.T, +w.value, g.air.dir); w.disabled = !!g.net; const solo = !g.net && g.mode === 'yard', on = k => solo && $(k).checked; if (g.player) g.player.immortal = on('god'); g.endless = on('ammo'); if (solo && $('slow').checked !== g.cine.mode > 0) g.cine.set($('slow').checked ? 1 : 0); g.setGravity(on('lowg') ? 1.9 : 9.81); }
}
