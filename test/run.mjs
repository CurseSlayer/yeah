// Boots the real game in headless Chromium and checks that bodies, hands, guns and rounds behave.
// Usage: node test/run.mjs [outDir-for-screenshots]
import http from 'node:http'; import fs from 'node:fs'; import path from 'node:path'; import { createRequire } from 'node:module'; import { fileURLToPath } from 'node:url';
const require = createRequire(import.meta.url), { chromium, devices } = require('playwright'), root = path.join(path.dirname(fileURLToPath(import.meta.url)), '..'), out = process.argv[2];
const T = { '.html': 'text/html', '.js': 'text/javascript', '.mjs': 'text/javascript', '.css': 'text/css' };
const srv = http.createServer((q, s) => { const f = path.join(root, decodeURIComponent(q.url.split('?')[0]).replace(/\/$/, '/index.html')); fs.readFile(f, (e, d) => { s.writeHead(e ? 404 : 200, { 'content-type': T[path.extname(f)] || 'application/octet-stream' }); s.end(d); }); }).listen(0);
const b = await chromium.launch({ args: ['--use-gl=angle', '--use-angle=swiftshader', '--enable-unsafe-swiftshader', '--ignore-gpu-blocklist'] }), PHONE = process.env.PHONE || (/^touch/.test(process.env.GROUP) ? 'Pixel 7 landscape' : ''), pg = await b.newPage(PHONE ? devices[PHONE] : { viewport: { width: 1280, height: 720 } }), errs = [];
pg.on('pageerror', e => errs.push(e.stack)); pg.on('console', m => m.type() === 'error' && !/ERR_|Failed to load/.test(m.text()) && errs.push(m.text()));
pg.on('pageerror', e => { if (!started) { console.log('FAIL did not start\n' + e.message + '\n' + e.stack); process.exit(1); } }); let started = false;
await pg.goto(`http://localhost:${srv.address().port}/`, { timeout: 120000 }); await pg.waitForFunction(() => window.game?.lastF !== undefined || document.getElementById('load')?.textContent.length > 40, null, { timeout: 120000 }).catch(async e => { console.log('FAIL did not start', errs, await pg.textContent('#load').catch(() => '')); process.exit(1); });
started = true;
export const shot = async n => { if (out) { await pg.evaluate(() => game.draw(1 / 60)); await pg.screenshot({ path: path.join(out, n + '.png') }); } };
// Freeze the live loop; tests advance time by hand
await pg.evaluate(() => { game.renderer.setAnimationLoop(null); window.run = (s, cb) => { for (let i = 0; i < s * 60; i++) { game.update(1 / 60); game.fx.frame(1 / 60); cb?.(i); } }; window.start = (mode, side = 0, gun = 'rifle') => { Object.assign(game.opt, { mode, side, gun, gore: 2 }); game.score = [0, 0]; game.roundN = 1; game.report = { kills: 0, arrests: 0, shots: 0, hits: 0, wrong: 0, goals: 0 }; game.newRound(mode); game.phase = 'play'; document.getElementById('menu').hidden = true; document.getElementById('hud').hidden = false; game.update(0); }; });
let bad = 0; const ok = (n, c, x) => { if (!c) bad++; console.log((c ? 'pass ' : 'FAIL ') + n + (x !== undefined ? '  ' + JSON.stringify(x) : '')); };
export { pg, ok };
await (await import(process.env.SCRIPT ? path.resolve(process.env.SCRIPT) : './checks.mjs')).default({ pg, ok, shot, group: process.env.GROUP });
ok('no page errors', !errs.length, errs.slice(0, 4)); await b.close(); srv.close(); process.exit(bad ? 1 : 0);
