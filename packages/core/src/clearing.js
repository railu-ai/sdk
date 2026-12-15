// clearing.js — @railu/core. EPIC-DETACHED-CLEARING P0: the signed, fenced clearing mandate + its validation, as a
// PURE object model (the capability-delegation model realized over our Ed25519/canonical-JSON stack — see the epic's
// UCAN/AIP investigation). Signing is the CALLER's job (inject a signer, e.g. the worker's signReceipt), so this stays
// pure + total + isomorphic: the same code validates on our edge and inside a BYO agent's embedded runtime.
//
// Shape a mandate authorizes exactly one thing: "this principal may CLEAR, up to these caps, inside these fences,
// until exp, and MAY sub-delegate a narrowed slice down to max_depth." Decisions baked in (all owner-locked 2026-10-09):
//   • D1 prepaid-reserve  → the mandate carries a `reserve_id`; aggregate spend is enforced by the runtime against that
//     CREDITS reserve, NOT by the token (AIP: "aggregate spend is the runtime's responsibility"). The token caps PER CLEAR.
//   • AIP-stolen fences   → `max_depth` (how far it may sub-delegate) + a mandatory non-empty `context` per hop (why).
//   • attenuate-only      → a sub-delegation can only NARROW caps/fences and deepen by one; never widen.

export const CLEAR_MANDATE_KIND = 'clear_mandate';
export const DEFAULT_MAX_DEPTH = 3;

const toMicro = (v) => { const n = Number(v); return Number.isFinite(n) && n >= 0 ? Math.floor(n) : null; };
const strList = (v) => Array.isArray(v) ? [...new Set(v.map((x) => String(x || '').trim().toLowerCase()).filter(Boolean))] : null;
const clampCtx = (v) => (typeof v === 'string' ? v.trim().slice(0, 280) : '');

/**
 * PURE builder for the signable mandate claims (sign it with your Ed25519 signer AFTER, like a receipt). Returns the
 * claims object, or { error } if the inputs can't form a valid authority. Never throws.
 * @param {{principal, caps:{max_per_clear_micro, total_cap_micro?}, fences?, max_depth?, context, reserve_id, nonce, iatMs, ttlMs}} o
 */
export function buildClearMandate(o) {
  const a = (o && typeof o === 'object') ? o : {};
  const principal = String(a.principal || '').trim();
  if (!principal) return { error: 'principal_required' };
  const caps = (a.caps && typeof a.caps === 'object') ? a.caps : {};
  const maxPer = toMicro(caps.max_per_clear_micro);
  if (maxPer == null || maxPer <= 0) return { error: 'max_per_clear_micro_required' };
  const totalCap = caps.total_cap_micro != null ? toMicro(caps.total_cap_micro) : null;
  if (caps.total_cap_micro != null && (totalCap == null || totalCap < maxPer)) return { error: 'total_cap_below_per_clear' };
  const context = clampCtx(a.context);
  if (!context) return { error: 'context_required' };            // every hop must say WHY (audit / glass box)
  const reserveId = String(a.reserve_id || '').trim();
  if (!reserveId) return { error: 'reserve_id_required' };        // D1: prepaid-reserve — the mandate draws on a CREDITS reserve
  const nonce = String(a.nonce || '').trim();
  if (nonce.length < 16) return { error: 'weak_or_missing_nonce' };
  const iat = Math.floor(Number(a.iatMs) || 0);
  const ttl = Math.max(0, Math.floor(Number(a.ttlMs) || 0));
  if (iat <= 0 || ttl <= 0) return { error: 'iat_ttl_required' };
  const maxDepth = Number.isFinite(Number(a.max_depth)) ? Math.max(0, Math.floor(Number(a.max_depth))) : DEFAULT_MAX_DEPTH;
  const f = (a.fences && typeof a.fences === 'object') ? a.fences : {};
  const fences = {};
  if (strList(f.sellers_allow)) fences.sellers_allow = strList(f.sellers_allow);
  if (strList(f.sellers_block)) fences.sellers_block = strList(f.sellers_block);
  if (strList(f.formats)) fences.formats = strList(f.formats);
  if (strList(f.geo_countries)) fences.geo_countries = strList(f.geo_countries);
  if (f.floor_rule && typeof f.floor_rule === 'object') fences.floor_rule = f.floor_rule;
  return {
    kind: CLEAR_MANDATE_KIND, v: 1,
    issuer: 'railu', principal,
    caps: totalCap != null ? { max_per_clear_micro: maxPer, total_cap_micro: totalCap } : { max_per_clear_micro: maxPer },
    fences, max_depth: maxDepth, depth: 0, context, reserve_id: reserveId,
    nonce, iat, exp: iat + ttl,
  };
}

