// fanout.js — @railu/core. EPIC-SMART-SESSION-AND-PORTABLE-AUTHORITY (No.44) P4: sub-agent fan-out — a parent spawns
// N children, each carrying an ATTENUATED sliver of the parent's authority chain (delegation.js), each bounded and
// re-checked at the sink. The literal "swarm of tiny agents". PURE + total: this is the deterministic brain; the actual
// dispatch is a signed A2A task (@railu/a2a dispatchFanout), and the sink re-verifies each child's chain with
// delegation.authorizeInvocation before any money moves.
//
// HARD BOUNDS IN CODE (security rubric A9 — bounds are code constants, never prompt text):
//   • max_children   — cap on fan width per parent.
//   • max_depth      — inherited from the parent link; delegate() already enforces deepen-by-one ≤ max_depth.
//   • aggregate budget — Σ child budgets ≤ the prepaid-lease ceiling (and ≤ the parent's total_cap). The lease is the
//                        real backstop: even a revoked-but-not-yet-propagated child can't exceed it (drain-proof).
//   • max_wall_ms    — a deadline the host enforces (AbortSignal); carried here so the plan records it.

import { delegate } from './delegation.js';

export const FANOUT_DEFAULTS = Object.freeze({ max_children: 8, max_wall_ms: 30_000 });

const toMicro = (v) => { const n = Number(v); return Number.isFinite(n) && n >= 0 ? Math.floor(n) : null; };
const isObj = (v) => v && typeof v === 'object' && !Array.isArray(v);

/**
 * PURE + total. The P4.1 activation decision: fan-out is GLOBALLY ENABLED but DORMANT per agent until it opts in
 * (asks via use_capability or accepts an offer). The env flag is only an operator EMERGENCY BRAKE ('off' = disabled
 * everywhere). Returns { engage, reason }:
 *   - no delegation chain present      → { engage:false, reason:'no_delegation' }  (single-mandate path, silent)
 *   - env brake pulled ('off')         → { engage:false, reason:'globally_disabled' } (operator killed it, silent-ignore)
 *   - principal not opted in           → { engage:false, reason:'not_opted_in' }   (teach: tell them how to opt in)
 *   - opted in + chain + not braked    → { engage:true }
 * @param {{envFlag?:string, optedIn?:boolean, hasDelegation?:boolean}} o
 */
export function fanoutActivationDecision(o) {
  const a = isObj(o) ? o : {};
  if (!a.hasDelegation) return { engage: false, reason: 'no_delegation' };
  if (String(a.envFlag == null ? '' : a.envFlag) === 'off') return { engage: false, reason: 'globally_disabled' };
  if (!a.optedIn) return { engage: false, reason: 'not_opted_in' };
  return { engage: true };
}

/** Σ of the children's total-cap slivers (their aggregate authority). PURE. */
export function aggregateMicro(children) {
  if (!Array.isArray(children)) return 0;
  let s = 0;
  for (const c of children) { const v = toMicro(c && c.budget_micro != null ? c.budget_micro : (c && c.link && c.link.caps && c.link.caps.total_cap_micro)); if (v != null) s += v; }
  return s;
}

/**
 * PURE + total. Plan a fan-out: narrow the parent link into N child delegations, enforcing every hard bound. Returns
 * { ok:true, children:[{ to, budget_micro, link }], total_micro, bounds } or { ok:false, reason, rejected? }. The child
 * `link`s are UNSIGNED claims (the parent agent signs each with its key before dispatch). Aggregate ≤ lease is enforced
 * here so a mis-attenuated child can never breach the ceiling.
 * @param {object} parentLink  a delegation link the parent HOLDS (its aud == the parent agent)
 * @param {Array<{to,budget_micro,attenuate?,context,nonce,ttlMs}>} requests
 * @param {{maxChildren?, leaseRemainingMicro, maxWallMs?, nowMs}} bounds
 */
export function planFanout(parentLink, requests, bounds) {
  const p = isObj(parentLink) ? parentLink : {};
  const b = isObj(bounds) ? bounds : {};
  const reqs = Array.isArray(requests) ? requests : [];
  const maxChildren = Number.isFinite(Number(b.maxChildren)) ? Math.max(1, Math.floor(Number(b.maxChildren))) : FANOUT_DEFAULTS.max_children;
  const maxWallMs = Number.isFinite(Number(b.maxWallMs)) ? Math.max(0, Math.floor(Number(b.maxWallMs))) : FANOUT_DEFAULTS.max_wall_ms;
  const now = Math.floor(Number(b.nowMs) || 0);
  if (now <= 0) return { ok: false, reason: 'now_required' };
  if (!reqs.length) return { ok: false, reason: 'no_children' };
  if (reqs.length > maxChildren) return { ok: false, reason: 'too_many_children' };

  // the ceiling: Σ child budgets must fit BOTH the prepaid lease remaining AND the parent's own total cap (if any).
  const lease = toMicro(b.leaseRemainingMicro);
  if (lease == null) return { ok: false, reason: 'lease_required' };
  const parentTotal = toMicro((p.caps || {}).total_cap_micro);
  const ceiling = parentTotal != null ? Math.min(lease, parentTotal) : lease;

  let sum = 0;
  for (const r of reqs) { const v = toMicro(r && r.budget_micro); if (v == null || v <= 0) return { ok: false, reason: 'child_budget_invalid' }; sum += v; }
  if (sum > ceiling) return { ok: false, reason: 'aggregate_exceeds_lease', total_micro: sum, ceiling };

  const children = [];
  const rejected = [];
  for (let i = 0; i < reqs.length; i++) {
    const r = reqs[i];
    const att = isObj(r.attenuate) ? r.attenuate : {};
    // the child's TOTAL cap is its sliver; per-clear + fences/cmd/pol come from the requested attenuation (narrow-only,
    // enforced by delegate()). total_cap can only narrow vs the parent, which planFanout's ceiling already guarantees.
    const attenuate = { ...att, caps: { ...(att.caps || {}), total_cap_micro: Math.floor(Number(r.budget_micro)) } };
    const d = delegate(p, { to: r.to, attenuate, context: r.context, nonce: r.nonce, iatMs: now, ttlMs: r.ttlMs });
    if (!d.ok) { rejected.push({ index: i, to: r.to, reason: d.reason }); continue; }
    children.push({ to: r.to, budget_micro: Math.floor(Number(r.budget_micro)), link: d.link });
  }
  if (rejected.length) return { ok: false, reason: 'child_rejected', rejected, accepted: children.length };
  return { ok: true, children, total_micro: sum, bounds: { max_children: maxChildren, max_wall_ms: maxWallMs, ceiling_micro: ceiling } };
}

/**
 * PURE. Build the full root→child chain for a planned child by appending its link to the parent's chain, so the sink
 * can verifyChain/authorizeInvocation the WHOLE lineage (not just the leaf). Returns the links array.
 * @param {object[]} parentChain root→parent (the chain the parent itself holds)  @param {object} childLink
 */
export function childChain(parentChain, childLink) {
  const base = Array.isArray(parentChain) ? parentChain.slice() : [];
  if (isObj(childLink)) base.push(childLink);
  return base;
}
