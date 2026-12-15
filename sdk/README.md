# @railu/sdk

A typed, ergonomic, **zero-runtime-dependency** ESM client for the Railu `/v1`
REST API. Runs on Node 18+, Cloudflare Workers, Deno, and modern browsers (it uses
the platform `fetch`).

The client's public types are **generated from the `/v1` OpenAPI contract**, so the
SDK can't silently drift from the API — a contract change surfaces as a compile
error, not a runtime surprise. A parity test guards that every `/v1` operation has a
matching SDK method.

## Install

```bash
npm i @railu/sdk
```

## Quickstart — a managed buyer (the one-click path)

Declare a standing **campaign** (budget + pacing + targeting) and the managed buying
engine (**Delegate**) discovers across sellers, prices, and buys within budget. No
per-auction loop to write.

```ts
import { Railu } from '@railu/sdk';

// onboard() returns a NEW client already bound to a fresh sandbox token
const buyer = await new Railu().connect.onboard({ role: 'buyer' });

const campaign = await buyer.campaign.create({
  name: 'Q3 CTV prospecting',
  budget: { total: 25000, currency: 'USD', pacing: 'even', daily_cap: 2000 },
  targeting: { formats: ['video'], geo: ['US'], max_cpm: 40 },
});

await buyer.campaign.run(campaign.campaign_id);           // engine paces to budget
const d = await buyer.campaign.delivery(campaign.campaign_id);
console.log(d.committed, d.spend, d.impressions);
```

Prefer to drive each buy yourself? The low-level path is `mediaBuys.create`:

```ts
const products = await buyer.products.list({ formats: ['video'], geo: ['US'] });
const buy = await buyer.mediaBuys.create({ productIds: [products[0].product_id], budget: 25 });
const delivery = await buyer.mediaBuys.delivery(buy.media_buy_id);
```

## Verify what happened (transparency)

Railu is the exchange you don’t have to trust. Hosted Clearing runs a whole deal in one call and returns a
**signed receipt** you (or a counterparty) can verify against our published key.

```ts
const receipt = await buyer.execute({
  deal: { id: 'demo', price_cpm: 12.5 },
  impression: { format: 'video' },
});
// receipt.signature is Ed25519; the fee is itemized on receipt.fee_bps / fee_micro / net_micro.

// Verify it — public endpoint, no auth and no account needed. Tamper any field and `verified` flips to false.
const res = await fetch('https://api.railu.ai/v1/execute/verify', {
  method: 'POST',
  headers: { 'content-type': 'application/json' },
  body: JSON.stringify(receipt),
}).then((r) => r.json());
console.log(res.verified); // true
```

Need the billable truth to the row? `GET /v1/events` exports the exact per-impression ledger (not sampled). Read
the neutrality attestation at `GET /v1/neutrality`. Full guide, with copy-paste calls for every claim:
<https://api.railu.ai/llms-full.txt>.

Prefer to verify **offline**, without trusting our endpoint? `verifyReceipt()` checks the Ed25519 signature locally
against the exchange's published JWKS — no round-trip:

```ts
import { verifyReceipt } from '@railu/sdk';

// Fetches the JWKS once (cached), then verifies locally:
const v = await verifyReceipt(receipt);
console.log(v.verified, v.fresh); // true true  (verified = authentic; fresh = authentic AND unexpired)

// Or fully offline — pass a JWKS you fetched earlier (e.g. from /.well-known/jwks.json):
const v2 = await verifyReceipt(receipt, { jwks });
```

`verified` is true only when the signature is genuine; tamper any field and it flips to false. Accept a receipt as a
**new** clear only when `fresh` is true (an expired-but-authentic receipt is real history, not a current clear). Needs a
runtime with WebCrypto Ed25519 (Node ≥ 20, modern browsers, Workers).

## Client

```ts
new Railu({
  baseUrl?,   // defaults to https://api.railu.ai
  token?,     // omit for anonymous public reads
  fetch?,     // defaults to globalThis.fetch
  timeoutMs?, // defaults to 10000
});
```