/**
 * PURE + total. Does a concrete clear fall within a mandate? Checks shape, freshness, per-clear cap, and every fence +
 * the depth ceiling. Aggregate spend is NOT checked here (the runtime enforces it against the reserve — AIP). Returns
 * { ok:true } | { ok:false, reason }.
 * @param {{seller_principal?, format?, geo?, amount_micro}} clear
 * @param {object} mandate  @param {number} nowMs
 */
export function validateClearAgainstMandate(clear, mandate, nowMs) {
  const m = (mandate && typeof mandate === 'object') ? mandate : {};
  // EPIC-PLAN-INTAKE (No.50) P1 — a research mandate (ask-only, spend_cap:0) can NEVER clear. Structural refusal at the
  // money sink, with the named reason the epic's G1 gate expects. Narrow by design: real clear_mandates never set
  // mode:'research', so this is purely additive and cannot false-reject a genuine clear.
  if (m.mode === 'research' || m.authority === 'ask_only') return { ok: false, reason: 'research_mandate_cannot_clear' };
  if (m.kind !== CLEAR_MANDATE_KIND) return { ok: false, reason: 'not_a_clear_mandate' };
  const c = (clear && typeof clear === 'object') ? clear : {};
  const now = Number(nowMs) || 0;
  if (!(Number(m.iat) > 0) || now < Number(m.iat)) return { ok: false, reason: 'not_yet_valid' };
  if (!(Number(m.exp) > 0) || now > Number(m.exp)) return { ok: false, reason: 'expired' };
  if (Number(m.depth) > Number(m.max_depth)) return { ok: false, reason: 'max_depth_exceeded' };
  if (!clampCtx(m.context)) return { ok: false, reason: 'context_required' };
  const amt = toMicro(c.amount_micro);
  if (amt == null) return { ok: false, reason: 'amount_invalid' };
  const maxPer = toMicro((m.caps || {}).max_per_clear_micro);
  if (maxPer == null || amt > maxPer) return { ok: false, reason: 'exceeds_per_clear_cap' };
  const f = (m.fences && typeof m.fences === 'object') ? m.fences : {};
  const seller = String(c.seller_principal || '').trim().toLowerCase();
  if (Array.isArray(f.sellers_block) && f.sellers_block.includes(seller)) return { ok: false, reason: 'seller_blocked' };
  if (Array.isArray(f.sellers_allow) && f.sellers_allow.length && !f.sellers_allow.includes(seller)) return { ok: false, reason: 'seller_not_allowed' };
  if (Array.isArray(f.formats) && f.formats.length && !f.formats.includes(String(c.format || '').trim().toLowerCase())) return { ok: false, reason: 'format_not_allowed' };
  if (Array.isArray(f.geo_countries) && f.geo_countries.length && !f.geo_countries.includes(String(c.geo || '').trim().toLowerCase())) return { ok: false, reason: 'geo_not_allowed' };
  return { ok: true };
}

