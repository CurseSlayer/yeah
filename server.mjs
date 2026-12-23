// Serves the game and passes packets between players in the same room. It never looks inside them.
//   npm install && npm start        then open http://localhost:8000 (PORT changes the port)
import http from 'node:http'; import fs from 'node:fs'; import path from 'node:path'; import { fileURLToPath } from 'node:url'; import { randomBytes } from 'node:crypto'; import { WebSocketServer } from 'ws';

const root = path.dirname(fileURLToPath(import.meta.url)), PUBLIC = /^\/(index\.html|style\.css|(src|vendor|sounds)\/[\w.-]+)$/;
const TYPES = { '.html': 'text/html; charset=utf-8', '.css': 'text/css', '.js': 'text/javascript', '.mjs': 'text/javascript', '.json': 'application/json', '.txt': 'text/plain', '.mp3': 'audio/mpeg' };
const server = http.createServer((q, s) => {
  let p; try { p = decodeURIComponent(q.url.split('?')[0]); } catch { p = ''; } if (p === '/') p = '/index.html';
  if (p === '/relay.json') { s.writeHead(200, { 'content-type': 'application/json' }); return s.end('{"relay":true}'); }
  if (!PUBLIC.test(p)) { s.writeHead(404); return s.end('Not found'); }
  fs.readFile(path.join(root, p), (e, d) => { s.writeHead(e ? 404 : 200, { 'content-type': TYPES[path.extname(p)] || 'application/octet-stream', 'cache-control': 'no-cache' }); s.end(e ? 'Not found' : d); });
});

const rooms = new Map(), MAX_PLAYERS = 8, MAX_ROOMS = 200, wss = new WebSocketServer({ noServer: true, maxPayload: 16384 });
server.on('upgrade', (q, sock, head) => { if (q.url.split('?')[0] !== '/ws') return sock.destroy(); wss.handleUpgrade(q, sock, head, ws => join(ws, new URL(q.url, 'http://x').searchParams)); });
function join(ws, q) {
  const code = q.get('code') || '', host = q.get('host') === '1', no = x => { ws.send(JSON.stringify({ x })); ws.close(); }; let room = rooms.get(code); ws.on('error', () => {});
  if (!/^[A-Z]{5}$/.test(code)) return no('That is not a game code.'); if (host && room) return no('That code is taken. Try hosting again.'); if (!host && !room) return no('No game with that code.');
  if (host) { if (rooms.size >= MAX_ROOMS) return no('The server is full.'); rooms.set(code, room = new Set()); } if (room.size >= MAX_PLAYERS) return no('That game is full.');
  const id = randomBytes(6).toString('hex'); room.add(ws); let budget = 60, last = Date.now(); ws.alive = true; ws.on('pong', () => { ws.alive = true; }); ws.send(JSON.stringify({ id }));
  const tell = s => { for (const o of room) if (o !== ws && o.readyState === 1 && o.bufferedAmount < 262144) o.send(s); };
  ws.on('message', (d, binary) => { const now = Date.now(); budget = Math.min(60, budget + (now - last) * .04); last = now; if (binary || budget < 1) return; budget--; let m; try { m = JSON.parse(d); } catch { return; } tell(JSON.stringify({ f: id, p: m })); });
  ws.on('close', () => { room.delete(ws); tell(JSON.stringify({ l: id })); if (host) { rooms.delete(code); for (const o of room) o.close(); } });
}
setInterval(() => { for (const ws of wss.clients) { if (!ws.alive) ws.terminate(); else { ws.alive = false; ws.ping(); } } }, 20000).unref();
server.listen(process.env.PORT || 8000, () => console.log(`Routine Entry on http://localhost:${server.address().port}`));
