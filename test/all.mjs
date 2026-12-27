// Runs every check group, each in its own browser, a few at a time.
import { spawn } from 'node:child_process'; import os from 'node:os'; import { GROUPS } from './checks.mjs'; import { fileURLToPath } from 'node:url';
const run = fileURLToPath(new URL('./run.mjs', import.meta.url)); let bad = 0; const SLOW = ['battle', 'raid', 'hostage', 'homicide', 'tactics', 'optics', 'sights', 'cars', 'kit', 'front1', 'front2'];
const one = g => new Promise(res => { const p = spawn(process.execPath, [run, ...process.argv.slice(2)], { env: { ...process.env, GROUP: g } }); let o = ''; p.stdout.on('data', d => (o += d)); p.stderr.on('data', d => (o += d)); p.on('close', c => { bad += c ? 1 : 0; console.log(`[${g}]\n${o.trim()}\n`); res(); }); });
const left = [...GROUPS].sort((a, b) => SLOW.includes(b) - SLOW.includes(a)); await Promise.all(Array.from({ length: Math.min(5, os.cpus().length) }, async () => { while (left.length) await one(left.shift()); }));
process.exit(bad ? 1 : 0);