## Surface (1:1 with the `/v1` contract)

- **connect** — `register`, `status`, `certify`, `promote`, `onboard` (→ a token-bound client)
- **products** — `list(brief?)`
- **campaign** (managed buying / Delegate) — `create`, `list`, `get`, `run`, `pause`, `delivery`
- **mediaBuys** (raw AdCP buy) — `create`, `delivery`, `pacing`, `impressions`, `list`, `batch`, `update`, `feedback`, `reportConversions`, `incrementality`
- **inventory** (sell-side) — `list`, `create`, `get`, `delete`, `import`
- **seller** — `get`, `set`, `directory`, `mandate`, `setMandate`, `log`, `dealsRespond`
- **buyer** — `mandate`, `setMandate`, `log`
- **property** — `list`, `create`, `delete`, `verify(propertyId?, method?)` (a property that does not verify answers `{ verified: false, reason, hint }`)
- **deals / PMPs** — `create`, `list`, `get`, `lifecycle`, `counter` (a CPM, or any terms: `{ cpm, flight, targetingOverlay, reason }`), `pause`, `resume`, `complete`, `decline`, `delivery`
- **proof** — `measure`, `get`, `report`
- **trust** — `assess`, `report`
- **radar** — `get`, `set`
- **curator** — `candidates`, `publish`, `getAuto`, `setAuto`, `report`
- **creatives** — `sync`, `list`, `formats`, `delete`
- **settlements** — `list`, `get`
- **payouts** — `list`, `create`, `get`, `markPaid`
- **webhooks** — `create`, `list`, `delete`, `deliveries`
- **events** — `list` (incremental confirmation feed)
- **reports** — `get` (seller supply reporting)
- **clears** — `get`, `verify` (the shared notarized clear record; both public)
- **integrations** — `list`, `connect`, `disconnect`, `measured` (measurement/verification vendors)
- **tasks** — `get`, `resolve` · **privacy** — `request` · **diagnostics** — `get`
- **execute**: Hosted Clearing (screen → clear → confirm in one call)
- `health()`, `openapi()`, `neutrality()`
- **iterate**: `products`, `mediaBuys`, `events`, `sellers`, `settlementLines`: async iterators that follow
  `next_cursor` until `has_more` is false (`for await (const p of client.iterate.products()) …`)

Every method is checked in the test suite against the method and path of the contract operation it calls.
Inputs may be camelCase or snake_case; the wire is snake_case.

See [`examples/`](./examples) for runnable end-to-end scripts, and
[api.railu.ai/v1/openapi.json](https://api.railu.ai/v1/openapi.json) for the full contract.

## Errors, resilience, and money safety

- Every non-2xx becomes a thrown **`RailuError { status, code, message, hint?, reason?, details? }`**, where
  `code` is the API's own machine code (`unauthorized`, `qps_exceeded`, …), `hint` says what to do next and
  `details` holds the named fields of the error (for example `remaining_usd`). Every code is listed in
  the contract, [api.railu.ai/v1/openapi.json](https://api.railu.ai/v1/openapi.json). The bearer
  token is never logged, never placed in a URL, and never echoed in an error.
- The client retries **at most once** (~200 ms backoff) on HTTP `429` for **idempotent
  GETs only**. `mediaBuys.create`, `campaign.*`, `payouts.*`, `execute` — every write —
  is **never** auto-retried, so a timeout on a write surfaces to you rather than risking
  a double action.
- A **network/timeout** error propagates as the platform's native `fetch` error (not a
  `RailuError`) — deliberately, so an outage isn't masked. Catch both if you need to.
- `execute` returns HTTP 200 with `cleared: false` on a no-bid / trust block — inspect
  `cleared`, don't rely on the status code.

## Regenerating types (maintainers)

`npm run gen:types` (run in the Railu monorepo where the worker lives) calls the
worker's own `openApiDoc()`, writes the vendored `openapi.json`, and runs
`openapi-typescript` to emit `src/generated/schema.ts`. `test/parity.test.mjs` fails if
a `/v1` operation is added without a matching SDK method.
