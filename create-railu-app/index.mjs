#!/usr/bin/env node
// create-railu-app: start a Railu app from a starter in one command, with the brief a coding agent needs.
//   npm exec --package=https://build.railu.dev/kits/create-railu-app.tgz -- create-railu-app my-app --template pace-watch
//     (pace-watch, slack-alert, reconcile-csv; add --app app_0123456789ab to fill in your app; npx create-railu-app at launch)
// Thin I/O over the pure planner in scaffold.mjs. Zero dependencies of its own.
import { mkdir, writeFile, readdir, readFile } from 'node:fs/promises';
import { existsSync, statSync, readdirSync } from 'node:fs';
import { join, dirname, relative } from 'node:path';
import { fileURLToPath } from 'node:url';
import { createInterface } from 'node:readline/promises';
import { buildPlan, STARTERS, TEMPLATES, SHARED } from './scaffold.mjs';

const HERE = dirname(fileURLToPath(import.meta.url));
const argv = process.argv.slice(2);
const flag = (f) => { const i = argv.indexOf(f); return i >= 0 ? argv[i + 1] : undefined; };
if (argv.includes('--help') || argv.includes('-h')) {
  console.log('Usage: create-railu-app [name] --template ' + TEMPLATES.join('|') + ' [--app app_...] [--dir path] [--force]\n');
  for (const t of TEMPLATES) console.log('  ' + t.padEnd(14) + ' ' + STARTERS[t].what);
  process.exit(0);
}
let name = argv.find((a, i) => !a.startsWith('-') && !['--template', '-t', '--app', '--dir'].includes(argv[i - 1]));
let template = flag('--template') || flag('-t');
const appId = flag('--app'), force = argv.includes('--force');
if (template && !TEMPLATES.includes(template)) { console.error('x Unknown starter ' + template + '. Pick one of: ' + TEMPLATES.join(', ')); process.exit(1); }
if ((!name || !template) && process.stdin.isTTY) {
  const rl = createInterface({ input: process.stdin, output: process.stdout });
  if (!template) { TEMPLATES.forEach((t, i) => console.log('  ' + (i + 1) + '. ' + t + ': ' + STARTERS[t].title)); const a = (await rl.question('Starter [1-' + TEMPLATES.length + '] (1): ')).trim(); template = TEMPLATES[(Number(a) || 1) - 1] || TEMPLATES[0]; }
  if (!name) name = (await rl.question('Project name (my-railu-' + template + '): ')).trim() || undefined;
  rl.close();
}
const read = (dir) => { const out = {}; const walk = (d) => { for (const f of readdirSync(d)) { const p = join(d, f); if (statSync(p).isDirectory()) walk(p); else out[relative(dir, p)] = null; } }; walk(dir); return out; };
const sources = { shared: {} };
for (const t of TEMPLATES) { const d = join(HERE, 'templates', t); sources[t] = read(d); for (const k of Object.keys(sources[t])) sources[t][k] = await readFile(join(d, k), 'utf8'); }
for (const k of SHARED) sources.shared[k] = await readFile(join(HERE, 'shared', k), 'utf8');
const plan = buildPlan({ name, template, appId, sources });
const dir = flag('--dir') || join(process.cwd(), plan.name);
if (existsSync(dir) && (await readdir(dir)).length && !force) { console.error('x ' + dir + ' exists and is not empty. Use --force to write over it.'); process.exit(1); }
for (const [rel, body] of Object.entries(plan.files)) { await mkdir(dirname(join(dir, rel)), { recursive: true }); await writeFile(join(dir, rel), body); }
console.log('Made ' + STARTERS[plan.template].title + ' in ' + dir + ' (' + Object.keys(plan.files).length + ' files).\n\n  cd ' + relative(process.cwd(), dir) + '\n  npm install\n  cp .env.example .env\n  npx railu listen --forward http://localhost:3000/webhooks\n  npm start\n\nYour coding agent: point it at AGENTS.md (Claude Code reads CLAUDE.md).');
