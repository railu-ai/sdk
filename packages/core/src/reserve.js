// reserve.js — @railu/core. EPIC-UNIFIED-EXECUTION-SPINE U1: the ONE reserve model behind every clear front-door.
//
// Today two settlement shapes exist: detached clearing LEASES a reserve and ALLOCATES per clear (amount known at clear
// time); /v1/execute bills ON CONFIRM via the signed /track pixel (amount known only when the impression lands); the
// managed media-buy reserves at create and draws as impressions confirm. This unifies them as a two-phase lifecycle:
//
//     open(leased)  →  authorize(authId, hold)  →  confirm(authId, deliveredMicro, confirmId)*  →  release(authId)
//
// The degenerate "amount known now" case (detached allocate) is authorize+confirm in one call (`allocateOnce`). The
// "draw as it confirms" case (execute / media-buy) authorizes a ceiling and confirms incrementally; the unconfirmed
// remainder releases. PURE + total + idempotent + drain-proof. Signing + I/O are the caller's job (this stays
// isomorphic: same core on the edge and in a BYO runtime). Micro-dollars are integers; per-reserve totals sit far
// below 2^53 micros (~$9M) so Number math is exact here — the BigInt guard lives in settlement aggregation.

const flr = (v) => { const n = Math.floor(Number(v)); return Number.isFinite(n) ? n : 0; };
const nn = (v) => Math.max(0, flr(v));

/** Open a reserve holding `leasedMicro` (the prepaid lease / budget ceiling). */
export function openReserve(reserveId, owner, principal, leasedMicro) {
  return {
    v: 1, reserve_id: String(reserveId || ''), owner: String(owner || ''), principal: String(principal || ''),
    leased_micro: nn(leasedMicro),
    confirmed_micro: 0,        // real spend so far (drawn)
    authorized_micro: 0,       // currently HELD by open auths but not yet confirmed (outstanding)
    auths: {},                 // authId -> { held, confirmed, confirms:[confirmId], status:'open'|'released' }
    status: 'open',
  };
}

/** What can still be authorized right now: lease − confirmed − outstanding-held. Never negative. */
export function reserveAvailable(reserve) {
  const r = (reserve && typeof reserve === 'object') ? reserve : {};
  return Math.max(0, nn(r.leased_micro) - nn(r.confirmed_micro) - nn(r.authorized_micro));
}

/**
 * Phase 1 — HOLD `amountMicro` under `authId`. Drain-proof: refused if it would exceed what's available. Idempotent by
 * authId (a re-authorize returns the existing reserve unchanged — never stacks a second hold for the same id).
 * @returns {{ok, reserve, reason?, held_micro?, dedup?}}
 */
export function authorize(reserve, authId, amountMicro) {
  const r0 = (reserve && typeof reserve === 'object') ? reserve : {};
  const r = { ...openReserve(r0.reserve_id, r0.owner, r0.principal, r0.leased_micro), ...r0, auths: { ...(r0.auths || {}) } };
  const id = String(authId || '').trim();
  const amt = flr(amountMicro);
  if (r.status !== 'open') return { ok: false, reserve: r, reason: 'reserve_closed' };
  if (!id) return { ok: false, reserve: r, reason: 'auth_id_required' };
  if (r.auths[id]) return { ok: true, reserve: r, dedup: true, held_micro: nn(r.auths[id].held) }; // idempotent
  if (amt <= 0) return { ok: false, reserve: r, reason: 'bad_amount' };
  if (amt > reserveAvailable(r)) return { ok: false, reserve: r, reason: 'reserve_exhausted' };
  const auths = { ...r.auths, [id]: { held: amt, confirmed: 0, confirms: [], status: 'open' } };
  return { ok: true, reserve: { ...r, authorized_micro: nn(r.authorized_micro) + amt, auths }, held_micro: amt };
}

/**
 * Phase 2 — DRAW `deliveredMicro` of actual spend against an open auth, idempotent by `confirmId` within that auth.
 * Moves value from held → confirmed. An auth confirms incrementally; the cumulative draw is clamped to what it held
 * (you can never draw more than was authorized). Over-draw is clamped (not an error) — delivery simply can't exceed the
 * authorized ceiling. @returns {{ok, reserve, drawn_micro, dedup?, reason?}}
 */
