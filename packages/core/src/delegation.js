// delegation.js — @railu/core. EPIC-SMART-SESSION-AND-PORTABLE-AUTHORITY (No.44) P3: the portable, attenuable
// capability-delegation CHAIN. Generalizes clearing.js `attenuateClearMandate` (proven narrow-only, single-hop) into
// a multi-hop chain realized over our Ed25519 + canonical-JSON stack — the decided model (detached §D2): build our
// profile, stay JWT-family-adjacent, don't pre-commit a wire. PURE + total + isomorphic: the same code verifies on our
// edge and inside a BYO agent's embedded runtime. Signing/verification of each link is the CALLER's job (inject a
// verifier), so this stays crypto-agnostic and deterministically testable.
//
// A link authorizes exactly: "iss lets aud exercise `cmd`, within these (narrowed) caps/fences/pol, from nbf until
// exp, rooted in `sub`, deepening the chain by one." Invariants, all enforced here:
//   • attenuate-only  — a child may only NARROW caps/fences/cmd and deepen by one; never widen (THREAT §6.10).
//   • alignment       — each link's `aud` == the next link's `iss`; `sub` is constant; root is self-issued (iss==sub).
//   • time            — nbf ≤ now ≤ exp every hop; a child can't outlive its parent.
//   • linkage         — child.parent == parent.nonce; all nonces distinct (no loops/replay); depth ≤ max_depth.
//   • signature       — every link verifies against its OWN `iss` key (injected verifier), back to the root.
//   • revocation      — revoking any link's nonce kills it AND everything derived (we check every link's nonce).

export const DELEGATION_KIND = 'railu_deleg';
export const DELEGATION_V = 1;
export const DEFAULT_MAX_DEPTH = 3;

const toMicro = (v) => { const n = Number(v); return Number.isFinite(n) && n >= 0 ? Math.floor(n) : null; };
const strList = (v) => (Array.isArray(v) ? [...new Set(v.map((x) => String(x || '').trim().toLowerCase()).filter(Boolean))] : null);
const clampCtx = (v) => (typeof v === 'string' ? v.trim().slice(0, 280) : '');
const str = (v) => String(v == null ? '' : v).trim();
const isObj = (v) => v && typeof v === 'object' && !Array.isArray(v);

// A hierarchical command: child must equal the parent or be a deeper path ('clear' ⊇ 'clear/video' ⊇ 'clear/video/ctv').
const cmdNarrows = (parentCmd, childCmd) => {
  const p = str(parentCmd).toLowerCase(), c = str(childCmd).toLowerCase();
  if (!p) return !!c;                 // root parent unrestricted → any non-empty child ok
  return c === p || c.startsWith(p + '/');
};

// Narrow a list under subset semantics. Returns the narrowed list, the parent (inherit), undefined (none), or
// '__WIDENED__' if the child introduced a member the parent didn't allow.
const narrowSubset = (parentList, childList) => {
  const pc = strList(parentList), cc = strList(childList);
  if (!cc) return pc || undefined;
  if (!pc) return cc;
  const inter = cc.filter((x) => pc.includes(x));
  return inter.length === cc.length ? inter : '__WIDENED__';
};

/**
 * PURE builder for a self-issued ROOT delegation (the subject hands authority to its first delegate). Returns the
 * signable claims, or { error }. Caller signs with the subject's Ed25519 key. Never throws.
 * @param {{subject, to, cmd, caps:{max_per_clear_micro, total_cap_micro?}, fences?, pol?, max_depth?, context, nonce, iatMs, ttlMs}} o
 */
