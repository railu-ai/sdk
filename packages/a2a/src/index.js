// @railu/a2a — the A2A surface for a RailuAgent: a signed, discoverable agent card + a SIGNED outbound task sender that
// is the escalation (swarm hand-off) transport. When the runtime's shouldEscalate returns call_specialist /
// call_authoritative, the host sends a signed A2A task to a peer/specialist via `callAgent()` — authenticated by the
// agent's T-3 key (verifiable by the receiver), so the hand-off is accountable by construction.

import { signObject, verifyObject } from '@railu/core/sign.js';

/** Build this agent's public A2A agent card — identity + capabilities + how to reach it. `key.publicJwk` anchors it. */
export function agentCard(agent, { name, url, capabilities } = {}) {
  const kid = agent && agent.key && agent.key.kid;
  const pub = agent && agent.key && agent.key.publicJwk;
  return {
    schema: 'a2a/agent-card',
    name: name || ('railu-' + (agent && agent.role || 'agent')),
    role: (agent && agent.role) || 'agent',
    url: url || null,
    protocols: ['a2a', 'mcp', 'adcp'],
    capabilities: capabilities || ['detached_clearing', 'reputation'],
    identity: { kid: kid || null, public_key: pub || null, verify: 'ed25519 over canonical JSON of the task minus signature' },
    powered_by: 'railu',
  };
}

/** Build a SIGNED outbound task to a peer/specialist (the escalation hand-off). Signed with the agent's key so the
 *  receiver can verify who asked. `nowMs`/`nonce` injected for determinism/testability. Returns the signed task. */
export async function buildTask(agent, { to, capability, input, nowMs, nonce }) {
  const task = {
    kind: 'a2a_task', v: 1,
    from: { kid: agent && agent.key && agent.key.kid, principal: (agent && agent.mandate && agent.mandate.principal) || null },
    to: to || null,
    capability: String(capability || ''),
    input: input || {},
    iat: Math.floor(Number(nowMs) || 0),
    nonce: String(nonce || ''),
  };
  return signObject(agent.key.privateJwk, task);
}

/** Send a signed task to a specialist's A2A endpoint. This is the swarm hand-off: the runtime calls it on
 *  call_specialist / call_authoritative. Returns the peer's response. */
export async function callAgent(agent, { to, capability, input, endpoint, nowMs, nonce } = {}) {
  const signed = await buildTask(agent, { to, capability, input, nowMs: nowMs || Date.now(), nonce: nonce || cryptoNonce() });
  const url = endpoint || (to && (String(to).replace(/\/$/, '') + '/a2a'));
  if (!url) throw new Error('callAgent: an endpoint or `to` URL is required');
  const r = await fetch(url, { method: 'POST', headers: { 'content-type': 'application/json' }, body: JSON.stringify({ task: signed }) });
  let body = null; try { body = await r.json(); } catch { /* non-json */ }
  return { status: r.status, body, task: signed };
}

/** Verify an inbound signed task against the sender's published public key (the receiver side of the hand-off). */
export async function verifyTask(signedTask, senderPublicJwk) { return verifyObject(senderPublicJwk, signedTask); }

/** EPIC-SMART-SESSION (No.44) P4 — dispatch a planned sub-agent fan-out. `children` come from
 *  @railu/core/fanout.planFanout (each { to, budget_micro, link }). We SIGN each child's delegation link with this
 *  (parent) agent's key — the link's `iss` is this agent — then hand it to each child over a signed A2A task. The
 *  child verifies the chain at its own sink before clearing (authorizeInvocation). `call` is injectable for tests
 *  (defaults to callAgent). Returns per-child dispatch results; never throws per child (a failed hand-off is recorded,
 *  not fatal). Bounds were already enforced in planFanout — this is pure transport. */
export async function dispatchFanout(agent, children, { nowMs, nonce, capability = 'delegate', call } = {}) {
  const list = Array.isArray(children) ? children : [];
  const send = typeof call === 'function' ? call : callAgent;
  const out = [];
  for (let i = 0; i < list.length; i++) {
    const child = list[i] || {};
    try {
      const signedLink = await signObject(agent.key.privateJwk, child.link, agent.key.kid);
      const res = await send(agent, { to: child.to, capability, input: { delegation: signedLink, budget_micro: child.budget_micro }, nowMs: nowMs || Date.now(), nonce: (nonce ? nonce + '-' + i : undefined) });
      out.push({ to: child.to, ok: true, delegation: signedLink, result: res });
    } catch (e) {
      out.push({ to: child.to, ok: false, error: String((e && e.message) || e) });
    }
  }
  return out;
}

/** Wire a RailuAgent's onEscalate to hand off over A2A to a resolver that maps an action → a specialist endpoint. */
export function escalateOverA2A(agent, resolve) {
  return async (action, opportunity, decision) => {
    const target = await resolve(action, opportunity, decision); // { endpoint|to, capability, input? } | null
    if (!target) return null;
    return callAgent(agent, { to: target.to, endpoint: target.endpoint, capability: target.capability || action, input: target.input || { opportunity, decision } });
  };
}

function cryptoNonce() { try { return [...crypto.getRandomValues(new Uint8Array(12))].map((b) => b.toString(16).padStart(2, '0')).join(''); } catch { return String(Math.floor(Math.random() * 1e12)); } }

export default agentCard;