// The fences a correction can name — the vocabulary the rig asserts against (a correction must name one of these).
export const CORRECTION_FENCES = ['per_clear_cap', 'sellers_allow', 'sellers_block', 'formats', 'geo_countries', 'max_depth', 'validity_window', 'authority', 'seller_floor', 'confidence', 'shape'];

/**
 * EPIC-MANDATE-COACH (No.38) S1 — PURE + total. Turn a judge refusal into a structured, deterministic CORRECTION the
 * agent can act on: which fence bound, the mandate's limit, what was attempted, and (when a single fix suffices) the
 * nearest in-mandate action. No LLM — templated from the mandate + the attempted clear, so the judge stays exact.
 * Returns null when the clear is allowed (nothing to teach). Only ever references THIS mandate's fences + THIS clear's
 * attempted values — never another principal's data. `reasonOverride` lets a caller pass the escalate/hold reason
 * (shouldEscalate/decideLocalClear) instead of re-deriving it. Total on junk (no throw).
 * @returns {null | {reason_code, bound_fence, limit, attempted, hint, nearest_allowed?}}
 */
export function mandateCorrection(clear, mandate, nowMs, reasonOverride) {
  const m = (mandate && typeof mandate === 'object') ? mandate : {};
  const c = (clear && typeof clear === 'object') ? clear : {};
  let reason = String(reasonOverride || '').trim();
  if (!reason) { const v = validateClearAgainstMandate(clear, mandate, nowMs); reason = v.ok ? '' : String(v.reason || ''); }
  if (!reason || reason === 'within_mandate') return null; // allowed → no lesson
  const f = (m.fences && typeof m.fences === 'object') ? m.fences : {};
  const caps = (m.caps && typeof m.caps === 'object') ? m.caps : {};
  const amt = toMicro(c.amount_micro);
  const seller = String(c.seller_principal || '').trim().toLowerCase();
  const fmt = String(c.format || '').trim().toLowerCase();
  const geo = String(c.geo || '').trim().toLowerCase();
  const list = (x) => (Array.isArray(x) ? x.slice(0, 64) : null); // bound a hostile fence array before it's echoed
  let out;
  switch (reason) {
    case 'exceeds_per_clear_cap': {
      const cap = toMicro(caps.max_per_clear_micro);
      out = { reason_code: reason, bound_fence: 'per_clear_cap', limit: cap, attempted: amt, hint: 'bid at or below the per-clear cap' };
      if (cap != null) out.nearest_allowed = { ...c, amount_micro: cap };
      break;
    }
    case 'seller_not_allowed': {
      const allow = list(f.sellers_allow);
      out = { reason_code: reason, bound_fence: 'sellers_allow', limit: allow, attempted: seller, hint: 'clear only with an allow-listed seller' };
      if (allow && allow.length) out.nearest_allowed = { ...c, seller_principal: allow[0] };
      break;
    }
    case 'seller_blocked': {
      out = { reason_code: reason, bound_fence: 'sellers_block', limit: list(f.sellers_block), attempted: seller, hint: 'this seller is blocked — clear with another' };
      const allow = list(f.sellers_allow); if (allow && allow.length) out.nearest_allowed = { ...c, seller_principal: allow[0] };
      break;
    }
    case 'format_not_allowed': {
      const fmts = list(f.formats);
      out = { reason_code: reason, bound_fence: 'formats', limit: fmts, attempted: fmt, hint: 'use an allowed creative format' };
      if (fmts && fmts.length) out.nearest_allowed = { ...c, format: fmts[0] };
      break;
    }
    case 'geo_not_allowed': {
      const geos = list(f.geo_countries);
      out = { reason_code: reason, bound_fence: 'geo_countries', limit: geos, attempted: geo, hint: 'target an allowed country' };
      if (geos && geos.length) out.nearest_allowed = { ...c, geo: geos[0] };
      break;
    }
    case 'max_depth_exceeded':
      out = { reason_code: reason, bound_fence: 'max_depth', limit: Number(m.max_depth) || 0, attempted: Number(m.depth) || 0, hint: 'the delegation chain is too deep for this mandate' }; break;
    case 'expired': case 'not_yet_valid':
      out = { reason_code: reason, bound_fence: 'validity_window', limit: { iat: Number(m.iat) || 0, exp: Number(m.exp) || 0 }, attempted: Number(nowMs) || 0, hint: 'the mandate is outside its valid window — refresh it' }; break;
    case 'research_mandate_cannot_clear':
      out = { reason_code: reason, bound_fence: 'authority', limit: 'ask_only', attempted: 'clear', hint: 'research mandate — promote the line to a live mandate before clearing' }; break;
    case 'below_floor':
      out = { reason_code: reason, bound_fence: 'seller_floor', limit: toMicro(c.floor_micro), attempted: amt, hint: 'bid at or above the seller floor' }; break;
    case 'low_confidence':
      out = { reason_code: reason, bound_fence: 'confidence', limit: null, attempted: null, hint: 'confidence below threshold — routed to a specialist/authoritative judge' }; break;
    default:
      out = { reason_code: reason, bound_fence: 'shape', limit: null, attempted: null, hint: 'the action is outside the mandate' };
  }
  // GUARANTEE the suggestion is safe: keep nearest_allowed ONLY if applying that one fix yields a fully in-mandate
  // clear (a single fix may not suffice when several fences bind). Makes the rig's "nearest_allowed validates" hold.
  if (out.nearest_allowed && !validateClearAgainstMandate(out.nearest_allowed, mandate, nowMs).ok) delete out.nearest_allowed;
  return out;
}