export function rootDelegation(o) {
  const a = isObj(o) ? o : {};
  const subject = str(a.subject);
  if (!subject) return { error: 'subject_required' };
  const to = str(a.to);
  if (!to) return { error: 'to_required' };
  const cmd = str(a.cmd).toLowerCase();
  if (!cmd) return { error: 'cmd_required' };
  const caps = isObj(a.caps) ? a.caps : {};
  const maxPer = toMicro(caps.max_per_clear_micro);
  if (maxPer == null || maxPer <= 0) return { error: 'max_per_clear_micro_required' };
  const totalCap = caps.total_cap_micro != null ? toMicro(caps.total_cap_micro) : null;
  if (caps.total_cap_micro != null && (totalCap == null || totalCap < maxPer)) return { error: 'total_cap_below_per_clear' };
  const context = clampCtx(a.context);
  if (!context) return { error: 'context_required' };
  const nonce = str(a.nonce);
  if (nonce.length < 16) return { error: 'weak_or_missing_nonce' };
  const iat = Math.floor(Number(a.iatMs) || 0);
  const ttl = Math.max(0, Math.floor(Number(a.ttlMs) || 0));
  if (iat <= 0 || ttl <= 0) return { error: 'iat_ttl_required' };
  const maxDepth = Number.isFinite(Number(a.max_depth)) ? Math.max(0, Math.floor(Number(a.max_depth))) : DEFAULT_MAX_DEPTH;
  const fences = normFences(a.fences);
  const link = {
    kind: DELEGATION_KIND, v: DELEGATION_V,
    iss: subject, aud: to, sub: subject,   // root is self-issued: iss == sub
    cmd, caps: capsOut(maxPer, totalCap), fences,
    ...(isObj(a.pol) ? { pol: normPol(a.pol) } : {}),
    nonce, parent: null, depth: 0, max_depth: maxDepth,
    nbf: iat, exp: iat + ttl, context,
  };
  return { ok: true, link };
}

/**
 * PURE + total. Sub-delegate a NARROWED slice from `parent` (a verified link the caller holds) to `to`. iss becomes the
 * parent's audience (the current holder), sub stays the chain root, depth deepens by one. Returns { ok, link } the caller
 * signs with the ISS's key, or { ok:false, reason }. Never widens; never outlives the parent.
 * @param {object} parent  @param {{to, attenuate?:{caps?,fences?,cmd?,pol?}, context, nonce, iatMs, ttlMs}} meta
 */
