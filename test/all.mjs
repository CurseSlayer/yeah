// Runs every check group at once, each in its own browser.
import { spawn } from 'node:child_process'; import { GROUPS } from './checks.mjs'; import { fileURLToPath } from 'node:url';
const run = fileURLToPath(new URL('./run.mjs', import.meta.url)); let bad = 0;
await Promise.all(GROUPS.map(g => new Promise(res => { const p = spawn(process.execPath, [run, ...process.argv.slice(2)], { env: { ...process.env, GROUP: g } }); let o = ''; p.stdout.on('data', d => (o += d)); p.stderr.on('data', d => (o += d)); p.on('close', c => { bad += c ? 1 : 0; console.log(`[${g}]\n${o.trim()}\n`); res(); }); })));
process.exit(bad ? 1 : 0);