export function confirmDraw(reserve, authId, deliveredMicro, confirmId) {
  const r0 = (reserve && typeof reserve === 'object') ? reserve : {};
  const r = { ...openReserve(r0.reserve_id, r0.owner, r0.principal, r0.leased_micro), ...r0, auths: { ...(r0.auths || {}) } };
  const id = String(authId || '').trim();
  const cid = String(confirmId || '').trim();
  const a = r.auths[id];
  if (!a) return { ok: false, reserve: r, reason: 'auth_not_found', drawn_micro: 0 };
  if (a.status === 'released') return { ok: false, reserve: r, reason: 'auth_released', drawn_micro: 0 }; // Epic 125 M8: a released hold's budget is back in the pool; drawing on it would let confirmed exceed the lease
  if (!cid) return { ok: false, reserve: r, reason: 'confirm_id_required', drawn_micro: 0 };
  if ((a.confirms || []).includes(cid)) return { ok: true, reserve: r, dedup: true, drawn_micro: 0 }; // replay → no double-draw
  const held = nn(a.held), already = nn(a.confirmed);
  const want = nn(deliveredMicro);
  const draw = Math.min(want, held - already); // clamp to the auth's ceiling — delivery can't exceed authorized
  const nextAuth = { ...a, confirmed: already + draw, confirms: (a.confirms || []).concat([cid]) };
  return {
    ok: true,
    reserve: { ...r, confirmed_micro: nn(r.confirmed_micro) + draw, authorized_micro: Math.max(0, nn(r.authorized_micro) - draw), auths: { ...r.auths, [id]: nextAuth } },
    drawn_micro: draw,
  };
}

/** Close an auth: release its unconfirmed remainder (held − confirmed) back to available. Idempotent. */
export function releaseAuth(reserve, authId) {
  const r0 = (reserve && typeof reserve === 'object') ? reserve : {};
  const r = { ...openReserve(r0.reserve_id, r0.owner, r0.principal, r0.leased_micro), ...r0, auths: { ...(r0.auths || {}) } };
  const id = String(authId || '').trim();
  const a = r.auths[id];
  if (!a) return { ok: false, reserve: r, reason: 'auth_not_found', released_micro: 0 };
  if (a.status === 'released') return { ok: true, reserve: r, released_micro: 0, dedup: true };
  const remainder = Math.max(0, nn(a.held) - nn(a.confirmed));
  const nextAuth = { ...a, status: 'released' };
  return { ok: true, reserve: { ...r, authorized_micro: Math.max(0, nn(r.authorized_micro) - remainder), auths: { ...r.auths, [id]: nextAuth } }, released_micro: remainder };
}

/** The "amount known now" shortcut — authorize + fully confirm in one step. This is exactly the old detached
 *  allocateClear semantics (idempotent by a single id used as both auth + confirm), so the detached path re-expresses
 *  on this core without behaviour change. @returns {{ok, reserve, allocated_micro, dedup?, reason?}} */
export function allocateOnce(reserve, id, amountMicro) {
  const au = authorize(reserve, id, amountMicro);
  if (!au.ok) return { ok: false, reserve: au.reserve, reason: au.reason, allocated_micro: 0 };
  if (au.dedup) return { ok: true, reserve: au.reserve, dedup: true, allocated_micro: 0 };
  const cf = confirmDraw(au.reserve, id, amountMicro, id);
  return { ok: true, reserve: cf.reserve, allocated_micro: cf.drawn_micro };
}

/** Close the reserve for settlement: release every open auth's remainder, mark closed. Returns the settlement split.
 *  `spent` = confirmed real spend; `unused` = lease − spent returns to the account balance. Drain-proof: spent ≤ lease. */
export function closeReserve(reserve) {
  const r0 = (reserve && typeof reserve === 'object') ? reserve : {};
  let r = { ...openReserve(r0.reserve_id, r0.owner, r0.principal, r0.leased_micro), ...r0, auths: { ...(r0.auths || {}) } };
  for (const id of Object.keys(r.auths)) { if (r.auths[id].status === 'open') r = releaseAuth(r, id).reserve; }
  const leased = nn(r.leased_micro);
  const spent = Math.min(leased, nn(r.confirmed_micro));
  return { leased_micro: leased, spent_micro: spent, unused_micro: leased - spent, reserve: { ...r, authorized_micro: 0, status: 'closed' } };
}

/** Whole-reserve invariant check (used by rigs + callers as a cheap assertion): confirmed ≤ leased, and
 *  confirmed + outstanding-held ≤ leased, and every auth's confirmed ≤ its held. */
export function reserveInvariant(reserve) {
  const r = (reserve && typeof reserve === 'object') ? reserve : {};
  const leased = nn(r.leased_micro), confirmed = nn(r.confirmed_micro), held = nn(r.authorized_micro);
  if (confirmed > leased) return false;
  if (confirmed + held > leased) return false;
  for (const id of Object.keys(r.auths || {})) { const a = r.auths[id]; if (nn(a.confirmed) > nn(a.held)) return false; }
  return true;
}