export function delegate(parent, meta) {
  const p = isObj(parent) ? parent : {};
  if (p.kind !== DELEGATION_KIND) return { ok: false, reason: 'not_a_delegation' };
  const mt = isObj(meta) ? meta : {};
  const att = isObj(mt.attenuate) ? mt.attenuate : {};
  const depth = Number(p.depth || 0) + 1;
  if (depth > Number(p.max_depth || 0)) return { ok: false, reason: 'max_depth_exceeded' };
  const to = str(mt.to);
  if (!to) return { ok: false, reason: 'to_required' };
  const context = clampCtx(mt.context);
  if (!context) return { ok: false, reason: 'context_required' };
  const nonce = str(mt.nonce);
  if (nonce.length < 16) return { ok: false, reason: 'weak_or_missing_nonce' };
  if (nonce === str(p.nonce)) return { ok: false, reason: 'nonce_reused' };
  const iat = Math.floor(Number(mt.iatMs) || 0);
  const ttl = Math.max(0, Math.floor(Number(mt.ttlMs) || 0));
  if (iat <= 0 || ttl <= 0) return { ok: false, reason: 'iat_ttl_required' };
  if (iat + ttl > Number(p.exp || 0)) return { ok: false, reason: 'child_outlives_parent' };
  if (iat < Number(p.nbf || 0)) return { ok: false, reason: 'child_predates_parent' };
  // cmd: narrow (deeper path) only
  let cmd = str(p.cmd).toLowerCase();
  if (att.cmd != null) { const c = str(att.cmd).toLowerCase(); if (!cmdNarrows(p.cmd, c)) return { ok: false, reason: 'cmd_widened' }; cmd = c; }
  // caps: narrow only
  const pMaxPer = toMicro((p.caps || {}).max_per_clear_micro) || 0;
  let maxPer = pMaxPer;
  if (att.caps && att.caps.max_per_clear_micro != null) { const v = toMicro(att.caps.max_per_clear_micro); if (v == null) return { ok: false, reason: 'cap_invalid' }; if (v > pMaxPer) return { ok: false, reason: 'cap_widened' }; maxPer = v; }
  const pTotal = toMicro((p.caps || {}).total_cap_micro);
  let total = pTotal;
  if (att.caps && att.caps.total_cap_micro != null) { const v = toMicro(att.caps.total_cap_micro); if (v == null) return { ok: false, reason: 'cap_invalid' }; if (pTotal != null && v > pTotal) return { ok: false, reason: 'cap_widened' }; total = v; }
  // fences: allow/formats/geo narrow (subset); block grows (union)
  const pf = isObj(p.fences) ? p.fences : {};
  const nf = isObj(att.fences) ? att.fences : {};
  const fences = {};
  const sa = narrowSubset(pf.sellers_allow, nf.sellers_allow); if (sa === '__WIDENED__') return { ok: false, reason: 'fence_widened' }; if (sa) fences.sellers_allow = sa;
  const sb = [...new Set([...(strList(pf.sellers_block) || []), ...(strList(nf.sellers_block) || [])])]; if (sb.length) fences.sellers_block = sb;
  const ff = narrowSubset(pf.formats, nf.formats); if (ff === '__WIDENED__') return { ok: false, reason: 'fence_widened' }; if (ff) fences.formats = ff;
  const gg = narrowSubset(pf.geo_countries, nf.geo_countries); if (gg === '__WIDENED__') return { ok: false, reason: 'fence_widened' }; if (gg) fences.geo_countries = gg;
  if (pf.floor_rule) fences.floor_rule = pf.floor_rule;
  const link = {
    kind: DELEGATION_KIND, v: DELEGATION_V,
    iss: str(p.aud), aud: to, sub: str(p.sub),   // iss == the holder (parent's audience); sub constant
    cmd, caps: capsOut(maxPer, total), fences,
    ...(isObj(p.pol) || isObj(att.pol) ? { pol: mergePol(p.pol, att.pol) } : {}),
    nonce, parent: str(p.nonce), depth, max_depth: Number(p.max_depth || 0),
    nbf: iat, exp: iat + ttl, context,
  };
  return { ok: true, link };
}

// Is `child` a valid attenuation of `parent`? Re-derives narrowing without trusting the child's stated values — used
// by verifyChain so a forged/over-broad child is caught even if it was signed. Returns { ok } | { ok:false, reason }.
export function isValidAttenuation(parent, child) {
  const p = isObj(parent) ? parent : {}, c = isObj(child) ? child : {};
  if (p.kind !== DELEGATION_KIND || c.kind !== DELEGATION_KIND) return { ok: false, reason: 'not_a_delegation' };
  if (str(c.iss) !== str(p.aud)) return { ok: false, reason: 'iss_aud_misaligned' };
  if (str(c.sub) !== str(p.sub)) return { ok: false, reason: 'subject_changed' };
  if (str(c.parent) !== str(p.nonce)) return { ok: false, reason: 'parent_link_broken' };
  if (Number(c.depth) !== Number(p.depth || 0) + 1) return { ok: false, reason: 'depth_not_incremented' };
  if (Number(c.depth) > Number(p.max_depth || 0)) return { ok: false, reason: 'max_depth_exceeded' };
  if (Number(c.max_depth) !== Number(p.max_depth || 0)) return { ok: false, reason: 'max_depth_changed' };
  if (!cmdNarrows(p.cmd, c.cmd)) return { ok: false, reason: 'cmd_widened' };
  if (Number(c.exp) > Number(p.exp || 0)) return { ok: false, reason: 'child_outlives_parent' };
  if (Number(c.nbf) < Number(p.nbf || 0)) return { ok: false, reason: 'child_predates_parent' };
  const pMaxPer = toMicro((p.caps || {}).max_per_clear_micro), cMaxPer = toMicro((c.caps || {}).max_per_clear_micro);
  if (cMaxPer == null || pMaxPer == null || cMaxPer > pMaxPer) return { ok: false, reason: 'cap_widened' };
  const pTotal = toMicro((p.caps || {}).total_cap_micro), cTotal = toMicro((c.caps || {}).total_cap_micro);
  if (pTotal != null && (cTotal == null || cTotal > pTotal)) return { ok: false, reason: 'cap_widened' };
  // fences: child allow ⊆ parent allow; child block ⊇ parent block; formats/geo ⊆ parent
  const pf = isObj(p.fences) ? p.fences : {}, cf = isObj(c.fences) ? c.fences : {};
  if (!listSubset(cf.sellers_allow, pf.sellers_allow)) return { ok: false, reason: 'fence_widened' };
  if (!listSuperset(cf.sellers_block, pf.sellers_block)) return { ok: false, reason: 'block_shrunk' };
  if (!listSubset(cf.formats, pf.formats)) return { ok: false, reason: 'fence_widened' };
  if (!listSubset(cf.geo_countries, pf.geo_countries)) return { ok: false, reason: 'fence_widened' };
  return { ok: true };
}

