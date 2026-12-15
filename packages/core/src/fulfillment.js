// fulfillment.js — @railu/core. EPIC-UNIFIED-EXECUTION-SPINE U0: the fulfillment-adapter taxonomy behind the clear
// spine, as PURE contracts. A clear authorizes; a *fulfillment adapter* then delivers and reports confirmed delivery
// back into the reserve (reserve.js). `serve` is a CONNECTOR (ad-server: decision + measurement + reserve-draw) with a
// pluggable CDN backend; Courier is one backend, a customer CDN another. Two things this module pins as code:
//   1) the mode taxonomy (courier | byo | tracker | external | none) + what each one serves/measures;
//   2) the NON-DELEGABLE-MEASUREMENT rule — our neutral tracker counts the impression in every mode EXCEPT `external`
//      (a genuinely different seller on their own inventory). "We provide the rails, never let a counterparty count
//      their own money." This is encoded as `measures`, so a rig can assert the moat can't silently regress.
// Signing + network + the actual MediaBuy/serve loop are the caller's job — this stays pure + isomorphic.

export const SERVE_MODES = ['courier', 'byo', 'tracker', 'external', 'none'];

/**
 * Normalize a mount request into a fulfillment descriptor. Accepts a string ('courier'|'byo'|'tracker'|'external'|
 * 'none') or an object `{ serve?, cdn? }` (e.g. `{serve:'courier'}`, `{cdn:'byo'}`). Unknown/empty → 'none'.
 * @returns {{mode, cdn, serves, measures, non_custodial}}
 *   serves   = WE run the ad-server decisioning/render (courier, byo)
 *   measures = the impression is counted by OUR neutral tracker (courier, byo, tracker) — the moat; false only
 *              for external (counterparty serves + measures) and none (no delivery).
 */
export function resolveServeMode(req) {
  let mode = '', cdn = null;
  if (typeof req === 'string') mode = req.trim().toLowerCase();
  else if (req && typeof req === 'object') {
    mode = String(req.serve || req.mode || (req.cdn ? 'cdn' : '') || '').trim().toLowerCase();
    cdn = req.cdn != null ? String(req.cdn).trim().toLowerCase() : null;
    if (mode === 'cdn') mode = cdn === 'byo' ? 'byo' : 'courier'; // {cdn:'byo'} shorthand → serve with that CDN
    if (mode === 'serve') mode = cdn === 'byo' ? 'byo' : 'courier';
  }
  switch (mode) {
    case 'courier': return { mode: 'courier', cdn: 'courier', serves: true, measures: true, non_custodial: false };
    case 'byo': return { mode: 'byo', cdn: 'byo', serves: true, measures: true, non_custodial: false };
    case 'tracker': return { mode: 'tracker', cdn: null, serves: false, measures: true, non_custodial: false }; // caller renders, WE count
    case 'external': return { mode: 'external', cdn: null, serves: false, measures: false, non_custodial: true }; // counterparty serves + counts
    default: return { mode: 'none', cdn: null, serves: false, measures: false, non_custodial: false }; // settlement-only
  }
}

/** The moat predicate, surfaced for assertions: does OUR neutral tracker count this mode's impression? */
export function measurementIsOurs(descriptor) {
  return !!(descriptor && descriptor.measures === true);
}

/**
 * CDN backend — resolve a creative SOURCE to a delivery URL. PURE. Courier builds the edge URL from a creative id; BYO
 * passes through the customer's absolute http(s) URL after a shape check. The deep SSRF/allow-list enforcement is a
 * wiring concern (safeFetch at serve time); this rejects the obvious: non-absolute, non-http(s), and — when `ownHosts`
 * is supplied — a BYO url pointing back at our OWN hosts (so a customer can't launder a request through our origin).
 * @param {{cdn, id?, url?}} source  @param {{courierBase?, ownHosts?}} opts
 * @returns {{ok:true, url, cdn} | {ok:false, reason}}
 */
export function resolveCreative(source, opts = {}) {
  const s = (source && typeof source === 'object') ? source : {};
  const cdn = String(s.cdn || 'courier').trim().toLowerCase();
  if (cdn === 'courier') {
    const id = String(s.id || '').trim();
    if (!id || !/^[A-Za-z0-9._-]{1,128}$/.test(id)) return { ok: false, reason: 'bad_creative_id' };
    const base = String(opts.courierBase || '').replace(/\/$/, '');
    return { ok: true, cdn: 'courier', url: base + '/c/' + id };
  }
  if (cdn === 'byo') {
    const url = String(s.url || '').trim();
    let u; try { u = new URL(url); } catch { return { ok: false, reason: 'bad_url' }; }
    if (u.protocol !== 'http:' && u.protocol !== 'https:') return { ok: false, reason: 'bad_scheme' };
    const own = Array.isArray(opts.ownHosts) ? opts.ownHosts.map((h) => String(h).toLowerCase()) : [];
    if (own.includes(u.hostname.toLowerCase())) return { ok: false, reason: 'own_host_not_allowed' }; // no laundering through us
    return { ok: true, cdn: 'byo', url: u.toString() };
  }
  return { ok: false, reason: 'unknown_cdn' };
}

/** Duck-type an object as a Fulfillment adapter: authorize(clear)→handle, confirm(handle)→delivered, close(handle). */
export function isFulfillment(a) {
  return !!(a && typeof a.authorize === 'function' && typeof a.confirm === 'function' && typeof a.close === 'function');
}
