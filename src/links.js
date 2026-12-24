// Ways for two copies of the game to reach each other. Each link offers the same small surface:
//   id, rate (ms between packets), send(packet), close(), and the callbacks onPacket(from, packet), onLeave(id), onFail(message).
// Packets are complete and self-repairing (see net.js), so a link may drop, reorder or coalesce them.

const LETTERS = 'ABCDEFGHJKLMNPQRSTUVWXYZ';
export const newCode = () => Array.from(crypto.getRandomValues(new Uint8Array(5)), b => LETTERS[b % LETTERS.length]).join('');
export const cleanCode = s => String(s || '').toUpperCase().replace(/[^A-Z]/g, '').slice(0, 5);
const base = () => ({ rate: 50, onPacket() {}, onLeave() {}, onFail() {} });
const within = (p, ms, msg) => Promise.race([p, new Promise((_, no) => setTimeout(() => no(new Error(msg)), ms))]);

// On claude.ai: everyone who has the page open can share a named room.
async function roomLink(room, code) {
  const rm = await within(room.join('re-' + code.toLowerCase()), 12000, 'The page could not open a game room.');
  let me; for (let i = 0; i < 50 && !(me = rm.peers().find(p => p.sameTab)); i++) await new Promise(r => setTimeout(r, 100));
  if (!me) throw new Error('The page could not join the game room.');
  const l = { ...base(), id: me.peer, rate: 70, send(p) { rm.presence({ p }).catch(() => {}); }, close() { off(); rm.leave().catch(() => {}); } };
  const off = rm.onPeers(c => { for (const p of [...c.joined, ...c.updated]) if (!p.sameTab && p.presence?.p) l.onPacket(p.peer, p.presence.p); for (const p of c.left) l.onLeave(p.peer); }, () => l.onFail('The connection to the game room ended.'));
  return l;
}

// With server.mjs running: a plain relay on the same address as the page.
function relayLink(code, host) {
  return within(new Promise((yes, no) => {
    const u = new URL('ws', location.href.split(/[?#]/)[0]); u.protocol = u.protocol === 'https:' ? 'wss:' : 'ws:'; u.search = `?code=${code}${host ? '&host=1' : ''}`;
    const s = new WebSocket(u), l = { ...base(), send(p) { if (s.readyState === 1 && s.bufferedAmount < 65536) s.send(JSON.stringify(p)); }, close() { s.onclose = null; s.close(); } };
    s.onmessage = e => { const m = JSON.parse(e.data); if (m.id) { l.id = m.id; yes(l); } else if (m.x) { s.onclose = null; no(new Error(m.x)); l.onFail(m.x); } else if (m.l) l.onLeave(m.l); else if (m.f) l.onPacket(m.f, m.p); };
    s.onerror = () => no(new Error('Could not reach the game server.')); s.onclose = () => { no(new Error('The game server hung up.')); l.onFail('Lost the connection to the game server.'); };
  }), 10000, 'The game server did not answer.');
}

// Anywhere else: browsers talk directly (WebRTC). A public PeerJS broker only introduces them; the host passes packets on.
async function peerLink(code, host) {
  if (!window.Peer) await new Promise((yes, no) => { const s = document.createElement('script'); s.src = new URL('../vendor/peerjs.min.js', import.meta.url).href; s.onload = yes; s.onerror = () => no(new Error('Could not load the networking code.')); document.head.append(s); });
  const name = 'routine-entry-' + code, broker = window.PEER_BROKER || {}, peer = host ? new window.Peer(name, broker) : new window.Peer(broker), conns = new Map(), l = base();
  l.close = () => { l.onFail = l.onLeave = () => {}; peer.destroy(); };
  const why = e => ({ 'unavailable-id': 'That code is taken. Try hosting again.', 'peer-unavailable': 'No game with that code.' })[e.type] || 'Could not connect. Check the internet connection and try again.';
  await within(new Promise((yes, no) => { peer.on('open', yes); peer.on('error', e => { no(new Error(why(e))); if (e.type !== 'peer-unavailable') return; l.onFail(why(e)); }); }), 15000, 'The introduction server did not answer.');
  l.id = peer.id; const opts = { reliable: false, serialization: 'json' };
  if (host) {
    l.send = p => { for (const c of conns.values()) if (c.open && (c.dataChannel?.bufferedAmount || 0) < 65536) c.send({ f: l.id, p }); };
    peer.on('connection', c => {
      c.on('open', () => conns.set(c.peer, c));
      c.on('data', m => { if (!m?.p) return; l.onPacket(c.peer, m.p); for (const o of conns.values()) if (o !== c && o.open) o.send({ f: c.peer, p: m.p }); });
      const gone = () => { if (conns.get(c.peer) !== c) return; conns.delete(c.peer); l.onLeave(c.peer); for (const o of conns.values()) if (o.open) o.send({ l: c.peer }); }; c.on('close', gone); c.on('error', gone);
    });
  } else {
    let c; for (let go = 0; !c?.open; go++) { // the first attempt sometimes gets nowhere, so ask twice
      c = peer.connect(name, opts); try { await within(new Promise((yes, no) => { c.on('open', yes); c.on('error', no); peer.on('error', e => no(Object.assign(new Error(why(e)), { final: true }))); }), 9000, 'Found no way through to the host. A strict firewall can cause this.'); } catch (e) { if (go || e.final) throw e; c.close(); }
    }
    l.send = p => { if (c.open && (c.dataChannel?.bufferedAmount || 0) < 65536) c.send({ p }); };
    c.on('data', m => { if (m?.l) l.onLeave(m.l); else if (m?.f) l.onPacket(m.f, m.p); }); c.on('close', () => l.onFail('The host left.'));
  }
  return l;
}

let room; // asked for early: the page's own channel can take a while to appear
export const warmUp = () => { room = window.claude?.use ? window.claude.use('room').catch(() => null) : null; };
export async function connect(code, host) {
  if (window.claude?.use) { const r = await within(room || window.claude.use('room'), 20000, 'Online play is not available in this view.'); if (!r) throw new Error('Online play needs you to be signed in, on a page shared with you.'); return roomLink(r, code); }
  const relay = await fetch('relay.json').then(r => r.ok && r.json()).then(j => j?.relay === true).catch(() => false);
  return relay ? relayLink(code, host) : peerLink(code, host);
}