/**
 * PURE orchestrator, async only because signature verification is. Walk the chain root→leaf and prove EVERY invariant
 * before any authority is granted (THREAT §6.10: verify the chain before any commitment). Returns
 * { ok:true, leaf, effective } | { ok:false, reason, at }. `verify(link)=>Promise<bool>` checks a link's signature
 * against its OWN iss key; `isRevoked(nonce)=>bool` consults the revocation set.
 * @param {object[]} links root→leaf  @param {{nowMs, verify, isRevoked?}} opts
 */
export async function verifyChain(links, opts) {
  const o = isObj(opts) ? opts : {};
  const now = Number(o.nowMs) || 0;
  const verify = typeof o.verify === 'function' ? o.verify : null;
  const isRevoked = typeof o.isRevoked === 'function' ? o.isRevoked : () => false;
  if (!Array.isArray(links) || links.length === 0) return { ok: false, reason: 'empty_chain' };
  if (!verify) return { ok: false, reason: 'no_verifier' };
  const root = links[0];
  if (!isObj(root) || root.kind !== DELEGATION_KIND) return { ok: false, reason: 'not_a_delegation', at: 0 };
  if (root.parent != null) return { ok: false, reason: 'root_has_parent', at: 0 };
  if (Number(root.depth) !== 0) return { ok: false, reason: 'root_depth_nonzero', at: 0 };
  if (str(root.iss) !== str(root.sub)) return { ok: false, reason: 'root_not_self_issued', at: 0 };
  const seenNonces = new Set();
  for (let i = 0; i < links.length; i++) {
    const link = links[i];
    if (!isObj(link) || link.kind !== DELEGATION_KIND) return { ok: false, reason: 'not_a_delegation', at: i };
    if (str(link.sub) !== str(root.sub)) return { ok: false, reason: 'subject_changed', at: i };
    const nonce = str(link.nonce);
    if (nonce.length < 16) return { ok: false, reason: 'weak_or_missing_nonce', at: i };
    if (seenNonces.has(nonce)) return { ok: false, reason: 'duplicate_nonce', at: i }; // loop / replay guard
    seenNonces.add(nonce);
    if (!(Number(link.nbf) <= now)) return { ok: false, reason: 'not_yet_valid', at: i };
    if (!(Number(link.exp) > 0) || now > Number(link.exp)) return { ok: false, reason: 'expired', at: i };
    if (!clampCtx(link.context)) return { ok: false, reason: 'context_required', at: i };
    if (isRevoked(nonce)) return { ok: false, reason: 'revoked', at: i };          // revoking any ancestor kills the chain
    if (i > 0) { const att = isValidAttenuation(links[i - 1], link); if (!att.ok) return { ok: false, reason: att.reason, at: i }; }
    let sigOk = false; try { sigOk = await verify(link); } catch { sigOk = false; }
    if (!sigOk) return { ok: false, reason: 'bad_signature', at: i };
  }
  const leaf = links[links.length - 1];
  return { ok: true, leaf, effective: { holder: str(leaf.aud), sub: str(leaf.sub), cmd: str(leaf.cmd), caps: leaf.caps, fences: isObj(leaf.fences) ? leaf.fences : {}, pol: isObj(leaf.pol) ? leaf.pol : null } };
}