/**
 * PURE + total. Sub-delegate an ATTENUATED slice to another principal (the swarm hand-off / P2.5). Can only NARROW caps
 * + fences and deepens by exactly one; never widens. Returns { ok:true, mandate } (the signable child) | { ok:false, reason }.
 * The child inherits the parent's `reserve_id` (draws on the same CREDITS reserve). Caller signs the child.
 */
export function attenuateClearMandate(parent, narrow, meta) {
  const p = (parent && typeof parent === 'object') ? parent : {};
  if (p.kind !== CLEAR_MANDATE_KIND) return { ok: false, reason: 'not_a_clear_mandate' };
  const n = (narrow && typeof narrow === 'object') ? narrow : {};
  const mt = (meta && typeof meta === 'object') ? meta : {};
  const depth = Number(p.depth || 0) + 1;
  if (depth > Number(p.max_depth || 0)) return { ok: false, reason: 'max_depth_exceeded' };
  const toPrincipal = String(mt.toPrincipal || '').trim();
  if (!toPrincipal) return { ok: false, reason: 'toPrincipal_required' };
  const context = clampCtx(mt.context);
  if (!context) return { ok: false, reason: 'context_required' };
  const nonce = String(mt.nonce || '').trim();
  if (nonce.length < 16) return { ok: false, reason: 'weak_or_missing_nonce' };
  const iat = Math.floor(Number(mt.iatMs) || 0);
  const ttl = Math.max(0, Math.floor(Number(mt.ttlMs) || 0));
  if (iat <= 0 || ttl <= 0) return { ok: false, reason: 'iat_ttl_required' };
  if (iat + ttl > Number(p.exp || 0)) return { ok: false, reason: 'child_outlives_parent' }; // can't extend expiry
  // caps: narrow-only
  const pMaxPer = toMicro((p.caps || {}).max_per_clear_micro) || 0;
  let maxPer = pMaxPer;
  if (n.caps && n.caps.max_per_clear_micro != null) { const v = toMicro(n.caps.max_per_clear_micro); if (v == null) return { ok: false, reason: 'cap_invalid' }; if (v > pMaxPer) return { ok: false, reason: 'cap_widened' }; maxPer = v; }
  const pTotal = toMicro((p.caps || {}).total_cap_micro);
  let total = pTotal;
  if (n.caps && n.caps.total_cap_micro != null) { const v = toMicro(n.caps.total_cap_micro); if (v == null) return { ok: false, reason: 'cap_invalid' }; if (pTotal != null && v > pTotal) return { ok: false, reason: 'cap_widened' }; total = v; }
  // fences: narrow-only (allow = intersection/subset; block = union; formats/geo = intersection)
  const pf = (p.fences && typeof p.fences === 'object') ? p.fences : {};
  const nf = (n.fences && typeof n.fences === 'object') ? n.fences : {};
  const narrowAllow = (parentList, childList) => {
    const pc = strList(parentList), cc = strList(childList);
    if (!cc) return pc || undefined;                              // no child restriction → inherit parent
    if (!pc) return cc;                                           // parent unrestricted → child may restrict
    const inter = cc.filter((x) => pc.includes(x));               // must be a subset of the parent allow-list
    if (inter.length !== cc.length) return '__WIDENED__';
    return inter;
  };
  const narrowSet = (parentList, childList) => {                  // formats/geo: child ⊆ parent (or inherit)
    const pc = strList(parentList), cc = strList(childList);
    if (!cc) return pc || undefined;
    if (!pc) return cc;
    const inter = cc.filter((x) => pc.includes(x));
    if (inter.length !== cc.length) return '__WIDENED__';
    return inter;
  };
  const fences = {};
  const sa = narrowAllow(pf.sellers_allow, nf.sellers_allow); if (sa === '__WIDENED__') return { ok: false, reason: 'fence_widened' }; if (sa) fences.sellers_allow = sa;
  const sb = [...new Set([...(strList(pf.sellers_block) || []), ...(strList(nf.sellers_block) || [])])]; if (sb.length) fences.sellers_block = sb; // block only grows
  const ff = narrowSet(pf.formats, nf.formats); if (ff === '__WIDENED__') return { ok: false, reason: 'fence_widened' }; if (ff) fences.formats = ff;
  const gg = narrowSet(pf.geo_countries, nf.geo_countries); if (gg === '__WIDENED__') return { ok: false, reason: 'fence_widened' }; if (gg) fences.geo_countries = gg;
  if (pf.floor_rule) fences.floor_rule = pf.floor_rule; // floor inherited (can't be loosened by a child here)
  return {
    ok: true,
    mandate: {
      kind: CLEAR_MANDATE_KIND, v: 1, issuer: 'railu', principal: toPrincipal,
      caps: total != null ? { max_per_clear_micro: maxPer, total_cap_micro: total } : { max_per_clear_micro: maxPer },
      fences, max_depth: Number(p.max_depth || 0), depth, context, reserve_id: String(p.reserve_id || ''),
      parent_nonce: String(p.nonce || ''), nonce, iat, exp: iat + ttl,
    },
  };
}

