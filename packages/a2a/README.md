# @railu/a2a

A2A for a [`@railu/agent`](https://www.npmjs.com/package/@railu/agent): a signed, discoverable agent card + the signed outbound-task transport for the swarm hand-off (escalation). Peers verify every hand-off against the agent's registered key.

```sh
npm install @railu/a2a
```

```ts
import { agentCard, callAgent, verifyTask, escalateOverA2A } from '@railu/a2a';
const card = agentCard(agent, { name: 'My Buyer', url: 'https://buyer.example' });
agent.onEscalate = escalateOverA2A(agent, async (action) => ({ endpoint: 'https://specialist.example/a2a', capability: action }));
```

Apache-2.0.
