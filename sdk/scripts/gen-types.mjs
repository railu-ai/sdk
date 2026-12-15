// gen-types.mjs — regenerate the SDK's types from the LOCAL /v1 OpenAPI contract.
//
// Source of truth: the worker's own `openApiDoc(base)` in ../../src/v1.js. We call it,
// write the document to sdk/openapi.json, then run `openapi-typescript` over that file
// to emit sdk/src/generated/schema.ts. Generating from the local spec function (not the
// network) keeps the SDK's types locked to the code that actually serves /v1, so the
// client cannot silently drift from the contract. The generated file IS committed.

import { writeFile } from 'node:fs/promises';
import { spawnSync } from 'node:child_process';
import { fileURLToPath } from 'node:url';
import { dirname, resolve } from 'node:path';
import { openApiDoc } from '../../src/v1.js';

const here = dirname(fileURLToPath(import.meta.url));
const sdkRoot = resolve(here, '..');

const openapiPath = resolve(sdkRoot, 'openapi.json');
const schemaPath = resolve(sdkRoot, 'src/generated/schema.ts');

// Base is documentation-only for typegen (it only affects the `servers` entry and
// info text); the client defaults to this same origin at runtime.
const doc = openApiDoc('https://api.railu.ai');
await writeFile(openapiPath, JSON.stringify(doc, null, 2) + '\n', 'utf8');
console.log(`wrote ${openapiPath}`);

// Programmatic APIs across openapi-typescript majors vary; the CLI is the stable
// contract. Spawn it via npx and fail loudly on a non-zero exit.
const res = spawnSync(
  'npx',
  ['openapi-typescript', openapiPath, '-o', schemaPath],
  { cwd: sdkRoot, stdio: 'inherit' },
);
if (res.status !== 0) {
  console.error('openapi-typescript failed');
  process.exit(res.status ?? 1);
}
console.log(`wrote ${schemaPath}`);
