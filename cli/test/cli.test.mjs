// The CLI's own pieces (Epic 170 P2): argument parsing, the config file, and the help naming every command. The whole
// loop (login, listen, trigger, tail, replay, mcp) is walked end to end by rig/builder-agent-walk.mjs.
import { test } from 'node:test';
import assert from 'node:assert/strict';
import { mkdtempSync, statSync } from 'node:fs';
import { join } from 'node:path';
import { tmpdir } from 'node:os';
import { parseArgs, HELP, main } from '../src/cli.mjs';
import { readConfig, writeConfig, credential, baseUrl } from '../src/config.mjs';

test('arguments: positionals, --k v, --k=v, booleans', () => {
  assert.deepEqual(parseArgs(['trigger', 'deal.accepted', '--app', 'app_0123456789ab', '--data={"a":1}', '--json']), { _: ['trigger', 'deal.accepted'], app: 'app_0123456789ab', data: '{"a":1}', json: true });
  assert.deepEqual(parseArgs(['listen', '--forward', 'http://localhost:3000/x', '--once']), { _: ['listen'], forward: 'http://localhost:3000/x', once: true });
  assert.deepEqual(parseArgs(['listen', '--demo', '--forward', 'http://localhost:3000/x']), { _: ['listen'], demo: true, forward: 'http://localhost:3000/x' }, '--demo takes no value');
});
test('the config is owner-only and the environment wins', () => {
  const env = { RAILU_CONFIG: join(mkdtempSync(join(tmpdir(), 'railu-cli-')), 'c.json') };
  writeConfig({ account_key: 'rl_acct_' + 'a'.repeat(32), base: 'http://127.0.0.1:1' }, env);
  assert.equal(statSync(env.RAILU_CONFIG).mode & 0o077, 0);
  assert.equal(credential(env), 'rl_acct_' + 'a'.repeat(32));
  assert.equal(credential({ ...env, RAILU_APP_SECRET: 'rl_appsec_x' }), 'rl_appsec_x');
  assert.equal(baseUrl(env, readConfig(env)), 'http://127.0.0.1:1');
});
test('help names every command; an unknown one fails', async () => {
  for (const c of ['login', 'apps', 'listen --forward', 'trigger', 'events tail', 'replay --from', 'mcp']) assert.ok(HELP.includes('railu ' + c), c);
  assert.ok(HELP.includes('--demo'));
  for (const c of []) assert.ok(HELP.includes('railu ' + c), c);
  const err = []; const code = await main(['teleport'], { out: () => {}, err: (s) => err.push(s), env: { RAILU_CONFIG: '/nonexistent/c.json' } });
  assert.equal(code, 1); assert.match(err.join('\n'), /Unknown command/);
});
