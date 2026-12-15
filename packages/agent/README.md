# @railu/agent

The embedded Railu runtime: clear **locally** under a signed, prepaid-reserved mandate and escalate into the network only when you must — in a few lines.

```sh
npm install @railu/agent
```

```ts
import { RailuAgent } from '@railu/agent';
const agent = RailuAgent.buyer({ apiKey });
await agent.connect();
await agent.openMandate({ caps: { max_per_clear_micro: 100_000, total_cap_micro: 500_000 }, fences: { formats: ['video'] }, context: 'run' });
await agent.clear({ seller_principal: 'sell-x', amount_micro: 40_000, format: 'video' }, { confidence: 0.9 });
await agent.flush();
const { settlement } = await agent.close();
```

`clear()` returns `{ cleared }` when it clears locally, or `{ escalated: 'call_specialist' | 'call_authoritative' | 'hold' }`.

## Data-emit hooks (opt-in)

Every runtime can emit structured, consent-gated ground truth (`railu.data.v1`) at each decision point — `clear`, `escalation`, `reconcile`, `settlement`. Off by default; you must pass **both** `emitConsent: true` and an `onData` sink. The sink is best-effort: a throw in it never touches the money path.

```ts
const agent = RailuAgent.buyer({
  apiKey,
  emitConsent: true,
  onData: (rec) => myPipeline.push(rec), // { v:1, kind:'railu.data.v1', type, ts, principal, role, data }
});
```

Records are identical across the TS and Python SDKs (one schema). Full guide: https://api.railu.ai/llms-full.txt. Apache-2.0.
