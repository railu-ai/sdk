// The planner: three starters, every file a project gets, the brief for coding agents with every one of Railu's rules,
// and rules.json in step with the one list in src/builder-insight.js.
import { test } from 'node:test';
import assert from 'node:assert/strict';
import { readFileSync } from 'node:fs';
import { buildPlan, agentBrief, STARTERS, TEMPLATES } from '../scaffold.mjs';
import { rulesJson } from '../gen-rules.mjs';
import { BUILDER_RULES } from '../../src/builder-insight.js';
import { EVENT_CATALOG } from '../../src/v1-events.js';
import { APP_GRANT_SCOPES } from '../../src/app-grants.js';

test('rules.json is what gen-rules.mjs writes from the one list', () => {
  assert.equal(readFileSync(new URL('../rules.json', import.meta.url), 'utf8'), rulesJson(), 'run node create-railu-app/gen-rules.mjs');
});

test('three starters; each brief carries every rule, its scopes and real event types', () => {
  assert.deepEqual(TEMPLATES, ['pace-watch', 'slack-alert', 'reconcile-csv']);
  for (const t of TEMPLATES) {
    for (const who of ['AGENTS.md', 'CLAUDE.md']) { const b = agentBrief(t, who); for (const r of BUILDER_RULES) assert.ok(b.includes(r.rule), t + ' ' + who + ' lacks: ' + r.rule); assert.match(b, /railu listen --forward/); assert.match(b, /railu trigger/); }
    for (const e of STARTERS[t].events) assert.ok(EVENT_CATALOG[e], t + ': ' + e + ' is an event type');
    for (const s of STARTERS[t].scopes) assert.ok(APP_GRANT_SCOPES.includes(s), t + ': ' + s + ' is a read scope');
  }
  for (const r of ['verify', 'cursors', 'ordering', 'side', 'sandbox', 'readonly']) assert.ok(BUILDER_RULES.find((x) => x.id === r), r);
});

test('a plan: the starter’s files, the shared ones, and the generated ones; never a secret', () => {
  const p = buildPlan({ name: 'My Pace App!', template: 'slack-alert', appId: 'app_0123456789ab', sources: { 'slack-alert': { 'app.mjs': '// x' }, shared: { 'receiver.mjs': '// r', 'test/sandbox.mjs': '// s' } } });
  assert.equal(p.name, 'my-pace-app');
  assert.deepEqual(Object.keys(p.files).sort(), ['.env.example', '.gitignore', 'AGENTS.md', 'CLAUDE.md', 'README.md', 'app.mjs', 'package.json', 'receiver.mjs', 'test/sandbox.mjs']);
  assert.match(p.files['.env.example'], /RAILU_APP_ID=app_0123456789ab/); assert.match(p.files['.gitignore'], /^\.env$/m);
  assert.equal(buildPlan({ template: 'nope', sources: {} }).template, 'pace-watch');
});
