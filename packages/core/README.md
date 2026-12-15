# @railu/core

Pure, zero-dependency, **isomorphic** cores for the Railu execution layer — the same code Railu runs at the edge, shippable into any agent. Agent identity (RFC 9421 Ed25519), detached-clearing (mandate / clear / escalation / reserve), and canonical-JSON signing. Cross-language conformant with `railu-core` (Python).

```sh
npm install @railu/core
```

```js
import { signObject, verifyObject, generateAgentKey } from '@railu/core/sign.js';
import { buildClearMandate, decideLocalClear, shouldEscalate, allocateClear } from '@railu/core/clearing.js';
```

Most apps use [`@railu/agent`](https://www.npmjs.com/package/@railu/agent) instead of calling the cores directly. Apache-2.0.