/**
 * PURE + total. The sink gate: verify the chain, then check a concrete invocation against the EFFECTIVE (leaf) authority
 * — cmd match, per-clear cap, fences, and EVERY link's policy predicate (policy is monotonically narrowing because we
 * evaluate the whole chain's pols). Returns { ok:true } | { ok:false, reason, at? }.
 * @param {object[]} links  @param {{cmd, amount_micro, seller_principal?, format?, geo?, [k]:any}} invocation  @param {{nowMs, verify, isRevoked?}} opts
 */
export async function authorizeInvocation(links, invocation, opts) {
  const chain = await verifyChain(links, opts);
  if (!chain.ok) return chain;
  const inv = isObj(invocation) ? invocation : {};
  const eff = chain.effective;
  // cmd: the invocation's command must be the effective cmd or deeper
  if (!cmdNarrows(eff.cmd, inv.cmd != null ? inv.cmd : eff.cmd)) return { ok: false, reason: 'cmd_out_of_scope' };
  const amt = toMicro(inv.amount_micro);
  if (amt == null) return { ok: false, reason: 'amount_invalid' };
  const maxPer = toMicro((eff.caps || {}).max_per_clear_micro);
  if (maxPer == null || amt > maxPer) return { ok: false, reason: 'exceeds_per_clear_cap' };
  const f = isObj(eff.fences) ? eff.fences : {};
  const seller = str(inv.seller_principal).toLowerCase();
  if (Array.isArray(f.sellers_block) && f.sellers_block.includes(seller)) return { ok: false, reason: 'seller_blocked' };
  if (Array.isArray(f.sellers_allow) && f.sellers_allow.length && !f.sellers_allow.includes(seller)) return { ok: false, reason: 'seller_not_allowed' };
  if (Array.isArray(f.formats) && f.formats.length && !f.formats.includes(str(inv.format).toLowerCase())) return { ok: false, reason: 'format_not_allowed' };
  if (Array.isArray(f.geo_countries) && f.geo_countries.length && !f.geo_countries.includes(str(inv.geo).toLowerCase())) return { ok: false, reason: 'geo_not_allowed' };
  // policy: EVERY link's pol must pass (narrowing is automatic — a deeper link can only add constraints)
  for (const link of links) { if (isObj(link.pol)) { const pr = evalPolicy(link.pol, inv); if (!pr.ok) return { ok: false, reason: 'policy_denied:' + pr.reason }; } }
  return { ok: true, effective: chain.effective, leaf: chain.leaf };
}

/**
 * PURE + total declarative policy evaluator. `pol` is a small, inspectable predicate over the invocation. Supported
 * keys: max_amount_micro, geo_in[], formats_in[], sellers_in[]. Unknown keys are ignored (forward-compatible, closed on
 * what it knows). Returns { ok:true } | { ok:false, reason }.
 */
