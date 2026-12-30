// Every starter, made with `create-railu-app` into an empty folder, passes its own tests against `railu listen` plus
// `railu trigger`, on the local test env (the real worker in process on a port: test/lib/local-api.mjs). The CLI runs
// from this checkout (RAILU_CLI) and @railu/sdk from ../sdk, as `npm install` would give them. Repository only: this
// file is not published.
import { test, before, after } from 'node:test';
import assert from 'node:assert/strict';
import { spawn } from 'node:child_process';
import { mkdtempSync, mkdirSync, symlinkSync, existsSync, readFileSync } from 'node:fs';
import { join, resolve, dirname } from 'node:path';
import { tmpdir } from 'node:os';
import { fileURLToPath } from 'node:url';
import { TEMPLATES } from '../scaffold.mjs';
import { startLocalApi } from '../../test/lib/local-api.mjs';

const HERE = dirname(fileURLToPath(import.meta.url)), PKG = resolve(HERE, '..'), ROOT = resolve(PKG, '..');
const CLI = join(ROOT, 'cli', 'bin', 'railu.mjs');
let L;
before(async () => { L = await startLocalApi(); });
after(async () => { await L.close(); });

const run = (cmd, args, opts) => new Promise((r) => { const ch = spawn(cmd, args, { ...opts, stdio: ['ignore', 'pipe', 'pipe'] }); let out = ''; ch.stdout.on('data', (d) => { out += d; }); ch.stderr.on('data', (d) => { out += d; }); const t = setTimeout(() => ch.kill(), 120000); ch.on('exit', (code) => { clearTimeout(t); r({ code, out }); }); });

for (const t of TEMPLATES) {
  test(t + ': made by create-railu-app, its own tests pass against railu listen + railu trigger', async () => {
    const dir = join(mkdtempSync(join(tmpdir(), 'railu-starter-')), 'my-' + t);
    const mk = await run(process.execPath, [join(PKG, 'index.mjs'), 'my-' + t, '--template', t, '--dir', dir], { cwd: tmpdir() });
    assert.equal(mk.code, 0, mk.out);
    for (const f of ['app.mjs', 'receiver.mjs', 'test/app.test.mjs', 'test/sandbox.mjs', 'AGENTS.md', 'CLAUDE.md', 'package.json', '.env.example', 'README.md']) assert.ok(existsSync(join(dir, f)), t + ' has ' + f);
    { const pj = JSON.parse(readFileSync(join(dir, 'package.json'), 'utf8')); assert.equal(pj.dependencies['@railu/sdk'], '^0.5.0'); assert.equal(pj.devDependencies['@railu/cli'], '^0.3.0'); } /* from npm since 30 Dec 2026 */
    mkdirSync(join(dir, 'node_modules', '@railu'), { recursive: true }); symlinkSync(join(ROOT, 'sdk'), join(dir, 'node_modules', '@railu', 'sdk')); // `npm install`, offline
    const app = await L.newApp({ name: 'Starter ' + t });
    const r = await run(process.execPath, ['--test', 'test/*.test.mjs'], { cwd: dir, env: { ...Object.fromEntries(Object.entries(process.env).filter(([k]) => k !== 'NODE_TEST_CONTEXT')), RAILU_BASE: L.BASE, RAILU_APP_ID: app.app_id, RAILU_APP_SECRET: app.client_secret, RAILU_CLI: CLI, NO_COLOR: '1' } });
    assert.equal(r.code, 0, t + ' tests failed:\n' + r.out.slice(-3000));
    assert.match(r.out, /# skipped 0/, 'the sandbox tests ran (none skipped)');
    assert.match(r.out, /# fail 0/);
  });
}