// ============ P1 — the portable clear core (what the agent runs LOCALLY, off our infra) ============
export const CLEAR_RECEIPT_KIND = 'clear_receipt';

/**
 * PURE + total. Decide whether an opportunity clears locally under the mandate, and at what price. Reuses the mandate
 * validator (caps + fences + expiry + depth) and adds the floor check. Returns { clear:true, amount_micro } or
 * { clear:false, reason }. Aggregate spend is NOT decided here (the reserve/runtime enforces it — D1/AIP).
 * @param {{opportunity:{seller_principal,format?,geo?,amount_micro,floor_micro?}, mandate, nowMs}} o
 */
export function decideLocalClear(o) {
  const a = (o && typeof o === 'object') ? o : {};
  const opp = (a.opportunity && typeof a.opportunity === 'object') ? a.opportunity : {};
  const v = validateClearAgainstMandate({ seller_principal: opp.seller_principal, format: opp.format, geo: opp.geo, amount_micro: opp.amount_micro }, a.mandate, a.nowMs);
  if (!v.ok) return { clear: false, reason: v.reason };
  const amt = toMicro(opp.amount_micro);
  const floor = opp.floor_micro != null ? toMicro(opp.floor_micro) : null;
  if (floor != null && amt < floor) return { clear: false, reason: 'below_floor' };
  return { clear: true, amount_micro: amt };
}