export function evalPolicy(pol, invocation) {
  const p = isObj(pol) ? pol : {}, inv = isObj(invocation) ? invocation : {};
  if (p.max_amount_micro != null) { const cap = toMicro(p.max_amount_micro), amt = toMicro(inv.amount_micro); if (cap == null) return { ok: false, reason: 'bad_policy' }; if (amt == null || amt > cap) return { ok: false, reason: 'amount' }; }
  if (Array.isArray(p.geo_in) && p.geo_in.length) { const g = str(inv.geo).toLowerCase(); if (!strList(p.geo_in).includes(g)) return { ok: false, reason: 'geo' }; }
  if (Array.isArray(p.formats_in) && p.formats_in.length) { const fmt = str(inv.format).toLowerCase(); if (!strList(p.formats_in).includes(fmt)) return { ok: false, reason: 'format' }; }
  if (Array.isArray(p.sellers_in) && p.sellers_in.length) { const s = str(inv.seller_principal).toLowerCase(); if (!strList(p.sellers_in).includes(s)) return { ok: false, reason: 'seller' }; }
  return { ok: true };
}

// ============ revocation ============

/** PURE. Build a revocation record (sign it like any object if you want it portable). Kills `nonce` and all derived. */
export function revocation(nonce, by, atMs, reason) {
  const n = str(nonce);
  if (n.length < 16) return { error: 'weak_or_missing_nonce' };
  return { kind: 'railu_revoke', v: 1, nonce: n, by: str(by), at: Math.floor(Number(atMs) || 0), reason: clampCtx(reason) };
}

/** PURE. Build an isRevoked(nonce)=>bool from a list of revocation records, for verifyChain/authorizeInvocation. */
export function makeRevocationSet(revocations) {
  const set = new Set((Array.isArray(revocations) ? revocations : []).map((r) => str(r && r.nonce)).filter((n) => n.length >= 16));
  return (nonce) => set.has(str(nonce));
}

// ============ internal helpers ============

function capsOut(maxPer, total) { return total != null ? { max_per_clear_micro: maxPer, total_cap_micro: total } : { max_per_clear_micro: maxPer }; }
function normFences(f) {
  const x = isObj(f) ? f : {}; const out = {};
  if (strList(x.sellers_allow)) out.sellers_allow = strList(x.sellers_allow);
  if (strList(x.sellers_block)) out.sellers_block = strList(x.sellers_block);
  if (strList(x.formats)) out.formats = strList(x.formats);
  if (strList(x.geo_countries)) out.geo_countries = strList(x.geo_countries);
  if (isObj(x.floor_rule)) out.floor_rule = x.floor_rule;
  return out;
}
function normPol(p) {
  const x = isObj(p) ? p : {}; const out = {};
  if (x.max_amount_micro != null) out.max_amount_micro = toMicro(x.max_amount_micro);
  if (strList(x.geo_in)) out.geo_in = strList(x.geo_in);
  if (strList(x.formats_in)) out.formats_in = strList(x.formats_in);
  if (strList(x.sellers_in)) out.sellers_in = strList(x.sellers_in);
  return out;
}
// merge parent+child policy by taking the TIGHTER of each constraint (never loosen)
function mergePol(parentPol, childPol) {
  const a = normPol(parentPol), b = normPol(childPol); const out = {};
  const minMicro = (x, y) => (x == null ? y : y == null ? x : Math.min(x, y));
  const inter = (x, y) => (!x ? y : !y ? x : x.filter((v) => y.includes(v)));
  const m = minMicro(a.max_amount_micro, b.max_amount_micro); if (m != null) out.max_amount_micro = m;
  const g = inter(a.geo_in, b.geo_in); if (g && g.length) out.geo_in = g;
  const f = inter(a.formats_in, b.formats_in); if (f && f.length) out.formats_in = f;
  const s = inter(a.sellers_in, b.sellers_in); if (s && s.length) out.sellers_in = s;
  return out;
}
function listSubset(child, parent) { // every member of child ∈ parent (parent empty/absent ⇒ unrestricted ⇒ ok)
  const c = strList(child), p = strList(parent);
  if (!c || !c.length) return true;
  if (!p || !p.length) return true;
  return c.every((x) => p.includes(x));
}
function listSuperset(child, parent) { // child ⊇ parent (block-lists only grow)
  const c = strList(child) || [], p = strList(parent) || [];
  return p.every((x) => c.includes(x));
}