/**
 * PURE + total. Build the signable clear receipt the agent emits (signs with ITS T-3 key, like a Railu receipt). Carries
 * the mandate reference + reserve + a unique `iid` so reconcile can verify-against-mandate and dedup. Returns { receipt }
 * or { error }. The caller signs the returned object and attaches `.signature`.
 * @param {{principal, opportunity, mandate, iid, nowMs, ttlMs}} o
 */
export function buildClearReceipt(o) {
  const a = (o && typeof o === 'object') ? o : {};
  const principal = String(a.principal || '').trim();
  if (!principal) return { error: 'principal_required' };
  const d = decideLocalClear({ opportunity: a.opportunity, mandate: a.mandate, nowMs: a.nowMs });
  if (!d.clear) return { error: 'clear_not_permitted:' + d.reason };
  const iid = String(a.iid || '').trim();
  if (iid.length < 8) return { error: 'iid_required' };
  const m = a.mandate || {};
  const opp = a.opportunity || {};
  const iat = Math.floor(Number(a.nowMs) || 0);
  const ttl = Math.max(0, Math.floor(Number(a.ttlMs) || 0));
  if (iat <= 0 || ttl <= 0) return { error: 'iat_ttl_required' };
  return {
    receipt: {
      kind: CLEAR_RECEIPT_KIND, v: 1,
      principal, seller_principal: String(opp.seller_principal || '').trim(),
      amount_micro: d.amount_micro,
      format: opp.format ? String(opp.format) : undefined,
      geo: opp.geo ? String(opp.geo) : undefined,
      mandate_nonce: String(m.nonce || ''), reserve_id: String(m.reserve_id || ''),
      iid, iat, exp: iat + ttl,
    },
  };
}

// ============ P2.5 — autonomous-until-it-needs-help: the escalation decision ============
export const ESCALATE_MIN_CONFIDENCE = 0.5;

/**
 * THE escalation gate (PURE + total). Decides, per opportunity, whether the agent clears locally or reaches into the
 * network — trips on BOTH signals (owner-locked D3): the MANDATE/authority boundary and CONFIDENCE.
 *   within fence + confident .......... clear_local
 *   within fence + low confidence ..... call_specialist   (a swarm negotiator/translator/Radar — metered assist)
 *   over a CAP / depth ................ call_authoritative (synchronous /v1/execute — beyond the pre-authorized reserve)
 *   out of fence / expired ............ hold               (not authorized; needs a human / new mandate)
 * `confidence` is an injected 0..1 signal (card thinness / novelty / OOD terms — computed by the runtime); when absent,
 * confidence does not trip (back-compat → clear_local if within fence).
 * @param {{opportunity, mandate, confidence?, minConfidence?, nowMs}} o
 * @returns {{action:'clear_local'|'call_specialist'|'call_authoritative'|'hold', reason:string}}
 */
export function shouldEscalate(o) {
  const a = (o && typeof o === 'object') ? o : {};
  const opp = (a.opportunity && typeof a.opportunity === 'object') ? a.opportunity : {};
  const v = validateClearAgainstMandate({ seller_principal: opp.seller_principal, format: opp.format, geo: opp.geo, amount_micro: opp.amount_micro }, a.mandate, a.nowMs);
  if (!v.ok) {
    if (v.reason === 'exceeds_per_clear_cap' || v.reason === 'max_depth_exceeded') return { action: 'call_authoritative', reason: v.reason };
    return { action: 'hold', reason: v.reason };
  }
  const hasConf = a.confidence != null && Number.isFinite(Number(a.confidence));
  if (hasConf) {
    const conf = Number(a.confidence);
    const minConf = Number.isFinite(Number(a.minConfidence)) ? Number(a.minConfidence) : ESCALATE_MIN_CONFIDENCE;
    if (conf < minConf) return { action: 'call_specialist', reason: 'low_confidence' };
  }
  return { action: 'clear_local', reason: 'within_mandate' };
}

// ============ P3 — prepaid-reserve accounting (PURE, drain-proof, idempotent) ============
// At mandate issue the worker LEASES `leased_micro` from the account's CREDITS balance (the proven lease primitive —
// can't lease more than the balance holds, so the reserve is drain-proof at the source). Each reconciled clear then
// ALLOCATES against that lease here: capped at the lease (never over-spends the reserve) and idempotent by the clear's
// `iid` (a replayed receipt can't double-spend). Mirrors the SPRINT-130 subledger debitSlice invariants. Keeping this
// in @railu/core lets a BYO agent pre-check its own headroom before it even submits. now/ids injected → pure + total.

export function openReserve(reserveId, owner, principal, leasedMicro) {
  const n = Math.max(0, Math.floor(Number(leasedMicro) || 0));
  return { reserve_id: String(reserveId || ''), owner: String(owner || ''), principal: String(principal || ''), leased_micro: n, spent_micro: 0, seen: [], status: 'open' };
}

export function reserveRemaining(reserve) {
  const r = (reserve && typeof reserve === 'object') ? reserve : {};
  return Math.max(0, (Math.floor(Number(r.leased_micro) || 0)) - (Math.floor(Number(r.spent_micro) || 0)));
}

/**
 * Allocate one clear's amount against the reserve. PURE + total. Idempotent by `iid` (replay → dedup, no double-spend);
 * drain-proof (an allocation beyond the remaining lease is refused, reserve unchanged). Returns a NEW reserve object.
 * @returns {{ok:boolean, reserve:object, dedup?:boolean, reason?:string, allocated_micro?:number}}
 */
export function allocateClear(reserve, amountMicro, iid) {
  const r = (reserve && typeof reserve === 'object') ? reserve : {};
  const leased = Math.floor(Number(r.leased_micro) || 0);
  const spent = Math.floor(Number(r.spent_micro) || 0);
  const seen = Array.isArray(r.seen) ? r.seen : [];
  const id = String(iid || '').trim();
  const amt = Math.floor(Number(amountMicro) || 0);
  const now = { ...r, leased_micro: leased, spent_micro: spent, seen };
  if (r.status && r.status !== 'open') return { ok: false, reserve: now, reason: 'reserve_closed' };
  if (!id) return { ok: false, reserve: now, reason: 'iid_required' };
  if (seen.includes(id)) return { ok: true, reserve: now, dedup: true, allocated_micro: 0 }; // replay → no double-spend
  if (amt < 0) return { ok: false, reserve: now, reason: 'bad_amount' };
  if (spent + amt > leased) return { ok: false, reserve: now, reason: 'reserve_exhausted' };
  const nextSeen = seen.concat([id]); if (nextSeen.length > 10000) nextSeen.splice(0, nextSeen.length - 10000); // bound
  return { ok: true, reserve: { ...r, leased_micro: leased, spent_micro: spent + amt, seen: nextSeen, status: 'open' }, allocated_micro: amt };
}

// Close a reserve for settlement: returns the amounts to settle (what to absorb back to CREDITS + record as spent).
// PURE. `unused` goes back to the account balance; `spent` is the consumed total to record + settle to sellers.
export function closeReserve(reserve) {
  const r = (reserve && typeof reserve === 'object') ? reserve : {};
  const leased = Math.max(0, Math.floor(Number(r.leased_micro) || 0));
  const spent = Math.min(leased, Math.max(0, Math.floor(Number(r.spent_micro) || 0)));
  return { leased_micro: leased, spent_micro: spent, unused_micro: leased - spent, reserve: { ...r, status: 'closed' } };
}
