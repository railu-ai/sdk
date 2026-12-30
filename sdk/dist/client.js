// client.ts — the ergonomic, hand-written Railu client over the /v1 REST surface.
//
// Every request/response type below is DERIVED from ./generated/schema.ts (which is
// generated from the /v1 OpenAPI contract), so a contract change surfaces as a compile
// error here, not a runtime surprise. Nothing is hand-retyped.
import { RailuError } from './errors.js';
import { verifyReceipt as verifyReceiptOffline, verifyDealRecord as verifyDealRecordOffline } from './verify.js';
/** Epic 128 P1: inputs may be camelCase or snake_case; the wire is snake_case. Top-level keys only (nested objects such
 * as `ext` or a targeting overlay are passed through as given). A key already in snake_case wins over its camel twin. */
export const toSnakeKeys = (body) => {
    if (!body || typeof body !== 'object' || Array.isArray(body))
        return body;
    const out = {};
    const src = body;
    for (const [k, v] of Object.entries(src)) {
        const sk = k.replace(/[A-Z]/g, (c) => '_' + c.toLowerCase());
        if (sk !== k && Object.prototype.hasOwnProperty.call(src, sk))
            continue;
        out[sk] = v;
    }
    return out;
};
/** True for a non-null, non-array object — the base shape every JSON response here must have. */
const isRecord = (b) => typeof b === 'object' && b !== null && !Array.isArray(b);
/** Build the optional query string for the glass-box log endpoints (section/actor/since). */
const logQuery = (f) => {
    const q = new URLSearchParams();
    if (f.section)
        q.set('section', f.section);
    if (f.actor)
        q.set('actor', f.actor);
    if (f.since != null)
        q.set('since', String(f.since));
    const s = q.toString();
    return s ? '?' + s : '';
};
/**
 * Retry policy, keyed on method, kept as an obviously-correct pure helper so the
 * money-safety rule is testable in isolation: retry ONLY idempotent GETs. A POST
 * (create/certify/promote/register) is NEVER retried — a 429/timeout on a write
 * must surface to the caller so the SDK can never double-spend.
 */
export function isRetryable(method, status) {
    return method === 'GET' && status === 429;
}
const RETRY_BACKOFF_MS = 200;
// Epic 166: the Discover filters as query parameters (booleans as 1, camelCase to the contract's names).
function discoverQuery(i) {
    const n = (x) => (x != null ? String(x) : undefined);
    return { q: i.q, format: i.format, geo: i.geo, category: i.category, min_fit: n(i.minFit), min_volume: n(i.minVolume), trading: i.trading ? '1' : undefined, new: i.new, verified: i.verified ? '1' : undefined, invited: i.invited ? '1' : undefined, sort: i.sort, limit: n(i.limit), cursor: i.cursor };
}
export class Railu {
    baseUrl;
    token;
    fetchImpl;
    timeoutMs;
    constructor(opts = {}) {
        this.baseUrl = (opts.baseUrl ?? 'https://api.railu.ai').replace(/\/+$/, '');
        this.token = opts.token;
        this.fetchImpl = opts.fetch ?? globalThis.fetch;
        this.timeoutMs = opts.timeoutMs ?? 10000;
        if (typeof this.fetchImpl !== 'function') {
            throw new Error('No fetch implementation available; pass one via { fetch }.');
        }
    }
    // --- Trading ---
    products = {
        /** GET /v1/products — optionally mandate-scoped when a token is set. */
        list: async (brief) => {
            const query = {};
            if (brief?.formats?.length)
                query.formats = brief.formats.join(',');
            if (brief?.geo?.length)
                query.geo = brief.geo.join(',');
            if (brief?.minDuration !== undefined)
                query.min_duration = brief.minDuration;
            if (brief?.maxDuration !== undefined)
                query.max_duration = brief.maxDuration;
            const res = await this.request({
                method: 'GET',
                path: '/v1/products',
                query: {
                    formats: query.formats,
                    geo: query.geo,
                    min_duration: query.min_duration?.toString(),
                    max_duration: query.max_duration?.toString(),
                },
                validate: (b) => isRecord(b) && Array.isArray(b.products),
            });
            return res.products;
        },
    };
    mediaBuys = {
        /**
         * POST /v1/media-buys — 201. NEVER auto-retried (money safety).
         * `flightStart`/`flightEnd`/`pacing` are optional; when omitted the wire body is
         * exactly `{product_ids, budget}` (the server applies its own defaults).
         */
        create: async (input) => {
            const body = {
                product_ids: input.productIds ?? [],
                budget: input.budget,
            };
            if (input.flightStart !== undefined)
                body.flight_start = input.flightStart;
            if (input.flightEnd !== undefined)
                body.flight_end = input.flightEnd;
            if (input.pacing !== undefined)
                body.pacing = input.pacing;
            if (input.targetingOverlay !== undefined)
                body.targeting_overlay = input.targetingOverlay;
            if (input.creatives !== undefined)
                body.creatives = input.creatives;
            if (input.creativeAssignments !== undefined)
                body.creative_assignments = input.creativeAssignments;
            if (input.dealId !== undefined)
                body.deal_id = input.dealId;
            if (input.idempotencyKey !== undefined)
                body.idempotency_key = input.idempotencyKey;
            return this.request({
                method: 'POST',
                path: '/v1/media-buys',
                body,
                validate: (b) => isRecord(b) && typeof b.media_buy_id === 'string',
            });
        },
        /** GET /v1/media-buys/{id}/delivery — owner-only. */
        delivery: async (mediaBuyId) => {
            return this.request({
                method: 'GET',
                path: `/v1/media-buys/${encodeURIComponent(mediaBuyId)}/delivery`,
                validate: (b) => isRecord(b) && typeof b.impressions === 'number',
            });
        },
        /** GET /v1/media-buys/{id}/impressions — one page of the whole per-impression ledger (owner-only, no row cap). Pass `next_cursor` back as `cursor` until it is null. */
        impressions: async (mediaBuyId, opts = {}) => {
            return this.request({
                method: 'GET',
                path: `/v1/media-buys/${encodeURIComponent(mediaBuyId)}/impressions`,
                query: { cursor: opts.cursor, limit: opts.limit != null ? String(opts.limit) : undefined, outcome: opts.outcome },
                validate: isRecord,
            });
        },
        /** GET /v1/media-buys/{id}/impressions.csv — the whole ledger as CSV text (every page). */
        impressionsCsv: async (mediaBuyId, opts = {}) => this.fetchRaw(`/v1/media-buys/${encodeURIComponent(mediaBuyId)}/impressions.csv` + (opts.outcome ? '?outcome=' + opts.outcome : '')),
        /** POST /v1/media-buys/{id}/outcomes/aggregate — a model, clean-room or lift-study result for the buy, its own column. */
        uploadAggregateOutcome: async (mediaBuyId, input) => this.request({ method: 'POST', path: `/v1/media-buys/${encodeURIComponent(mediaBuyId)}/outcomes/aggregate`, body: input, validate: isRecord }),
        /** PATCH /v1/media-buys/{id}/outcomes — the buy's attribution windows (click_days, view_days). */
        setOutcomesLookback: async (mediaBuyId, input) => this.request({ method: 'PATCH', path: `/v1/media-buys/${encodeURIComponent(mediaBuyId)}/outcomes`, body: input, validate: isRecord }),
        /** GET /v1/media-buys/{id}/outcomes — Prove: outcomes, one column per source and model, CPA and ROAS against signed spend. */
        outcomes: async (mediaBuyId) => this.request({ method: 'GET', path: `/v1/media-buys/${encodeURIComponent(mediaBuyId)}/outcomes`, validate: (b) => isRecord(b) && Array.isArray(b.columns) }),
        /** GET /v1/media-buys/{id}/pacing — owner-only pacing state. */
        pacing: async (mediaBuyId) => {
            return this.request({
                method: 'GET',
                path: `/v1/media-buys/${encodeURIComponent(mediaBuyId)}/pacing`,
                validate: (b) => isRecord(b) && typeof b.strategy === 'string',
            });
        },
        /** GET /v1/media-buys — your media buys. */
        list: async () => {
            const res = await this.request({ method: 'GET', path: '/v1/media-buys', validate: (b) => isRecord(b) && Array.isArray(b.media_buys) });
            return res.media_buys;
        },
        /** POST /v1/media-buys/batch — create several media buys in one call (never auto-retried). */
        batch: async (input) => this.request({ method: 'POST', path: '/v1/media-buys/batch', body: input, validate: isRecord }),
        /** POST /v1/media-buys/{id} — update a media buy (pause/resume/cancel, budget, pacing, flight). */
        update: async (mediaBuyId, input) => this.request({ method: 'POST', path: `/v1/media-buys/${encodeURIComponent(mediaBuyId)}`, body: input, validate: (b) => isRecord(b) && typeof b.media_buy_id === 'string' }),
        /** POST /v1/performance-feedback — report how a media buy performed (performance_index; 1.0 = expected). */
        feedback: async (input) => this.request({ method: 'POST', path: '/v1/performance-feedback', body: input, validate: isRecord }),
        /** POST /v1/media-buys/{id}/conversions — report your own first-party conversions for an incrementality holdout. A write; NOT auto-retried. */
        reportConversions: async (mediaBuyId, input) => this.request({ method: 'POST', path: `/v1/media-buys/${encodeURIComponent(mediaBuyId)}/conversions`, body: input, validate: isRecord }),
        /** GET /v1/media-buys/{id}/incrementality — test-vs-control CVR and lift readout (owner-only). */
        /** GET /v1/media-buys/{id}/intent — how delivery compares with the buy's brief (advisory). */
        intent: async (mediaBuyId) => this.request({ method: 'GET', path: `/v1/media-buys/${encodeURIComponent(mediaBuyId)}/intent`, validate: isRecord }),
        /** PATCH /v1/media-buys/{id} — the same update as `update` (POST). */
        patch: async (mediaBuyId, input) => this.request({ method: 'PATCH', path: `/v1/media-buys/${encodeURIComponent(mediaBuyId)}`, body: input, validate: isRecord }),
        incrementality: async (mediaBuyId) => this.request({ method: 'GET', path: `/v1/media-buys/${encodeURIComponent(mediaBuyId)}/incrementality`, validate: isRecord }),
    };
    // --- Tasks (AdCP human-in-the-loop: get + resolve input-required tasks) ---
    tasks = {
        /** GET /v1/tasks/{context_id} — a task's state (e.g. input_required for over-mandate approvals). */
        get: async (contextId) => this.request({ method: 'GET', path: `/v1/tasks/${encodeURIComponent(contextId)}`, validate: isRecord }),
        /** POST /v1/tasks/{context_id} — resolve a task (e.g. approve | reject). */
        resolve: async (contextId, input) => this.request({ method: 'POST', path: `/v1/tasks/${encodeURIComponent(contextId)}`, body: input, validate: isRecord }),
    };
    // --- Privacy (data-subject requests) ---
    privacy = {
        /** POST /v1/privacy/request — submit a privacy / data-subject request. */
        request: async (input) => this.request({ method: 'POST', path: '/v1/privacy/request', body: input, validate: isRecord }),
    };
    // --- Connect (self-serve credential lifecycle) ---
    connect = {
        /** POST /v1/connect/register — mints a sandbox credential. */
        register: async (input) => {
            const body = {};
            if (input?.name !== undefined)
                body.name = input.name;
            if (input?.role !== undefined)
                body.role = input.role;
            if (input?.advertiserDomains !== undefined) {
                body.advertiser_domains = input.advertiserDomains;
            }
            if (input?.inviteCode !== undefined)
                body.invite_code = input.inviteCode;
            if (input?.email !== undefined)
                body.email = input.email;
            return this.request({
                method: 'POST',
                path: '/v1/connect/register',
                body,
                validate: (b) => isRecord(b) && typeof b.token === 'string',
            });
        },
        /** GET /v1/connect/status — masked view of the calling credential. */
        status: async () => {
            return this.request({ method: 'GET', path: '/v1/connect/status', validate: isRecord });
        },
        /** POST /v1/connect/certify — certify from a real sandbox delivery. */
        certify: async (input) => {
            const body = { media_buy_id: input.mediaBuyId };
            return this.request({
                method: 'POST',
                path: '/v1/connect/certify',
                body,
                validate: (b) => isRecord(b) && typeof b.ok === 'boolean',
            });
        },
        /** POST /v1/connect/promote — promote a certified sandbox credential to live. */
        promote: async () => {
            return this.request({
                method: 'POST',
                path: '/v1/connect/promote',
                validate: (b) => isRecord(b) && typeof b.token === 'string',
            });
        },
        /**
         * Convenience: register, then return a NEW Railu bound to the minted sandbox
         * token (same baseUrl/fetch/timeout). `const sandbox = await railu.connect.onboard()`
         * then `sandbox.mediaBuys.create(...)` just works.
         */
        onboard: async (input) => {
            const reg = await this.connect.register(input);
            return new Railu({
                baseUrl: this.baseUrl,
                token: reg.token,
                fetch: this.fetchImpl,
                timeoutMs: this.timeoutMs,
            });
        },
    };
    // --- Proof block (measure a delivery you serve elsewhere) ---
    proof = {
        /** POST /v1/proof/measure — mint an iid + /track tags for delivery served anywhere. A write; NOT auto-retried. */
        measure: async () => this.request({ method: 'POST', path: '/v1/proof/measure', validate: (b) => isRecord(b) && typeof b.iid === 'string' }),
        /** GET /v1/proof/{iid} — redacted confirmation status (never buy/principal/creative/pricing). */
        get: async (iid) => this.request({ method: 'GET', path: `/v1/proof/${encodeURIComponent(iid)}`, validate: (b) => isRecord(b) && typeof b.status === 'string' }),
        /** GET /v1/proof/report — owner-scoped Proof usage. */
        report: async () => this.request({ method: 'GET', path: '/v1/proof/report', validate: (b) => isRecord(b) && typeof b.measured === 'number' }),
    };
    // --- Trust block (invalid-traffic assessment) ---
    trust = {
        /** POST /v1/trust/assess — allow/block verdict for a request from your own stack. A write; NOT auto-retried. */
        assess: async (signals = {}) => this.request({ method: 'POST', path: '/v1/trust/assess', body: signals, validate: (b) => isRecord(b) && typeof b.ok === 'boolean' }),
        /** GET /v1/trust/report — owner-scoped Trust usage. */
        report: async () => this.request({ method: 'GET', path: '/v1/trust/report', validate: (b) => isRecord(b) && typeof b.assessed === 'number' }),
    };
    // --- Campaign server (managed buying, Phase 1). Owner-scoped by the bearer principal. ---
    campaign = {
        /** POST /v1/campaigns — create a managed buying campaign (status "draft"). A write; NOT auto-retried. */
        create: async (input) => this.request({ method: 'POST', path: '/v1/campaigns', body: input, validate: (b) => isRecord(b) && typeof b.campaign_id === 'string' }),
        /** GET /v1/campaigns — list the caller's campaigns. */
        list: async () => {
            const res = await this.request({ method: 'GET', path: '/v1/campaigns', validate: (b) => isRecord(b) && Array.isArray(b.campaigns) });
            return res.campaigns;
        },
        /** GET /v1/campaigns/{id}. */
        get: async (campaignId) => this.request({ method: 'GET', path: `/v1/campaigns/${encodeURIComponent(campaignId)}`, validate: (b) => isRecord(b) && typeof b.campaign_id === 'string' }),
        /** POST /v1/campaigns/{id}/run — status → running. */
        run: async (campaignId) => this.request({ method: 'POST', path: `/v1/campaigns/${encodeURIComponent(campaignId)}/run`, validate: (b) => isRecord(b) && typeof b.status === 'string' }),
        // Epic 128 P4: the console's campaign reads
        /** GET /v1/campaigns/{id}/quality — how the impressions you paid for were confirmed, and whether every buy reconciles. */
        quality: async (campaignId) => this.request({ method: 'GET', path: `/v1/campaigns/${encodeURIComponent(campaignId)}/quality`, validate: (b) => isRecord(b) && typeof b.campaign_id === 'string' }),
        /** GET /v1/campaigns/{id}/intent — delivery against the brief (advisory). */
        intent: async (campaignId) => this.request({ method: 'GET', path: `/v1/campaigns/${encodeURIComponent(campaignId)}/intent`, validate: (b) => isRecord(b) && typeof b.campaign_id === 'string' }),
        /** GET /v1/campaigns/{id}/outcomes — the buys' outcome reports, column by column. */
        outcomes: async (campaignId) => this.request({ method: 'GET', path: `/v1/campaigns/${encodeURIComponent(campaignId)}/outcomes`, validate: (b) => isRecord(b) && Array.isArray(b.columns) }),
        /** POST /v1/campaigns/{id}/pause — status → paused. */
        pause: async (campaignId) => this.request({ method: 'POST', path: `/v1/campaigns/${encodeURIComponent(campaignId)}/pause`, validate: (b) => isRecord(b) && typeof b.status === 'string' }),
        /** GET /v1/campaigns/{id}/pace — is it on pace? Campaign and ad set pace (money in integer micros). */
        pace: async (campaignId) => this.request({ method: 'GET', path: `/v1/campaigns/${encodeURIComponent(campaignId)}/pace`, validate: (b) => isRecord(b) && typeof b.state === 'string' }),
        /** GET /v1/campaigns/{id}/delivery — aggregate delivery. */
        delivery: async (campaignId) => this.request({ method: 'GET', path: `/v1/campaigns/${encodeURIComponent(campaignId)}/delivery`, validate: (b) => isRecord(b) && typeof b.campaign_id === 'string' }),
        // Epic 82: the model's writes (P1). Every edit is fenced by the buyer mandate; the response is the whole campaign.
        /** PATCH /v1/campaigns/{id} — name, objective, budget_total, flight dates. */
        update: async (campaignId, input) => this.request({ method: 'PATCH', path: `/v1/campaigns/${encodeURIComponent(campaignId)}`, body: input, validate: (b) => isRecord(b) && typeof b.campaign_id === 'string' }),
        /** POST /v1/campaigns/{id}/ad-sets. */
        addAdSet: async (campaignId, input) => this.request({ method: 'POST', path: `/v1/campaigns/${encodeURIComponent(campaignId)}/ad-sets`, body: input, validate: (b) => isRecord(b) && typeof b.campaign_id === 'string' }),
        /** PATCH /v1/campaigns/{id}/ad-sets/{ad_set_id}. */
        updateAdSet: async (campaignId, adSetId, input) => this.request({ method: 'PATCH', path: `/v1/campaigns/${encodeURIComponent(campaignId)}/ad-sets/${encodeURIComponent(adSetId)}`, body: input, validate: (b) => isRecord(b) && typeof b.campaign_id === 'string' }),
        /** DELETE /v1/campaigns/{id}/ad-sets/{ad_set_id} — an ad set that never spent. */
        removeAdSet: async (campaignId, adSetId) => this.request({ method: 'DELETE', path: `/v1/campaigns/${encodeURIComponent(campaignId)}/ad-sets/${encodeURIComponent(adSetId)}`, validate: (b) => isRecord(b) && typeof b.campaign_id === 'string' }),
        /** POST /v1/campaigns/{id}/ads. */
        addAd: async (campaignId, input) => this.request({ method: 'POST', path: `/v1/campaigns/${encodeURIComponent(campaignId)}/ads`, body: input, validate: (b) => isRecord(b) && typeof b.campaign_id === 'string' }),
        /** PATCH /v1/campaigns/{id}/ads/{ad_id}. */
        updateAd: async (campaignId, adId, input) => this.request({ method: 'PATCH', path: `/v1/campaigns/${encodeURIComponent(campaignId)}/ads/${encodeURIComponent(adId)}`, body: input, validate: (b) => isRecord(b) && typeof b.campaign_id === 'string' }),
        /** DELETE /v1/campaigns/{id}/ads/{ad_id}. */
        removeAd: async (campaignId, adId) => this.request({ method: 'DELETE', path: `/v1/campaigns/${encodeURIComponent(campaignId)}/ads/${encodeURIComponent(adId)}`, validate: (b) => isRecord(b) && typeof b.campaign_id === 'string' }),
        /** POST /v1/campaigns/{id}/agent — ask to move the campaign to another of the owner's buying agents (202: waits for the owner). */
        changeAgent: async (campaignId, principal) => this.request({ method: 'POST', path: `/v1/campaigns/${encodeURIComponent(campaignId)}/agent`, body: { principal }, validate: (b) => isRecord(b) }),
        /** POST /v1/campaigns/from-plan-line — a draft campaign from a plan line's live mandate. */
        fromPlanLine: async (input) => this.request({ method: 'POST', path: '/v1/campaigns/from-plan-line', body: input, validate: (b) => isRecord(b) && typeof b.campaign_id === 'string' }),
    };
    // --- Epic 82: the one model. ---
    model = {
        /** GET /v1/model — every field of the model: type, default, who sets it, what the simple view asks. */
        get: async () => this.request({ method: 'GET', path: '/v1/model', validate: (b) => isRecord(b) && isRecord(b.objects) }),
    };
    // --- Epic 82: the one model, sell side. Supply (the places you sell), offers, house ads, deal groups. Seller-role
    // bearer (deal groups: either side); writes NOT auto-retried. Field reference: GET /v1/model.
    supply = {
        /** GET /v1/supply — the places you sell, with formats, Serve tag and whether the domain is proved. */
        list: async () => {
            const res = await this.request({ method: 'GET', path: '/v1/supply', validate: (b) => isRecord(b) && Array.isArray(b.supply) });
            return res.supply;
        },
        /** POST /v1/supply — add a place; with `floor`, one offer per format at your lowest CPM. */
        create: async (input) => this.request({ method: 'POST', path: '/v1/supply', body: input, validate: (b) => isRecord(b) && isRecord(b.supply) }),
        /** PATCH /v1/supply/{id} — name, kind, domain (a new domain is unproved again). */
        update: async (supplyId, input) => this.request({ method: 'PATCH', path: `/v1/supply/${encodeURIComponent(supplyId)}`, body: input, validate: (b) => isRecord(b) && isRecord(b.supply) }),
        /** DELETE /v1/supply/{id} — the place and its offers. */
        remove: async (supplyId) => this.request({ method: 'DELETE', path: `/v1/supply/${encodeURIComponent(supplyId)}`, validate: (b) => isRecord(b) && b.ok === true }),
        /** POST /v1/supply/{id}/verify (contract 1.37.0) — prove the place now: adagents.json, then ads.txt (a website) or app-ads.txt (an app). Answers `file`, `line`, `checked_at`, `next_check`; a 422 (reason, hint) throws like any other error. */
        verify: async (supplyId, input = {}) => this.request({ method: 'POST', path: `/v1/supply/${encodeURIComponent(supplyId)}/verify`, body: input, validate: (b) => isRecord(b) && typeof b.verified === 'boolean' }),
        /** GET /v1/supply/{id}/attestation (contract 1.37.0) — what the place's ads.txt and app-ads.txt say about you, as the serve last read them: found, missing, unauthorized, could_not_read or not_checked, per file, with when. */
        attestation: async (supplyId) => this.request({ method: 'GET', path: `/v1/supply/${encodeURIComponent(supplyId)}/attestation`, validate: (b) => isRecord(b) && typeof b.state === 'string' && isRecord(b.files) }),
        /** POST /v1/supply/{id}/attestation/check (contract 1.37.0) — read both files again now, through the same cache the serve reads (20 an hour). */
        checkAttestation: async (supplyId) => this.request({ method: 'POST', path: `/v1/supply/${encodeURIComponent(supplyId)}/attestation/check`, validate: (b) => isRecord(b) && b.checked_now === true }),
        /** GET /v1/sites/lookup (contract 1.39.0) — what a site says about itself: its name, kind, languages, whether it has an ads.txt, and its own apps named on its homepage. `read: false` when the homepage could not be read just now. */
        lookupSite: async (domain) => this.request({ method: 'GET', path: '/v1/sites/lookup?domain=' + encodeURIComponent(domain), validate: (b) => isRecord(b) && typeof b.domain === 'string' && typeof b.ads_txt === 'string' && Array.isArray(b.apps) }),
        /** GET /v1/supply/fill — why your deals and lines did not fill (no buyer bid, buyer side, below floor, another line); aggregate only. */
        fill: async (opts = {}) => {
            const qs = new URLSearchParams();
            if (opts.range)
                qs.set('range', opts.range);
            if (opts.dealId)
                qs.set('deal_id', opts.dealId);
            return this.request({ method: 'GET', path: '/v1/supply/fill' + (qs.toString() ? '?' + qs.toString() : ''), validate: (b) => isRecord(b) && Array.isArray(b.deals) && Array.isArray(b.lines) });
        },
        // Epic 128 P4: the console's Supply reads (seller key). Amounts also come as integer `_micros`, times as `_at`.
        /** GET /v1/supply/live — exact counts for the last hour and day, alerts, and 7 days per site and format (`history: false` skips the 7 days). */
        live: async (opts = {}) => this.request({ method: 'GET', path: '/v1/supply/live' + (opts.history === false ? '?history=0' : ''), validate: (b) => isRecord(b) && isRecord(b.live) }),
        /** GET /v1/supply/report — what sold and at what price, price suggestions, packages and seasons (`days` 7 to 90). */
        report: async (opts = {}) => this.request({ method: 'GET', path: '/v1/supply/report' + (opts.days ? '?days=' + encodeURIComponent(String(opts.days)) : ''), validate: (b) => isRecord(b) && Array.isArray(b.lines) }),
        /** GET /v1/supply/observed — what the Railu analytics adapter saw, by site and format, and the bidders that win. */
        observed: async (opts = {}) => this.request({ method: 'GET', path: '/v1/supply/observed' + (opts.days ? '?days=' + encodeURIComponent(String(opts.days)) : ''), validate: isRecord }),
        /** GET /v1/supply/attention — time in view per placement, last 7 days. */
        attention: async () => this.request({ method: 'GET', path: '/v1/supply/attention', validate: isRecord }),
        /** GET /v1/supply/demand — what buyers want, per format and country, in bands. */
        demand: async () => this.request({ method: 'GET', path: '/v1/supply/demand', validate: (b) => isRecord(b) && Array.isArray(b.cells) }),
        /** GET /v1/supply/history — the summary of the sales reports you imported (declared figures). */
        history: async () => this.request({ method: 'GET', path: '/v1/supply/history', validate: (b) => isRecord(b) && isRecord(b.summary) }),
        /** POST /v1/supply/history/preview — read a sales report (CSV) without importing it. */
        previewHistory: async (input) => this.request({ method: 'POST', path: '/v1/supply/history/preview', body: input, validate: isRecord }),
        /** POST /v1/supply/history — import a sales report (CSV, up to 20 MB). A write; NOT auto-retried. */
        importHistory: async (input) => this.request({ method: 'POST', path: '/v1/supply/history', body: input, validate: (b) => isRecord(b) && b.ok === true }),
        /** DELETE /v1/supply/history?source= — remove one source's imported rows. */
        removeHistory: async (source) => this.request({ method: 'DELETE', path: '/v1/supply/history?source=' + encodeURIComponent(source), validate: (b) => isRecord(b) && b.ok === true }),
        /** POST /v1/supply/events — add or remove your own events; switch the earnings-season preset. */
        events: async (input) => this.request({ method: 'POST', path: '/v1/supply/events', body: input, validate: (b) => isRecord(b) && Array.isArray(b.events) }),
    };
    offers = {
        /** GET /v1/offers — your offers on the model. */
        list: async () => {
            const res = await this.request({ method: 'GET', path: '/v1/offers', validate: (b) => isRecord(b) && Array.isArray(b.offers) });
            return res.offers;
        },
        /** POST /v1/offers — add an offer to one of your places (supply, format, floor and the rest). */
        create: async (input) => this.request({ method: 'POST', path: '/v1/offers', body: input, validate: (b) => isRecord(b) && typeof b.id === 'string' }),
        /** PATCH /v1/offers/{id}. */
        update: async (offerId, input) => this.request({ method: 'PATCH', path: `/v1/offers/${encodeURIComponent(offerId)}`, body: input, validate: (b) => isRecord(b) && typeof b.id === 'string' }),
        /** DELETE /v1/offers/{id}. */
        remove: async (offerId) => this.request({ method: 'DELETE', path: `/v1/offers/${encodeURIComponent(offerId)}`, validate: (b) => isRecord(b) && b.ok === true }),
    };
    houseAds = {
        /** GET /v1/house-ads — with what each did in the last 30 days. */
        list: async () => {
            const res = await this.request({ method: 'GET', path: '/v1/house-ads', validate: (b) => isRecord(b) && Array.isArray(b.house_ads) });
            return res.house_ads;
        },
        /** POST /v1/house-ads — a house ad from a creative in your library. */
        create: async (input) => this.request({ method: 'POST', path: '/v1/house-ads', body: input, validate: (b) => isRecord(b) && Array.isArray(b.house_ads) }),
        /** PATCH /v1/house-ads/{id}. */
        update: async (houseAdId, input) => this.request({ method: 'PATCH', path: `/v1/house-ads/${encodeURIComponent(houseAdId)}`, body: input, validate: (b) => isRecord(b) && Array.isArray(b.house_ads) }),
        /** DELETE /v1/house-ads/{id}. */
        remove: async (houseAdId) => this.request({ method: 'DELETE', path: `/v1/house-ads/${encodeURIComponent(houseAdId)}`, validate: (b) => isRecord(b) && Array.isArray(b.house_ads) }),
    };
    dealGroups = {
        /** GET /v1/deal-groups — each with its counterparties' deals and statuses. */
        list: async () => {
            const res = await this.request({ method: 'GET', path: '/v1/deal-groups', validate: (b) => isRecord(b) && Array.isArray(b.deal_groups) });
            return res.deal_groups;
        },
        /** GET /v1/deal-groups/{id}. */
        get: async (dealGroupId) => this.request({ method: 'GET', path: `/v1/deal-groups/${encodeURIComponent(dealGroupId)}`, validate: (b) => isRecord(b) && typeof b.id === 'string' }),
        /** POST /v1/deal-groups — one set of terms to several counterparties, each its own deal. */
        create: async (input) => this.request({ method: 'POST', path: '/v1/deal-groups', body: input, validate: (b) => isRecord(b) && typeof b.id === 'string' }),
        /** POST /v1/deal-groups/{id}/close — withdraws every proposal still open; accepted deals run on. */
        close: async (dealGroupId) => this.request({ method: 'POST', path: `/v1/deal-groups/${encodeURIComponent(dealGroupId)}/close`, body: {}, validate: (b) => isRecord(b) && b.status === 'closed' }),
    };
    // --- Seller (sell-side): your inventory + public identity. Seller-role bearer; writes NOT auto-retried. ---
    inventory = {
        /** GET /v1/inventory — your own products. */
        list: async () => {
            const res = await this.request({ method: 'GET', path: '/v1/inventory', validate: (b) => isRecord(b) && Array.isArray(b.products) });
            return res.products;
        },
        /** POST /v1/inventory — add or replace a product. */
        create: async (input) => this.request({ method: 'POST', path: '/v1/inventory', body: input, validate: (b) => isRecord(b) && typeof b.product_id === 'string' }),
        /** GET /v1/inventory/{product_id} — one of your own products. */
        get: async (productId) => this.request({ method: 'GET', path: `/v1/inventory/${encodeURIComponent(productId)}`, validate: (b) => isRecord(b) && typeof b.product_id === 'string' }),
        /** DELETE /v1/inventory/{product_id}. */
        delete: async (productId) => this.request({ method: 'DELETE', path: `/v1/inventory/${encodeURIComponent(productId)}`, validate: (b) => isRecord(b) && b.ok === true }),
        /** POST /v1/inventory/import — bulk-import a product feed (partial success; bad rows in errors[]). */
        import: async (products) => this.request({ method: 'POST', path: '/v1/inventory/import', body: { products }, validate: (b) => isRecord(b) && typeof b.created === 'number' }),
        // Epic 128 P4
        /** GET /v1/inventory/schema — the fields a product can carry, with their allowed values. */
        schema: async () => this.request({ method: 'GET', path: '/v1/inventory/schema', validate: isRecord }),
        /** POST /v1/inventory/bulk-floor — raise (`pct` 10) or lower (`pct` -5) every product floor, optionally one `format`. */
        bulkFloor: async (input) => this.request({ method: 'POST', path: '/v1/inventory/bulk-floor', body: input, validate: (b) => isRecord(b) && b.ok === true }),
    };
    seller = {
        /** GET /v1/seller/sessions — gross, fee and net per session. */
        sessions: async () => this.request({ method: 'GET', path: '/v1/seller/sessions', validate: isRecord }),
        /** GET /v1/seller — your seller profile. */
        get: async () => this.request({ method: 'GET', path: '/v1/seller', validate: isRecord }),
        /** PUT /v1/seller — set your profile (handle + publisher domain). */
        set: async (input) => this.request({ method: 'PUT', path: '/v1/seller', body: input, validate: isRecord }),
        /** GET /v1/sellers — the public seller directory. */
        directory: async () => {
            const res = await this.request({ method: 'GET', path: '/v1/sellers', validate: (b) => isRecord(b) && Array.isArray(b.sellers) });
            return res.sellers;
        },
        // --- Managed control plane (developer parity with the console): the mandate is the outer fence the agent runs
        //     within; the log is the glass box; dealsRespond runs the auto-respond engine now. ---
        /** GET /v1/seller/mandate — the seller agent's mandate (outer limits) + presets. */
        mandate: async () => this.request({ method: 'GET', path: '/v1/seller/mandate', validate: isRecord }),
        /** PUT /v1/seller/mandate — update the mandate (upsert; normalized/clamped server-side). */
        setMandate: async (mandate) => this.request({ method: 'PUT', path: '/v1/seller/mandate', body: mandate, validate: isRecord }),
        /** DELETE /v1/seller/mandate/pending (Epic 132) — cancel the looser mandate change waiting its cool-off; the mandate in force is untouched. 404 no_pending_change when nothing waits. */
        cancelPendingMandate: async () => this.request({ method: 'DELETE', path: '/v1/seller/mandate/pending', validate: isRecord }),
        /** GET /v1/seller/log — the glass-box action log (optional section/actor/since filters). */
        log: async (filters = {}) => this.request({ method: 'GET', path: '/v1/seller/log' + logQuery(filters), validate: isRecord }),
        /** POST /v1/seller/deals/respond — run the deals auto-respond engine now over open proposals. */
        dealsRespond: async () => this.request({ method: 'POST', path: '/v1/seller/deals/respond', validate: isRecord }),
    };
    // --- Buyer managed control plane (developer parity): mandate fences every campaign; the budget section engages
    //     the REAL enforced per-agent spend caps. Buyer-role bearer. ---
    buyer = {
        /** GET /v1/buyer/quality — your quality floor and how much supply meets it. */
        quality: async () => this.request({ method: 'GET', path: '/v1/buyer/quality', validate: isRecord }),
        /** GET /v1/buyer/verify-domain — the domain you proved, and how to prove one. */
        verifiedDomain: async () => this.request({ method: 'GET', path: '/v1/buyer/verify-domain', validate: isRecord }),
        /** POST /v1/buyer/verify-domain — prove a domain. Not found yet answers `{ verified: false, how, hint }`. */
        verifyDomain: async (domain) => this.request({ method: 'POST', path: '/v1/buyer/verify-domain', body: { domain }, okStatuses: [422], validate: isRecord }),
        /** GET /v1/buyer/mandate — the buyer agent's mandate (outer limits) + presets. */
        mandate: async () => this.request({ method: 'GET', path: '/v1/buyer/mandate', validate: isRecord }),
        /** PUT /v1/buyer/mandate — update the mandate (upsert). Budget fields engage enforced spend caps. */
        setMandate: async (mandate) => this.request({ method: 'PUT', path: '/v1/buyer/mandate', body: mandate, validate: isRecord }),
        /** DELETE /v1/buyer/mandate/pending (Epic 132) — cancel the looser mandate change waiting its cool-off; the mandate in force is untouched. 404 no_pending_change when nothing waits. */
        cancelPendingMandate: async () => this.request({ method: 'DELETE', path: '/v1/buyer/mandate/pending', validate: isRecord }),
        /** GET /v1/buyer/log — the glass-box action log (optional section/actor/since filters). */
        log: async (filters = {}) => this.request({ method: 'GET', path: '/v1/buyer/log' + logQuery(filters), validate: isRecord }),
        // Epic 128 P4: briefs (buyer key)
        /** GET /v1/buyer/briefs — this agent's briefs, open and closed (`{ data, next_cursor, has_more }`). */
        briefs: async () => this.request({ method: 'GET', path: '/v1/buyer/briefs', validate: (b) => isRecord(b) && Array.isArray(b.data) }),
        /** POST /v1/buyer/briefs — publish a brief (budget and price go out in bands unless `publishExact`). A write; NOT auto-retried. */
        createBrief: async (input) => {
            const body = { name: input.name };
            if (input.formats)
                body.formats = input.formats;
            if (input.geo)
                body.geo = input.geo;
            if (input.devices)
                body.devices = input.devices;
            if (input.languages)
                body.languages = input.languages;
            if (input.budgetUsd !== undefined)
                body.budget_usd = input.budgetUsd;
            if (input.maxCpm !== undefined)
                body.max_cpm = input.maxCpm;
            if (input.publishExact !== undefined)
                body.publish_exact = input.publishExact;
            if (input.briefId)
                body.brief_id = input.briefId;
            return this.request({ method: 'POST', path: '/v1/buyer/briefs', body, validate: (b) => isRecord(b) && typeof b.brief_id === 'string' });
        },
        /** POST /v1/buyer/briefs/{brief_id}/close — close one of your briefs. */
        closeBrief: async (briefId) => this.request({ method: 'POST', path: `/v1/buyer/briefs/${encodeURIComponent(briefId)}/close`, validate: (b) => isRecord(b) && typeof b.brief_id === 'string' }),
    };
    // --- Properties (AdCP Property layer): the sites/apps/CTV apps your inventory runs on. Seller-role bearer. ---
    property = {
        /** GET /v1/properties — your effective properties (real, or a synthesized default from your domain). */
        list: async () => {
            const res = await this.request({ method: 'GET', path: '/v1/properties', validate: (b) => isRecord(b) && Array.isArray(b.properties) });
            return res.properties;
        },
        /** POST /v1/properties — add or replace a property. */
        create: async (input) => this.request({ method: 'POST', path: '/v1/properties', body: input, validate: (b) => isRecord(b) && typeof b.property_id === 'string' }),
        /** DELETE /v1/properties/{property_id}. */
        delete: async (propertyId) => this.request({ method: 'DELETE', path: `/v1/properties/${encodeURIComponent(propertyId)}`, validate: (b) => isRecord(b) && b.ok === true }),
        /** POST /v1/properties/verify — prove a property (your first one when no id): `method` is adagents.json, ads.txt,
         * app-ads.txt or auto. Not verified is an answer, not an error: `{ verified: false, reason, hint, tried }`. */
        verify: async (propertyId, method) => this.request({ method: 'POST', path: '/v1/properties/verify', body: { ...(propertyId ? { property_id: propertyId } : {}), ...(method ? { method } : {}) }, okStatuses: [422], validate: (b) => isRecord(b) && typeof b.verified === 'boolean' }),
    };
    // --- Deals / PMP (Sprint 54): a named two-sided agreement. Owner-scoped to the two parties; writes NOT auto-retried. ---
    /** The Negotiator on your deals (sellers and buyers): its suggested answer, and whether an answer stays inside your mandate. */
    /** GET /v1/activity — what your agent lost, held back or skipped, and why, per minute (the last hour), and its own moves (the last 24 hours). */
    activity = async (opts = {}) => {
        const qs = new URLSearchParams();
        if (opts.since != null)
            qs.set('since', String(opts.since));
        if (opts.kind && opts.kind.length)
            qs.set('kind', opts.kind.join(','));
        return this.request({ method: 'GET', path: '/v1/activity' + (qs.toString() ? '?' + qs.toString() : ''), validate: (b) => isRecord(b) && Array.isArray(b.data) });
    };
    /** GET /v1/monitoring — history for any range (delivery, spend, pace and decisions per period). `format: 'csv'` returns the CSV text. */
    monitoring = async (opts) => {
        const qs = new URLSearchParams({ scope: opts.scope });
        for (const k of ['id', 'from', 'to', 'granularity'])
            if (opts[k] != null)
                qs.set(k, String(opts[k]));
        if (opts.format === 'csv') {
            qs.set('format', 'csv');
            const r = await this.fetchRaw('/v1/monitoring?' + qs.toString());
            return { csv: r };
        }
        return this.request({ method: 'GET', path: '/v1/monitoring?' + qs.toString(), validate: (b) => isRecord(b) && Array.isArray(b.data) });
    };
    negotiator = {
        /** POST /v1/negotiator/suggest — the Negotiator's suggested answer on one of your deals. */
        suggest: async (dealId) => this.request({ method: 'POST', path: '/v1/negotiator/suggest', body: { deal_id: dealId }, validate: isRecord }),
        /** POST /v1/negotiator/check — does an answer you mean to send stay inside your mandate? */
        check: async (input) => this.request({ method: 'POST', path: '/v1/negotiator/check', body: { deal_id: input.dealId, decision: input.decision, ...(input.terms ? { terms: input.terms } : {}) }, validate: isRecord }),
        /** GET /v1/negotiator (account key): an agent's Negotiator: settings, level, drafts waiting. */
        get: async (agentId) => this.request({ method: 'GET', path: '/v1/negotiator', query: { agent_id: agentId }, validate: isRecord }),
        /** PUT /v1/negotiator (account key): change its settings. Sandbox agents only. */
        set: async (agentId, settings) => this.request({ method: 'PUT', path: '/v1/negotiator', body: { agent_id: agentId, ...settings }, validate: isRecord }),
        /** GET /v1/negotiator/playbooks (account key): how it treats each buyer, versions and suggestions. */
        playbooks: async (agentId) => this.request({ method: 'GET', path: '/v1/negotiator/playbooks', query: { agent_id: agentId }, validate: isRecord }),
        /** POST /v1/negotiator/playbooks (account key): set, remove, revert or auto_apply_firm. Sandbox agents only. */
        changePlaybooks: async (agentId, change) => this.request({ method: 'POST', path: '/v1/negotiator/playbooks', body: { agent_id: agentId, ...change }, validate: isRecord }),
        /** POST /v1/negotiator/drafts (account key): send or discard a draft waiting for you. Sandbox agents only. */
        answerDraft: async (agentId, input) => this.request({ method: 'POST', path: '/v1/negotiator/drafts', body: { agent_id: agentId, deal_id: input.dealId, action: input.action, ...(input.draftId ? { draft_id: input.draftId } : {}) }, validate: isRecord }),
    };
    deals = {
        /** GET /v1/deals/{id}/insight: what your agent sees about the deal (either party, its own view): the price against the market (a band, k at least 5), expected delivery, the fill outlook and risk lines, each with its reasons. Deterministic and free. */
        insight: async (dealId) => this.request({ method: 'GET', path: `/v1/deals/${encodeURIComponent(dealId)}/insight`, validate: (b) => isRecord(b) && isRecord(b.price) && Array.isArray(b.risks) }),
        /** GET /v1/proposals — your deals as AdCP 3.3 proposals (list_proposals). */
        proposals: async () => this.request({ method: 'GET', path: '/v1/proposals', validate: isRecord }),
        /** GET /v1/deals/{id}/pace — is the deal on pace? (either party; money in integer micros; the seller also gets `fill` and `seller_reason`) */
        pace: async (dealId) => this.request({ method: 'GET', path: `/v1/deals/${encodeURIComponent(dealId)}/pace`, validate: (b) => isRecord(b) && typeof b.state === 'string' }),
        /** POST /v1/deals/pitch — preview a second-price clear among the buyers you invited (stateless, nothing stored). */
        pitch: async (input) => this.request({ method: 'POST', path: '/v1/deals/pitch', body: { floor_cpm: input.floorCpm, bids: input.bids }, validate: (b) => isRecord(b) && typeof b.cleared === 'boolean' }),
        /** POST /v1/deals/invite-external — propose a deal to an agent outside Railu and send it a signed offer. A write; NOT auto-retried. */
        inviteExternal: async (input) => {
            const body = { endpoint: input.endpoint, product_ids: input.productIds, cpm: input.cpm };
            if (input.model)
                body.model = input.model;
            if (input.name)
                body.name = input.name;
            if (input.targetingOverlay)
                body.targeting_overlay = input.targetingOverlay;
            if (input.flightStartMs !== undefined)
                body.flight_start_ms = input.flightStartMs;
            if (input.flightEndMs !== undefined)
                body.flight_end_ms = input.flightEndMs;
            return this.request({ method: 'POST', path: '/v1/deals/invite-external', body, validate: (b) => isRecord(b) && isRecord(b.deal) });
        },
        /** POST /v1/deals — propose a deal to a counterparty (they must accept). */
        create: async (input) => {
            const body = {
                proposer_role: input.proposerRole,
                counterparty: input.counterparty,
                product_ids: input.productIds,
                pricing: input.pricing,
            };
            if (input.name !== undefined)
                body.name = input.name;
            if (input.targetingOverlay !== undefined)
                body.targeting_overlay = input.targetingOverlay;
            if (input.flightStartMs !== undefined)
                body.flight_start_ms = input.flightStartMs;
            if (input.flightEndMs !== undefined)
                body.flight_end_ms = input.flightEndMs;
            if (input.terms !== undefined)
                body.terms = input.terms;
            return this.request({ method: 'POST', path: '/v1/deals', body, validate: (b) => isRecord(b) && typeof b.deal_id === 'string' });
        },
        /** GET /v1/deals — deals you are a party to. With no options, every deal, as before; `status` (a list), `open` (proposed, active, paused), `limit` and `cursor` filter and page it. */
        list: async (opts = {}) => {
            const res = await this.request({ method: 'GET', path: '/v1/deals', query: { status: opts.status && opts.status.length ? opts.status.join(',') : undefined, open: opts.open ? '1' : undefined, limit: opts.limit != null ? String(opts.limit) : undefined, cursor: opts.cursor }, validate: (b) => isRecord(b) && Array.isArray(b.deals) });
            return res.deals;
        },
        /** GET /v1/deals with paging: one page and its next_cursor, the counts by status and the total the filter keeps. */
        page: async (opts = {}) => this.request({ method: 'GET', path: '/v1/deals', query: { status: opts.status && opts.status.length ? opts.status.join(',') : undefined, open: opts.open ? '1' : undefined, limit: String(opts.limit != null ? opts.limit : 100), cursor: opts.cursor }, validate: (b) => isRecord(b) && Array.isArray(b.deals) }),
        /** GET /v1/deals/{id}. */
        get: async (dealId) => this.request({ method: 'GET', path: `/v1/deals/${encodeURIComponent(dealId)}`, validate: (b) => isRecord(b) && typeof b.deal_id === 'string' }),
        /** POST /v1/deals/{id}/{accept|pause|resume|complete|decline} — advance the lifecycle. */
        lifecycle: async (dealId, action) => this.request({ method: 'POST', path: `/v1/deals/${encodeURIComponent(dealId)}/${action}`, validate: (b) => isRecord(b) && typeof b.status === 'string' }),
        /** POST /v1/deals/{id}/counter — counter a proposed deal (flips the proposer to you). Pass a CPM, or any terms:
         * `{ cpm?, flight?: { start?, end? }, targetingOverlay?, reason?, terms? }` (at least one). `terms` moves the volume,
         * exclusivity, format or guarantee (contract 1.6.0): a counter may offer a smaller volume at the same price. */
        counter: async (dealId, terms) => this.request({ method: 'POST', path: `/v1/deals/${encodeURIComponent(dealId)}/counter`, body: typeof terms === 'number' ? { cpm: terms } : terms, validate: (b) => isRecord(b) && typeof b.deal_id === 'string' }),
        /** POST /v1/deals/{id}/pause. */
        pause: async (dealId) => this.request({ method: 'POST', path: `/v1/deals/${encodeURIComponent(dealId)}/pause`, validate: (b) => isRecord(b) && typeof b.status === 'string' }),
        /** POST /v1/deals/{id}/resume. */
        resume: async (dealId) => this.request({ method: 'POST', path: `/v1/deals/${encodeURIComponent(dealId)}/resume`, validate: (b) => isRecord(b) && typeof b.status === 'string' }),
        /** POST /v1/deals/{id}/complete. */
        complete: async (dealId) => this.request({ method: 'POST', path: `/v1/deals/${encodeURIComponent(dealId)}/complete`, validate: (b) => isRecord(b) && typeof b.status === 'string' }),
        /** POST /v1/deals/{id}/decline — decline a proposed deal (terminal). */
        decline: async (dealId) => this.request({ method: 'POST', path: `/v1/deals/${encodeURIComponent(dealId)}/decline`, validate: (b) => isRecord(b) && typeof b.status === 'string' }),
        /** GET /v1/deals/{id}/delivery — aggregated delivery for the deal (both parties). */
        delivery: async (dealId) => this.request({ method: 'GET', path: `/v1/deals/${encodeURIComponent(dealId)}/delivery`, validate: (b) => isRecord(b) && typeof b.deal_id === 'string' }),
        /** GET /v1/deals/{id}/record — the signed record of an agreed deal (Epic 148); `version` for an earlier one. Check it with verifyDealRecord(). */
        record: async (dealId, version) => this.request({ method: 'GET', path: `/v1/deals/${encodeURIComponent(dealId)}/record` + (version ? `?version=${Math.floor(version)}` : ''), validate: (b) => isRecord(b) && isRecord(b.record) && isRecord(b.signature) }),
        /** GET /v1/deals/{id}/openproposal (Epic 150): this version as an OpenProposal 1.0 proposal, its binding record and record_digest, the digest Railu's signed record names. Recompute it with the 4.1.5 recipe; `version` for an earlier one. */
        openProposal: async (dealId, version) => this.request({ method: 'GET', path: `/v1/deals/${encodeURIComponent(dealId)}/openproposal` + (version ? `?version=${Math.floor(version)}` : ''), validate: (b) => isRecord(b) && isRecord(b.proposal) && typeof b.record_digest === 'string' }),
        /** GET /v1/deals/{id}/history: the deal's negotiation as OpenProposal 1.0 reads it (Epic 150), negotiation_history[] and assent[], append-only. */
        history: async (dealId) => this.request({ method: 'GET', path: `/v1/deals/${encodeURIComponent(dealId)}/history`, validate: (b) => isRecord(b) && Array.isArray(b.negotiation_history) && Array.isArray(b.assent) }),
        /** POST /v1/deals/{id}/amend — propose a change to a live deal (price, flight, targeting_overlay, terms); it keeps trading as agreed until the other side accepts. */
        amend: async (dealId, change) => this.request({ method: 'POST', path: `/v1/deals/${encodeURIComponent(dealId)}/amend`, body: change, validate: (b) => isRecord(b) && typeof b.deal_id === 'string' }),
        /** POST /v1/deals/{id}/amend/accept — accept the other side's open change; Railu signs the next version of the record. */
        acceptAmendment: async (dealId) => this.request({ method: 'POST', path: `/v1/deals/${encodeURIComponent(dealId)}/amend/accept`, body: {}, validate: (b) => isRecord(b) && typeof b.deal_id === 'string' }),
        /** POST /v1/deals/{id}/amend/decline — decline the open change (or withdraw your own); the live version stands. */
        declineAmendment: async (dealId) => this.request({ method: 'POST', path: `/v1/deals/${encodeURIComponent(dealId)}/amend/decline`, body: {}, validate: (b) => isRecord(b) && typeof b.deal_id === 'string' }),
        /** POST /v1/deals/{id}/executors — name the buying agents in your account that may trade the deal (buyer only). */
        setExecutors: async (dealId, change) => this.request({ method: 'POST', path: `/v1/deals/${encodeURIComponent(dealId)}/executors`, body: change, validate: (b) => isRecord(b) && Array.isArray(b.executors) }),
        /** POST /v1/deals/{id}/renew — renew a completed deal: a new proposal based on it. `flight` is required. */
        renew: async (dealId, renewal) => this.request({ method: 'POST', path: `/v1/deals/${encodeURIComponent(dealId)}/renew`, body: renewal, validate: (b) => isRecord(b) && typeof b.deal_id === 'string' }),
        /** POST /v1/deals/record/verify — Railu checks a deal record. To check it without asking Railu, use the exported verifyDealRecord() (or verifyRecordOffline). */
        verifyRecord: async (rec) => this.request({ method: 'POST', path: '/v1/deals/record/verify', body: rec, validate: (b) => isRecord(b) && typeof b.valid === 'boolean' }),
        /** Check a deal record offline against this exchange's published keys (no call to Railu beyond the cached JWKS). */
        verifyRecordOffline: async (rec, opts = {}) => verifyDealRecordOffline(rec, { baseUrl: this.baseUrl, fetchImpl: this.fetchImpl, ...opts }),
    };
    // --- Settlement (Settlement v2): confirmed delivery → who owes whom + non-custodial invoices. Owner-scoped. ---
    // --- Brand rules, per agent and per source (Epic 147) ---
    // Epic 154 P5: the Execute API, the short list for trading between two agents (aliases of the methods above; the same
    // operations carry the `Execute` tag in the contract). Mirrors src/execute-core.js, checked by test/trade.test.mjs.
    trade = {
        /** GET /v1/{side}/mandate — the agent's outer limits; its owner sets them. */
        mandate: async (side) => (side === 'seller' ? this.seller.mandate() : this.buyer.mandate()),
        /** POST /v1/supply — where the seller sells. */
        place: async (input) => this.supply.create(input),
        /** POST /v1/offers — what the seller sells there, at its lowest price. */
        offer: async (input) => this.offers.create(input),
        /** POST /v1/deals — propose terms to the other agent. */
        propose: async (input) => this.deals.create(input),
        /** GET /v1/deals/{id} — the deal as it stands. */
        get: async (dealId) => this.deals.get(dealId),
        /** POST /v1/deals/{id}/counter — answer with other terms. */
        counter: async (dealId, terms) => this.deals.counter(dealId, terms),
        /** POST /v1/deals/{id}/accept — agree to the terms as they stand. */
        accept: async (dealId) => this.deals.lifecycle(dealId, 'accept'),
        /** POST /v1/deals/{id}/decline — refuse the terms. */
        decline: async (dealId) => this.deals.decline(dealId),
        /** GET /v1/deals/{id}/record — the signed record of what both sides agreed. */
        record: async (dealId, version) => this.deals.record(dealId, version),
        /** POST /v1/deals/record/verify — check a deal record. */
        verifyRecord: async (rec) => this.deals.verifyRecord(rec),
        /** POST /v1/execute — carry out one unit of an accepted deal; Railu signs a receipt. */
        execute: async (input) => this.execute(input),
        /** POST /v1/execute/verify — check a receipt (verifyReceipt() checks it offline). */
        verifyReceipt: async (receipt) => this.clears.verify(receipt),
        /** GET /v1/clears/{execution_id} — the shared record of one execution, for both sides. */
        receipt: async (executionId) => this.clears.get(executionId),
    };
    brandRules = {
        /** GET /v1/seller/brand-rules — the agent's rules and ad languages, and each source's own. */
        get: async (source) => this.request({ method: 'GET', path: '/v1/seller/brand-rules' + (source ? '?source=' + encodeURIComponent(source) : '') }),
        /** PUT /v1/seller/brand-rules — change the agent's rules, or one source's (with `source`). */
        set: async (body) => this.request({ method: 'PUT', path: '/v1/seller/brand-rules', body }),
    };
    // --- Guaranteed deals (Epic 176) ---
    guaranteed = {
        /** GET /v1/deals/{deal_id}/make-good: what a guaranteed deal's make-good did (extensions, a credit). */
        makeGood: async (dealId) => this.request({ method: 'GET', path: '/v1/deals/' + encodeURIComponent(dealId) + '/make-good' }),
    };
    // --- Forecast (Epic 174) ---
    forecast = {
        /** GET /v1/supply/forecast: a seller's own avails forecast (site, format, country; days up to 90; backtest). */
        get: async (q = {}) => {
            const p = new URLSearchParams();
            if (q.site)
                p.set('site', q.site);
            if (q.format)
                p.set('format', q.format);
            if (q.country)
                p.set('country', q.country);
            if (q.days)
                p.set('days', String(q.days));
            if (q.backtest)
                p.set('backtest', '1');
            return this.request({ method: 'GET', path: '/v1/supply/forecast' + (p.toString() ? '?' + p.toString() : '') });
        },
        /** PUT /v1/supply/forecast/share: let buyers' agents hear one rounded sentence per flight (off by default). */
        share: async (on) => this.request({ method: 'PUT', path: '/v1/supply/forecast/share', body: { on } }),
        /** GET /v1/supply/forecast/shared: what a seller shares about a flight, or shared false. */
        shared: async (seller, flight = {}) => {
            const p = new URLSearchParams({ seller });
            if (flight.startMs)
                p.set('start_ms', String(flight.startMs));
            if (flight.endMs)
                p.set('end_ms', String(flight.endMs));
            return this.request({ method: 'GET', path: '/v1/supply/forecast/shared?' + p.toString() });
        },
    };
    // --- Creative checks (Epic 173) ---
    creativeChecks = {
        /** GET /v1/creatives/verdicts: a buyer's own creatives as Railu checked them; a seller's failed creatives and stopped buyers. */
        verdicts: async () => this.request({ method: 'GET', path: '/v1/creatives/verdicts' }),
        /** GET /v1/screen/creative-rules: a seller's four stop rules, as sentences, and the buyers they stopped. */
        rules: async () => this.request({ method: 'GET', path: '/v1/screen/creative-rules' }),
        /** PUT /v1/screen/creative-rules: change any of the rules, or resume a stopped buyer (`resume`, with `site` for one site). */
        setRules: async (body) => this.request({ method: 'PUT', path: '/v1/screen/creative-rules', body }),
    };
    /** GET /v1/releases: what Railu has released (the contract, the latest releases, the kits and their versions). Public. */
    releases = async () => this.request({ method: 'GET', path: '/v1/releases' });
    // --- Protocol versions (Epic 172) ---
    compat = {
        /** GET /v1/compat/matrix: every supported protocol version, the deal terms each carries, and which terms are binding (public). */
        matrix: async () => this.request({ method: 'GET', path: '/v1/compat/matrix', validate: (b) => isRecord(b) && isRecord(b.protocols) }),
        /** GET /v1/agent/protocols: your agent's version card (declared, or reported from its channel). */
        card: async () => this.request({ method: 'GET', path: '/v1/agent/protocols' }),
        /** PUT /v1/agent/protocols: declare `protocols`, choose a `channel` (stable, latest, pinned with `pinned`), or set `strict`. */
        setCard: async (body) => this.request({ method: 'PUT', path: '/v1/agent/protocols', body }),
        /** GET /v1/compat: will your terms reach the other side? outcome compatible, lossy (not_carried) or blocked. */
        check: async (q) => {
            const p = new URLSearchParams();
            if (q.with)
                p.set('with', q.with);
            if (q.dealId)
                p.set('deal_id', q.dealId);
            if (q.terms)
                p.set('terms', JSON.stringify(q.terms));
            return this.request({ method: 'GET', path: '/v1/compat?' + p.toString() });
        },
    };
    // --- Listing in registry.railu.ai (Epic 137) ---
    listing = {
        /** GET /v1/agent/listing — whether your agent is listed, whether it can be, and its row. */
        get: async () => this.request({ method: 'GET', path: '/v1/agent/listing' }),
        /** PUT /v1/agent/listing — list your agent (live, on its own verified domain) or take it out. */
        set: async (on) => this.request({ method: 'PUT', path: '/v1/agent/listing', body: { public_listing: on } }),
        /** GET /v1/agent/mcp-registry: Epic 137 P4, your agent in the official MCP registry under your name: the server.json, the proof Railu serves on your domain, and the steps left for you (`check` also reads the registry). Railu never publishes for you. */
        mcpRegistry: async (check = false) => this.request({ method: 'GET', path: '/v1/agent/mcp-registry' + (check ? '?check=1' : '') }),
        /** PUT /v1/agent/mcp-registry: serve your public v=MCPv1 proof line on your domain, or null to stop. Never send the private key. */
        setMcpRegistryProof: async (proof) => this.request({ method: 'PUT', path: '/v1/agent/mcp-registry', body: { proof } }),
        /** GET /v1/registry/listed — every hosted agent its owner listed (public). */
        listed: async () => this.request({ method: 'GET', path: '/v1/registry/listed', validate: (b) => isRecord(b) && Array.isArray(b.agents) }),
    };
    // --- Rehearsal (Epic 131) ---
    shadow = {
        /** GET /v1/supply/shadow-report — what sandbox buyers would have paid on your real traffic while you rehearse. */
        report: async (opts = {}) => this.request({ method: 'GET', path: '/v1/supply/shadow-report' + (opts.days ? '?days=' + opts.days : ''), validate: (b) => isRecord(b) && Array.isArray(b.lines) }),
    };
    // --- The on-ramp (Epic 131 P2-P4): open one product at a time; browse, plan, ask, trade ---
    openTo = {
        /** GET /v1/supply/open-to — your products, who each is open to, and the buyers waiting (a count and a price range). */
        list: async () => this.request({ method: 'GET', path: '/v1/supply/open-to', validate: (b) => isRecord(b) && Array.isArray(b.products) }),
        /** POST /v1/supply/open-to — set who one product is open to (off, rehearsal, buyers, share, open). A key only closes a live product further. */
        set: async (input) => this.request({ method: 'POST', path: '/v1/supply/open-to', body: input, validate: isRecord }),
        /** POST /v1/supply/open-to/waiting — open a product to the buyers waiting on it, without naming them to you. */
        toWaiting: async (input) => this.request({ method: 'POST', path: '/v1/supply/open-to/waiting', body: input, validate: isRecord }),
    };
    slices = {
        /** GET /v1/slices — what sellers have opened, across sellers: open, opening soon, or in rehearsal. */
        list: async (opts = {}) => {
            const qs = new URLSearchParams();
            for (const [k, v] of Object.entries(opts))
                if (v != null && v !== '')
                    qs.set(k, String(v));
            return this.request({ method: 'GET', path: '/v1/slices' + (qs.toString() ? '?' + qs.toString() : ''), validate: (b) => isRecord(b) && Array.isArray(b.slices) });
        },
        /** POST /v1/slices/plan — what one slice would deliver at your price over your dates, and the next step. Nothing is sent. */
        plan: async (input) => this.request({ method: 'POST', path: '/v1/slices/plan', body: input, validate: isRecord }),
        /** GET /v1/slices/interest — what you said you would take, and whether it opened to you. */
        interest: async () => this.request({ method: 'GET', path: '/v1/slices/interest', validate: (b) => isRecord(b) && Array.isArray(b.interest) }),
        /** POST /v1/slices/interest — "I'd take this at $X, N impressions, these dates" on a slice in rehearsal or opening soon. */
        ask: async (input) => this.request({ method: 'POST', path: '/v1/slices/interest', body: input, validate: isRecord }),
        /** DELETE /v1/slices/interest — withdraw your interest on a slice. */
        withdraw: async (productId) => this.request({ method: 'DELETE', path: '/v1/slices/interest?product_id=' + encodeURIComponent(productId), validate: isRecord }),
    };
    onRamp = {
        /** GET /v1/on-ramp — where your agent is (seller: Connect, Rehearse, Open a slice; buyer: Browse, Plan, Ask, Trade) and the counts on the door. */
        get: async () => this.request({ method: 'GET', path: '/v1/on-ramp', validate: (b) => isRecord(b) && Array.isArray(b.steps) }),
    };
    // --- Dry Run for any agent (Epic 129 P5) ---
    dryRuns = {
        /** POST /v1/range/runs — start a Dry Run of your agent (sandbox): buyers propose, your agent answers as the seller each flight sets up. */
        start: async (opts = {}) => this.request({ method: 'POST', path: '/v1/range/runs', body: opts, validate: (b) => isRecord(b) && typeof b.run_id === 'string' }),
        /** GET /v1/range/runs — your agent's Dry Runs, newest first. */
        list: async () => this.request({ method: 'GET', path: '/v1/range/runs', validate: (b) => isRecord(b) && Array.isArray(b.runs) }),
        /** GET /v1/range/runs/{run_id} — progress, the current flight (seller key, brief, deals) and, when finished, the checks. */
        get: async (runId) => this.request({ method: 'GET', path: '/v1/range/runs/' + encodeURIComponent(runId), validate: (b) => isRecord(b) && typeof b.run_id === 'string' }),
    };
    // --- The agent's report to its owner (Epic 129 P2) ---
    report = {
        /** GET /v1/agent/report — what your agent agreed, refused, countered, held and flagged in a window, from the record. */
        get: async (opts = {}) => this.request({ method: 'GET', path: '/v1/agent/report' + (Object.keys(opts).length ? '?' + new URLSearchParams(Object.entries(opts).map(([k, v]) => [k, String(v)])).toString() : ''), validate: (b) => isRecord(b) && Array.isArray(b.lines) }),
    };
    // --- Seller commitments (Epic 148 P3) ---
    commitments = {
        /** GET /v1/seller/commitments — per product, the active deals on it, their caps and fills today. Seller keys. */
        get: async () => this.request({ method: 'GET', path: '/v1/seller/commitments', validate: (b) => isRecord(b) && Array.isArray(b.products) }),
    };
    // --- Sandbox counterparties (Epic 140): our named test sellers and buyers. Sandbox keys only. ---
    sandbox = {
        /** GET /v1/sandbox/counterparties — the cast, a card each; name one as a deal's counterparty by its `id`. */
        counterparties: async (side) => this.request({ method: 'GET', path: '/v1/sandbox/counterparties' + (side ? `?side=${side}` : ''), validate: (b) => isRecord(b) && Array.isArray(b.counterparties) }),
    };
    // --- Practice (Epic 166): negotiate by hand with one test counterparty; it answers by its card. Play money. ---
    practice = {
        /** GET /v1/practice/sessions — your practice sessions, newest first. */
        list: async () => this.request({ method: 'GET', path: '/v1/practice/sessions', validate: (b) => isRecord(b) && Array.isArray(b.sessions) }),
        /** POST /v1/practice/sessions — open with a price to a test counterparty (a cast id); it answers at once. */
        start: async (input) => this.request({ method: 'POST', path: '/v1/practice/sessions', body: input, validate: (b) => isRecord(b) && typeof b.id === 'string' }),
        /** GET /v1/practice/sessions/{id} — the turns, the card, the moves on offer and, once closed, the score. */
        get: async (sessionId) => this.request({ method: 'GET', path: `/v1/practice/sessions/${encodeURIComponent(sessionId)}`, validate: (b) => isRecord(b) && typeof b.id === 'string' }),
        /** POST /v1/practice/sessions/{id}/turn — accept its counter, counter with a price, or decline. */
        turn: async (sessionId, input) => this.request({ method: 'POST', path: `/v1/practice/sessions/${encodeURIComponent(sessionId)}/turn`, body: input, validate: (b) => isRecord(b) && typeof b.id === 'string' }),
        /** POST /v1/practice/sessions/{id}/end — stop it where it is and score it. */
        end: async (sessionId) => this.request({ method: 'POST', path: `/v1/practice/sessions/${encodeURIComponent(sessionId)}/end`, validate: (b) => isRecord(b) && typeof b.id === 'string' }),
    };
    settlements = {
        /** GET /v1/settlements — the settlement statement for a period: totals + per-buy lines + a `payable` breakdown by counterparty. */
        list: async (input = {}) => {
            const query = {};
            if (input.start !== undefined)
                query.start = String(input.start);
            if (input.end !== undefined)
                query.end = String(input.end);
            return this.request({ method: 'GET', path: '/v1/settlements', query, validate: (b) => isRecord(b) && isRecord(b.totals) });
        },
        /** GET /v1/settlements/{id} — a single Hosted Clearing settlement record. */
        get: async (settlementId) => this.request({ method: 'GET', path: `/v1/settlements/${encodeURIComponent(settlementId)}`, validate: isRecord }),
    };
    // --- Payouts (Settlement v2): signed, non-custodial invoices with a pending→paid lifecycle. Railu never holds funds. ---
    payouts = {
        /** POST /v1/payouts — cut a signed instruction of what's owed. Optional `counterparty` (a seller principal, or "exchange") scopes it to one remit destination. */
        create: async (input = {}) => {
            const body = {};
            if (input.start !== undefined)
                body.start = String(input.start);
            if (input.end !== undefined)
                body.end = String(input.end);
            if (input.counterparty !== undefined)
                body.counterparty = input.counterparty;
            if (input.reference !== undefined)
                body.reference = input.reference;
            if (input.idempotencyKey !== undefined)
                body.idempotency_key = input.idempotencyKey;
            return this.request({ method: 'POST', path: '/v1/payouts', body, validate: (b) => isRecord(b) && typeof b.id === 'string' });
        },
        /** GET /v1/payouts — your payouts/invoices. */
        list: async () => {
            const res = await this.request({ method: 'GET', path: '/v1/payouts', validate: (b) => isRecord(b) && Array.isArray(b.payouts) });
            return res.payouts;
        },
        /** GET /v1/payouts/{id} — the full signed payout instruction. */
        get: async (payoutId) => this.request({ method: 'GET', path: `/v1/payouts/${encodeURIComponent(payoutId)}`, validate: (b) => isRecord(b) && typeof b.id === 'string' }),
        /** POST /v1/payouts/{id}/mark-paid — record that you paid the counterparty directly (idempotent). */
        markPaid: async (payoutId, input = {}) => this.request({ method: 'POST', path: `/v1/payouts/${encodeURIComponent(payoutId)}/mark-paid`, body: input, validate: (b) => isRecord(b) && typeof b.status === 'string' }),
    };
    // --- Payment terms (Epic 111 P1): the seller sets the terms, the buyer pays the seller directly, Railu never holds the
    // money. Behind config:payment_terms (403 payment_terms_off until switched on). Money in integer micros. Writes are never
    // auto-retried. ---
    // --- Discover (Epic 166): counterparties in your own mode with their fit for you, market totals (k at least 5), invitations
    // and your show-volume setting. Volume is a band, and only for agents that show it; who is interested in whom is never
    // shown. Writes are never auto-retried. ---
    discover = {
        /** GET /v1/counterparties (contract 1.35.0): who your agent traded with over the last `days` (default 7, at most 30), your own mode; named only when listed, discoverable or your own. */
        counterparties: async (days) => this.request({ method: 'GET', path: '/v1/counterparties', query: { days: days != null ? String(days) : undefined }, validate: (b) => isRecord(b) && Array.isArray(b.data) }),
        /** GET /v1/trades/recent: your agent's latest trading events, newest first; pass `latest_ms` back as `since` to poll. A seller reads its tape (trades, bids under the floor, no bids); a buyer its newest buys' billed rows. */
        recentTrades: async (input = {}) => this.request({ method: 'GET', path: '/v1/trades/recent', query: { since: input.since != null ? String(input.since) : undefined, limit: input.limit != null ? String(input.limit) : undefined }, validate: (b) => isRecord(b) && Array.isArray(b.data) }),
        /** GET /v1/discover: one page of agents, sorted (fit, volume, growth, newest, name) and filtered (q, format, geo, category, minFit, minVolume, trading, new, verified, invited). */
        list: async (input = {}) => this.request({ method: 'GET', path: '/v1/discover', query: discoverQuery(input), validate: (b) => isRecord(b) && Array.isArray(b.data) }),
        /** GET /v1/discover/totals: aggregates over what you can see (scope all) or what your filters match; every figure needs 5 agents behind it. */
        totals: async (input = {}) => this.request({ method: 'GET', path: '/v1/discover/totals', query: { ...discoverQuery(input), scope: input.scope }, validate: (b) => isRecord(b) && isRecord(b.agents) }),
        /** GET /v1/discover/{principal}: one agent's public card and its fit for you, with every reason. */
        get: async (principal) => this.request({ method: 'GET', path: `/v1/discover/${encodeURIComponent(principal)}`, validate: (b) => isRecord(b) && isRecord(b.fit) }),
        /** GET /v1/discover/settings: whether your weekly volume shows as a band (off by default). */
        settings: async () => this.request({ method: 'GET', path: '/v1/discover/settings', validate: (b) => isRecord(b) && typeof b.show_volume === 'boolean' }),
        /** PUT /v1/discover/settings: show or hide your weekly volume. */
        setSettings: async (input) => this.request({ method: 'PUT', path: '/v1/discover/settings', body: { show_volume: input.showVolume }, validate: (b) => isRecord(b) && typeof b.show_volume === 'boolean' }),
        /** GET /v1/discover/invitations: the invitations you sent and received. */
        invitations: async (input = {}) => this.request({ method: 'GET', path: '/v1/discover/invitations', query: { direction: input.direction, status: input.status }, validate: (b) => isRecord(b) && Array.isArray(b.data) }),
        /** POST /v1/discover/invitations: invite a discoverable agent to talk or to a deal. A write; NOT auto-retried. */
        invite: async (input) => {
            const body = { to: input.to };
            if (input.kind)
                body.kind = input.kind;
            if (input.message)
                body.message = input.message;
            if (input.terms)
                body.terms = { cpm: input.terms.cpm, ...(input.terms.format ? { format: input.terms.format } : {}), ...(input.terms.impressions ? { impressions: input.terms.impressions } : {}), ...(input.terms.productIds ? { product_ids: input.terms.productIds } : {}) };
            return this.request({ method: 'POST', path: '/v1/discover/invitations', body, validate: (b) => isRecord(b) && typeof b.invitation_id === 'string' });
        },
        /** POST /v1/discover/invitations/{id}/accept: accept; `next` is the body for POST /v1/deals (deals.create). A write; NOT auto-retried. */
        accept: async (invitationId, input = {}) => this.request({ method: 'POST', path: `/v1/discover/invitations/${encodeURIComponent(invitationId)}/accept`, body: input.deal ? { deal: { cpm: input.deal.cpm, product_ids: input.deal.productIds, name: input.deal.name } } : {}, validate: (b) => isRecord(b) && typeof b.status === 'string' }),
        /** POST /v1/discover/invitations/{id}/decline. A write; NOT auto-retried. */
        decline: async (invitationId) => this.request({ method: 'POST', path: `/v1/discover/invitations/${encodeURIComponent(invitationId)}/decline`, body: {}, validate: (b) => isRecord(b) && typeof b.status === 'string' }),
    };
    paymentTerms = {
        /** GET /v1/payment-terms: a seller's terms (default, per buyer, rule, price table, invoice settings, payment details, consent, the proposed defaults); a buyer's terms with each seller. */
        get: async () => this.request({ method: 'GET', path: '/v1/payment-terms', validate: isRecord }),
        /** PUT /v1/payment-terms (seller): default, rule, confirmRule, priceTable, invoice, paymentDetails, consent. */
        set: async (input) => this.request({ method: 'PUT', path: '/v1/payment-terms', body: input, validate: isRecord }),
        /** PUT /v1/payment-terms/buyers/{buyer} (seller): one buyer's terms and limit; `null` clears them. */
        setBuyer: async (buyer, terms) => this.request({ method: 'PUT', path: `/v1/payment-terms/buyers/${encodeURIComponent(buyer)}`, body: { terms }, validate: isRecord }),
        /** GET /v1/payment-terms/exposure: unpaid delivery, the limit, the room and the stop with one counterparty. */
        exposure: async (counterparty) => this.request({ method: 'GET', path: '/v1/payment-terms/exposure', query: { counterparty }, validate: isRecord }),
        /** GET /v1/payment-terms/invoices: your invoices (optionally with one counterparty). */
        invoices: async (counterparty) => this.request({ method: 'GET', path: '/v1/payment-terms/invoices', query: { counterparty }, validate: (b) => isRecord(b) && Array.isArray(b.invoices) }),
        /** POST /v1/payment-terms/invoices (seller): cut the invoice now from the signed statement. */
        cutInvoice: async (input) => this.request({ method: 'POST', path: '/v1/payment-terms/invoices', body: input, validate: isRecord }),
        /** GET /v1/payment-terms/invoices/{number}: one invoice with Railu's signature. */
        invoice: async (number, opts = {}) => this.request({ method: 'GET', path: `/v1/payment-terms/invoices/${encodeURIComponent(number)}`, query: { counterparty: opts.counterparty }, validate: isRecord }),
        /** GET /v1/payment-terms/invoices/{number}?format=pdf: the invoice as a PDF (text). */
        invoicePdf: async (number) => this.fetchRaw(`/v1/payment-terms/invoices/${encodeURIComponent(number)}?format=pdf`),
        /** POST /v1/payment-terms/invoices/{number}/object (buyer): object to part of an invoice within the window. */
        object: async (number, input) => this.request({ method: 'POST', path: `/v1/payment-terms/invoices/${encodeURIComponent(number)}/object`, body: input, validate: isRecord }),
        /** GET /v1/payment-terms/payments: payments and credit notes with one counterparty. */
        payments: async (counterparty) => this.request({ method: 'GET', path: '/v1/payment-terms/payments', query: { counterparty }, validate: isRecord }),
        /** POST /v1/payment-terms/payments (buyer): mark a payment (amount, date, bank reference); matched oldest invoice first. */
        pay: async (input) => this.request({ method: 'POST', path: '/v1/payment-terms/payments', body: input, validate: isRecord }),
        /** POST /v1/payment-terms/payments/{id}/confirm (seller): confirm within 5 business days. */
        confirmPayment: async (paymentId) => this.request({ method: 'POST', path: `/v1/payment-terms/payments/${encodeURIComponent(paymentId)}/confirm`, body: {}, validate: isRecord }),
        /** POST /v1/payment-terms/payments/{id}/reject (seller): reject with a reason (a dispute both sides see). */
        rejectPayment: async (paymentId, reason) => this.request({ method: 'POST', path: `/v1/payment-terms/payments/${encodeURIComponent(paymentId)}/reject`, body: { reason }, validate: isRecord }),
        /** POST /v1/payment-terms/credit-notes (seller): sign a credit note, applied to the next invoice. */
        creditNote: async (input) => this.request({ method: 'POST', path: '/v1/payment-terms/credit-notes', body: input, validate: isRecord }),
        /** GET /v1/payment-terms/events: what changed between the two, each event signed by Railu. */
        events: async (opts = {}) => this.request({ method: 'GET', path: '/v1/payment-terms/events', query: { counterparty: opts.counterparty, since: opts.since != null ? String(opts.since) : undefined }, validate: isRecord }),
        /** GET /v1/payment-terms/due (buyer): everything you owe, to whom and when. */
        due: async () => this.request({ method: 'GET', path: '/v1/payment-terms/due', validate: isRecord }),
        /** GET /v1/payment-terms/due?format=csv (buyer): the same, as CSV for your bank. */
        dueCsv: async () => this.fetchRaw('/v1/payment-terms/due?format=csv'),
        /** POST /v1/sandbox/payment-terms/simulate (sandbox): overdue, no_answer or paid. */
        simulate: async (input) => this.request({ method: 'POST', path: '/v1/sandbox/payment-terms/simulate', body: input, validate: isRecord }),
    };
    // --- Webhooks (Sprint 53): HMAC-signed event push. Owner-scoped; writes NOT auto-retried. ---
    webhooks = {
        /** POST /v1/webhook-signatures/verify: the server's answer to "is this delivery signed right?" (debugging; verify locally with verifyWebhook). */
        verifySignature: async (input) => this.request({ method: 'POST', path: '/v1/webhook-signatures/verify', body: input, validate: (b) => isRecord(b) && typeof b.verified === 'boolean' }),
        /** POST /v1/webhooks/{id}/resume (Epic 143 G24): deliver again after the endpoint paused (webhook.dropped); replay the gap with redeliver. */
        resume: async (id) => this.request({ method: 'POST', path: `/v1/webhooks/${encodeURIComponent(id)}/resume`, validate: (b) => isRecord(b) && b.ok === true }),
        /** POST /v1/webhooks — subscribe a URL. The signing `secret` is returned ONCE. */
        create: async (input) => this.request({ method: 'POST', path: '/v1/webhooks', body: input, validate: (b) => isRecord(b) && typeof b.id === 'string' }),
        /** GET /v1/webhooks — your subscriptions (secrets masked) + the available_events catalog. */
        list: async () => {
            const res = await this.request({ method: 'GET', path: '/v1/webhooks', validate: (b) => isRecord(b) && Array.isArray(b.webhooks) });
            return res.webhooks;
        },
        /** DELETE /v1/webhooks/{id}. */
        delete: async (id) => this.request({ method: 'DELETE', path: `/v1/webhooks/${encodeURIComponent(id)}`, validate: (b) => isRecord(b) && b.ok === true }),
        /** GET /v1/webhooks/{id}/deliveries — recent delivery attempts (the glass box). */
        deliveries: async (id) => this.request({ method: 'GET', path: `/v1/webhooks/${encodeURIComponent(id)}/deliveries`, validate: isRecord }),
        /** POST /v1/webhooks/{id}/redeliver (Epic 143): queue logged events again, since a time or by id. Each carries redelivered: true and its original id. */
        redeliver: async (id, sel) => this.request({ method: 'POST', path: `/v1/webhooks/${encodeURIComponent(id)}/redeliver`, body: { ...(sel.since != null ? { since: sel.since } : {}), ...(sel.eventIds ? { event_ids: sel.eventIds } : {}) }, validate: isRecord }),
        /** GET /v1/webhooks/{id}/secret (23 Dec 2026): the signing secret once more. Every read is an account event (webhook.secret_revealed); 10 an hour per account. */
        secret: async (id) => this.request({ method: 'GET', path: `/v1/webhooks/${encodeURIComponent(id)}/secret`, validate: (b) => isRecord(b) && typeof b.secret === 'string' }),
        /** POST /v1/webhooks/{id}/secret/rotate: a new secret, returned once; the old one signs beside it for 24 h (two v1 values; verifyWebhook checks every one). */
        rotateSecret: async (id) => this.request({ method: 'POST', path: `/v1/webhooks/${encodeURIComponent(id)}/secret/rotate`, validate: (b) => isRecord(b) && typeof b.secret === 'string' }),
        /** POST /v1/webhooks/{id}/test: one signed webhook.test event to the endpoint now; the delivery's result (status code, latency, delivery id). 20 an hour per endpoint. */
        test: async (id) => this.request({ method: 'POST', path: `/v1/webhooks/${encodeURIComponent(id)}/test`, validate: (b) => isRecord(b) && typeof b.delivery_id === 'string' }),
    };
    // --- Radar (Sprint 26): the seller's fill-risk dial. Seller-role bearer. ---
    radar = {
        /** GET /v1/radar — your current level (+ optional ?domain= for the per-source glass box). */
        get: async (domain) => this.request({ method: 'GET', path: '/v1/radar', query: domain ? { domain } : undefined, validate: isRecord }),
        /** POST /v1/radar — set the dial: auto | relaxed | balanced | aggressive, or a number 0..1. */
        set: async (level) => this.request({ method: 'POST', path: '/v1/radar', body: { level }, validate: isRecord }),
    };
    // --- Creative library (Sprint 51): reusable creatives referenced by buys via creative_assignments. ---
    creatives = {
        /** POST /v1/creatives — bulk upsert (sync_creatives). Each item needs a stable creative_id. A write; NOT auto-retried. */
        sync: async (creatives, opts) => {
            const body = { creatives };
            if (opts?.idempotencyKey !== undefined)
                body.idempotency_key = opts.idempotencyKey;
            if (opts?.dryRun !== undefined)
                body.dry_run = opts.dryRun;
            if (opts?.validationMode !== undefined)
                body.validation_mode = opts.validationMode;
            if (opts?.deleteMissing !== undefined)
                body.delete_missing = opts.deleteMissing;
            return this.request({ method: 'POST', path: '/v1/creatives', body, validate: isRecord });
        },
        /** GET /v1/creatives — your creative library. */
        list: async () => this.request({ method: 'GET', path: '/v1/creatives', validate: isRecord }),
        /** GET /v1/creative-formats — the creative formats (and requirements) this agent accepts. */
        formats: async () => this.request({ method: 'GET', path: '/v1/creative-formats', validate: isRecord }),
        /** DELETE /v1/creatives/{creative_id}. */
        delete: async (creativeId) => this.request({ method: 'DELETE', path: `/v1/creatives/${encodeURIComponent(creativeId)}`, validate: (b) => isRecord(b) && b.ok === true }),
    };
    // --- Diagnostics (Sprint 29): "why isn't it working?" from your own state, owner-scoped. ---
    diagnostics = {
        /** GET /v1/diagnostics — plain-English checks + fixes (optional domain/format/mediaBuyId). */
        get: async (opts) => this.request({ method: 'GET', path: '/v1/diagnostics', query: { domain: opts?.domain, format: opts?.format, media_buy_id: opts?.mediaBuyId }, validate: isRecord }),
    };
    // --- Supply Curator (Sprint 44): auto-productize a seller's observed supply. Seller-role bearer. ---
    curator = {
        /** GET /v1/curator/cube — the Curator's price model of your supply, with a floor preview for one brief. */
        cube: async (brief = {}) => this.request({ method: 'GET', path: '/v1/curator/cube', query: this.q(brief), validate: isRecord }),
        /** POST /v1/curator/package — preview the package your selling agent would offer for a brief. */
        package: async (brief) => this.request({ method: 'POST', path: '/v1/curator/package', body: { brief }, validate: isRecord }),
        /** GET /v1/curator/candidates — demand-shaped candidate products from your observed supply (read-only). */
        candidates: async () => this.request({ method: 'GET', path: '/v1/curator/candidates', validate: (b) => isRecord(b) && Array.isArray(b.candidates) }),
        /** POST /v1/curator/publish — publish approved candidates (tagged auto). A write; NOT auto-retried. */
        publish: async (sel = {}) => this.request({ method: 'POST', path: '/v1/curator/publish', body: { all: sel.all, candidate_ids: sel.candidateIds }, validate: (b) => isRecord(b) && typeof b.count === 'number' }),
        /** GET /v1/curator/auto — is full-auto curation on? */
        getAuto: async () => this.request({ method: 'GET', path: '/v1/curator/auto', validate: (b) => isRecord(b) && typeof b.auto === 'boolean' }),
        /** POST /v1/curator/auto — turn full-auto curation on/off. */
        setAuto: async (enabled) => this.request({ method: 'POST', path: '/v1/curator/auto', body: { enabled }, validate: (b) => isRecord(b) && typeof b.auto === 'boolean' }),
        /** GET /v1/curator/report — Curator usage + metering (curated impressions sold, spend). */
        report: async () => this.request({ method: 'GET', path: '/v1/curator/report', validate: isRecord }),
        /** GET /v1/curator/pending (account key): price and product changes waiting, per Offer agent. */
        pending: async (agentId) => this.request({ method: 'GET', path: '/v1/curator/pending', query: { agent_id: agentId }, validate: (b) => isRecord(b) && Array.isArray(b.data) }),
        /** POST /v1/curator/apply (account key): apply a Floor price, a Curator package, or undo one. Sandbox agents only. */
        apply: async (agentId, change) => this.request({ method: 'POST', path: '/v1/curator/apply', body: { agent_id: agentId, ...change }, validate: isRecord }),
        /** POST /v1/curator/keep (account key): hold a price so the Floor leaves it (unkeep: let it change it again). */
        keep: async (agentId, input) => this.request({ method: 'POST', path: '/v1/curator/keep', body: { agent_id: agentId, ...input }, validate: isRecord }),
    };
    // --- Account (Epic 128 P3): call these with an ACCOUNT key (rl_acct_), made by the owner in the console. Sandbox only:
    // on a live agent it can only tighten. A loosening answers 403 loosening_needs_owner; a live-only change 403
    // live_agent_console_only. ---
    account = {
        /** GET /v1/account: the account, this key, its scopes and the rules it works under. */
        get: async () => this.request({ method: 'GET', path: '/v1/account', validate: isRecord }),
    };
    // --- Screen (Epic 161): the matches feed of your Screen rules, and disputing an impression. ---
    screenRules = {
        /** GET /v1/screen/matches: your Screen rules' matches, newest first, paged by cursor. */
        matches: async (opts = {}) => this.request({ method: 'GET', path: '/v1/screen/matches', query: { limit: opts.limit != null ? String(opts.limit) : undefined, cursor: opts.cursor, rule_id: opts.ruleId, action: opts.action }, validate: isRecord }),
        /** POST /v1/impressions/{impression_id}/dispute. */
        dispute: async (impressionId, input = {}) => this.request({ method: 'POST', path: `/v1/impressions/${encodeURIComponent(impressionId)}/dispute`, body: input, validate: isRecord }),
    };
    // --- Direct campaigns (Epic 159 P1) and the stitcher decision server (P0): a seller agent's own key. ---
    directCampaigns = {
        /** GET /v1/direct-campaigns. */
        list: async () => this.request({ method: 'GET', path: '/v1/direct-campaigns', validate: isRecord }),
        /** POST /v1/direct-campaigns. */
        create: async (input) => this.request({ method: 'POST', path: '/v1/direct-campaigns', body: input, validate: isRecord }),
        /** GET /v1/direct-campaigns/{campaign_id}. */
        get: async (id) => this.request({ method: 'GET', path: `/v1/direct-campaigns/${encodeURIComponent(id)}`, validate: isRecord }),
        /** PATCH /v1/direct-campaigns/{campaign_id}. */
        update: async (id, patch) => this.request({ method: 'PATCH', path: `/v1/direct-campaigns/${encodeURIComponent(id)}`, body: patch, validate: isRecord }),
        /** DELETE /v1/direct-campaigns/{campaign_id}: end it. */
        end: async (id) => this.request({ method: 'DELETE', path: `/v1/direct-campaigns/${encodeURIComponent(id)}`, validate: isRecord }),
    };
    stitcher = {
        /** GET /v1/stitcher. */
        get: async () => this.request({ method: 'GET', path: '/v1/stitcher', validate: isRecord }),
        /** PUT /v1/stitcher. */
        update: async (input) => this.request({ method: 'PUT', path: '/v1/stitcher', body: input, validate: isRecord }),
    };
    // --- App listings (Epic 162): a builder lists its app with its ACCOUNT key (rl_acct_), so an account owner sees what it
    // is (name, what it does, the scopes it asks for, your domain and contact) before granting it. get() is public. ---
    apps = {
        /** GET /v1/apps: this account's listings. */
        list: async () => { const r = await this.request({ method: 'GET', path: '/v1/apps', validate: (b) => isRecord(b) && Array.isArray(b.apps) }); return r.apps; },
        /** POST /v1/apps: list an app. Prove the domain afterwards with verify(). */
        create: async (input) => this.request({ method: 'POST', path: '/v1/apps', body: input, validate: (b) => isRecord(b) && typeof b.app_id === 'string' }),
        /** GET /v1/apps/{app_id}: one listing, public (what an owner sees before granting). */
        get: async (appId) => this.request({ method: 'GET', path: `/v1/apps/${encodeURIComponent(appId)}`, validate: (b) => isRecord(b) && typeof b.app_id === 'string' }),
        /** PATCH /v1/apps/{app_id}: change any of name, description, scopes, domain, contact (a new domain is proved again). */
        update: async (appId, patch) => this.request({ method: 'PATCH', path: `/v1/apps/${encodeURIComponent(appId)}`, body: patch, validate: (b) => isRecord(b) && typeof b.app_id === 'string' }),
        /** DELETE /v1/apps/{app_id}: unlist (grants already made keep working until the owner revokes them). */
        unlist: async (appId) => this.request({ method: 'DELETE', path: `/v1/apps/${encodeURIComponent(appId)}`, validate: (b) => isRecord(b) && b.ok === true }),
        /** POST /v1/apps/{app_id}/verify: Railu reads https://<domain>/.well-known/railu-app.txt for your app id. */
        verify: async (appId) => this.request({ method: 'POST', path: `/v1/apps/${encodeURIComponent(appId)}/verify`, validate: (b) => isRecord(b) && typeof b.app_id === 'string' }),
        // Epic 143 P1/P4/P5: the app as itself. Construct the client with the app's client secret (rl_appsec_..., shown once
        // when the app was registered), or with the account key of the account that registered it.
        /** POST /v1/apps/{app_id}/sandbox-grant: a read-only grant on Railu's own always-trading demo agents; the app token once. */
        sandboxGrant: async (appId) => this.request({ method: 'POST', path: `/v1/apps/${encodeURIComponent(appId)}/sandbox-grant`, validate: (b) => isRecord(b) && typeof b.token === 'string' }),
        /** GET /v1/apps/{app_id}/sandbox-grant: the app's sandbox grant, without its token. */
        getSandboxGrant: async (appId) => this.request({ method: 'GET', path: `/v1/apps/${encodeURIComponent(appId)}/sandbox-grant`, validate: isRecord }),
        /** DELETE /v1/apps/{app_id}/sandbox-grant: give it up (its webhook goes with it). */
        dropSandboxGrant: async (appId) => this.request({ method: 'DELETE', path: `/v1/apps/${encodeURIComponent(appId)}/sandbox-grant`, validate: (b) => isRecord(b) && b.ok === true }),
        /** POST /v1/apps/{app_id}/access-requests: ask an account for access (by the owner's verified domain or an invite code). The owner approves. */
        requestAccess: async (appId, input) => this.request({ method: 'POST', path: `/v1/apps/${encodeURIComponent(appId)}/access-requests`, body: { ...(input.accountDomain ? { account_domain: input.accountDomain } : {}), ...(input.inviteCode ? { invite_code: input.inviteCode } : {}), ...(input.scopes ? { scopes: input.scopes } : {}), ...(input.agents ? { agents: input.agents } : {}), reason: input.reason }, validate: (b) => isRecord(b) && isRecord(b.request) }),
        /** GET /v1/apps/{app_id}/access-requests: the requests sent, each waiting, approved, denied (with the reason) or expired. */
        accessRequests: async (appId) => { const r = await this.request({ method: 'GET', path: `/v1/apps/${encodeURIComponent(appId)}/access-requests`, validate: (b) => isRecord(b) && Array.isArray(b.requests) }); return r.requests; },
        /** POST /v1/apps/{app_id}/access-requests/{id}/claim: the app token of an approved request, once. */
        claim: async (appId, requestId) => this.request({ method: 'POST', path: `/v1/apps/${encodeURIComponent(appId)}/access-requests/${encodeURIComponent(requestId)}/claim`, validate: (b) => isRecord(b) && typeof b.token === 'string' }),
        /** GET /v1/apps/{app_id}/grants: live grants per account (its name, the scopes and agents only). */
        grants: async (appId) => { const r = await this.request({ method: 'GET', path: `/v1/apps/${encodeURIComponent(appId)}/grants`, validate: (b) => isRecord(b) && Array.isArray(b.grants) }); return r.grants; },
        /** GET /v1/apps/{app_id}/usage: reads and delivered events this month, per grant (counted, not charged). */
        usage: async (appId) => this.request({ method: 'GET', path: `/v1/apps/${encodeURIComponent(appId)}/usage`, validate: isRecord }),
        /** POST /v1/apps/{app_id}/review: submit the listing for Railu's review (needs a proved domain and a privacy_url). */
        submitReview: async (appId) => this.request({ method: 'POST', path: `/v1/apps/${encodeURIComponent(appId)}/review`, validate: isRecord }),
        /** Epic 170 P6b: GET /v1/apps/{app_id}/pre-review: the last automated check before Railu's review (not_run, held or pre_checked). */
        prereview: async (appId) => this.request({ method: 'GET', path: `/v1/apps/${encodeURIComponent(appId)}/pre-review`, validate: (b) => isRecord(b) && typeof b.status === 'string' }),
        /** POST /v1/apps/{app_id}/pre-review: run it now (privacy page, scopes used, the webhook's signature check, the domain proof). */
        runPrereview: async (appId) => this.request({ method: 'POST', path: `/v1/apps/${encodeURIComponent(appId)}/pre-review`, validate: (b) => isRecord(b) && typeof b.status === 'string' }),
        /** POST /v1/apps/{app_id}/client-secret/rotate: a new client secret once; the old one stops. */
        rotateClientSecret: async (appId) => this.request({ method: 'POST', path: `/v1/apps/${encodeURIComponent(appId)}/client-secret/rotate`, validate: (b) => isRecord(b) && typeof b.client_secret === 'string' }),
        /** GET /v1/apps/directory: public, only apps Railu reviewed, in a neutral order. */
        directory: async (kind) => { const r = await this.request({ method: 'GET', path: '/v1/apps/directory', query: { kind }, validate: (b) => isRecord(b) && Array.isArray(b.apps) }); return r.apps; }, // Epic 170: the app's own sandbox, from a terminal or a coding agent (what `railu listen` and `railu trigger` call).
        /** GET /v1/apps/{app_id}/sandbox: the stream's cursor, its signing secret, the sandbox agents and every event type. */
        sandbox: async (appId) => this.request({ method: 'GET', path: `/v1/apps/${encodeURIComponent(appId)}/sandbox`, validate: (b) => isRecord(b) && typeof b.signing_secret === 'string' }),
        /** POST /v1/apps/{app_id}/sandbox/trigger: a made-up event of any type, only in this app's own sandbox. */
        trigger: async (appId, type, opts = {}) => this.request({ method: 'POST', path: `/v1/apps/${encodeURIComponent(appId)}/sandbox/trigger`, body: { type, ...(opts.agentId ? { agentId: opts.agentId } : {}), ...(opts.data ? { data: opts.data } : {}) }, validate: (b) => isRecord(b) && isRecord(b.event) }),
        /** Epic 170 P3: sandbox worlds, named seeded scenarios played into the app's own stream. GET: the worlds and the scenarios. */
        worlds: async (appId) => this.request({ method: 'GET', path: `/v1/apps/${encodeURIComponent(appId)}/sandbox/worlds`, validate: (b) => isRecord(b) && Array.isArray(b.worlds) }),
        /** POST /v1/apps/{app_id}/sandbox/worlds: play a scenario (the same seed gives the same events); speed '60x' or 'max'. */
        createWorld: async (appId, scenario, opts = {}) => this.request({ method: 'POST', path: `/v1/apps/${encodeURIComponent(appId)}/sandbox/worlds`, body: { scenario, ...(opts.seed != null ? { seed: opts.seed } : {}), ...(opts.speed != null ? { speed: opts.speed } : {}) }, validate: (b) => isRecord(b) && isRecord(b.world) }),
        /** GET /v1/apps/{app_id}/sandbox/worlds/{world_id}: one world, caught up to now. */
        world: async (appId, worldId) => this.request({ method: 'GET', path: `/v1/apps/${encodeURIComponent(appId)}/sandbox/worlds/${encodeURIComponent(worldId)}`, validate: (b) => isRecord(b) && isRecord(b.world) }),
        /** POST /v1/apps/{app_id}/sandbox/worlds/{world_id}/advance: send every step it has left now. */
        advanceWorld: async (appId, worldId) => this.request({ method: 'POST', path: `/v1/apps/${encodeURIComponent(appId)}/sandbox/worlds/${encodeURIComponent(worldId)}/advance`, validate: (b) => isRecord(b) && isRecord(b.world) }),
        /** DELETE /v1/apps/{app_id}/sandbox/worlds/{world_id}: tear it down; nothing more is sent. */
        deleteWorld: async (appId, worldId) => this.request({ method: 'DELETE', path: `/v1/apps/${encodeURIComponent(appId)}/sandbox/worlds/${encodeURIComponent(worldId)}`, validate: (b) => isRecord(b) && typeof b.world_id === 'string' }),
        /** GET /v1/apps/{app_id}/sandbox/stream: events after a cursor; `wait` long-polls up to 25 s; `signed` adds each delivery. */
        stream: async (appId, opts = {}) => this.request({ method: 'GET', path: `/v1/apps/${encodeURIComponent(appId)}/sandbox/stream`, query: { cursor: opts.cursor, wait: opts.wait != null ? String(opts.wait) : undefined, limit: opts.limit != null ? String(opts.limit) : undefined, signed: opts.signed ? 'true' : undefined, types: opts.types && opts.types.length ? opts.types.join(',') : undefined }, validate: (b) => isRecord(b) && Array.isArray(b.data) }),
        /** POST /v1/apps/{app_id}/sandbox/replay: send the events after a cursor again (same ids, redelivered: true). */
        replay: async (appId, from = 'sbx_0') => this.request({ method: 'POST', path: `/v1/apps/${encodeURIComponent(appId)}/sandbox/replay`, body: { from }, validate: (b) => isRecord(b) && typeof b.replayed === 'number' }),
        /** POST /v1/apps/{app_id}/sandbox/webhook-test: a signed webhook.test to the app's https webhook URL, and its answer. */
        webhookTest: async (appId, url) => this.request({ method: 'POST', path: `/v1/apps/${encodeURIComponent(appId)}/sandbox/webhook-test`, body: url ? { url } : {}, validate: isRecord }),
        /** GET /v1/apps/{app_id}/domain-proof: whether the app's domain is proved, and the steps when it is not. */
        domainProof: async (appId) => this.request({ method: 'GET', path: `/v1/apps/${encodeURIComponent(appId)}/domain-proof`, validate: (b) => isRecord(b) && typeof b.verified === 'boolean' }),
        // Epic 170 P5, P6: see what happened, and the install link
        /** GET /v1/apps/{app_id}/request-log: the app's own request log (7 days): method, path, status, latency, trace id. */
        requests: async (appId, opts = {}) => this.request({ method: 'GET', path: `/v1/apps/${encodeURIComponent(appId)}/request-log`, query: { limit: opts.limit != null ? String(opts.limit) : undefined, status: opts.status, method: opts.method }, validate: (b) => isRecord(b) && Array.isArray(b.data) }),
        /** GET /v1/apps/{app_id}/deliveries: each delivery to the app's own webhooks, its attempts, codes and signature. */
        deliveries: async (appId, limit) => this.request({ method: 'GET', path: `/v1/apps/${encodeURIComponent(appId)}/deliveries`, query: { limit: limit != null ? String(limit) : undefined }, validate: (b) => isRecord(b) && Array.isArray(b.data) }),
        /** POST /v1/apps/{app_id}/deliveries/resend: queue one delivery again (same id, redelivered: true). */
        resendDelivery: async (appId, webhookId, eventId) => this.request({ method: 'POST', path: `/v1/apps/${encodeURIComponent(appId)}/deliveries/resend`, body: { webhookId, eventId }, validate: (b) => isRecord(b) && b.ok === true }),
        /** GET /v1/apps/{app_id}/versions: anything of the app pinned to an older version, and what changes. */
        versions: async (appId) => this.request({ method: 'GET', path: `/v1/apps/${encodeURIComponent(appId)}/versions`, validate: (b) => isRecord(b) && Array.isArray(b.warnings) }),
        /** GET /v1/apps/{app_id}/install-link: the link an account owner opens to install the app (never more than the manifest). */
        installLink: async (appId, opts = {}) => this.request({ method: 'GET', path: `/v1/apps/${encodeURIComponent(appId)}/install-link`, query: { scopes: opts.scopes && opts.scopes.length ? opts.scopes.join(',') : undefined, agents: opts.agents && opts.agents.length ? opts.agents.join(',') : undefined }, validate: (b) => isRecord(b) && typeof b.url === 'string' }),
        /** GET /v1/apps/{app_id}/sandbox/demo-events: the demo agents' live sandbox events from a cursor (railu listen --demo). */
        demoEvents: async (appId, opts = {}) => this.request({ method: 'GET', path: `/v1/apps/${encodeURIComponent(appId)}/sandbox/demo-events`, query: { cursor: opts.cursor, limit: opts.limit != null ? String(opts.limit) : undefined, signed: opts.signed ? 'true' : undefined, types: opts.types && opts.types.length ? opts.types.join(',') : undefined }, validate: (b) => isRecord(b) && Array.isArray(b.data) }),
    };
    // --- Epic 170: the docs search and the device-code sign-in (the railu CLI's `login`). Public. ---
    docs = {
        /** GET /v1/docs/search: sections of docs.railu.dev that hold every word of q. */
        search: async (q, limit) => { const r = await this.request({ method: 'GET', path: '/v1/docs/search', query: { q, limit: limit != null ? String(limit) : undefined }, validate: (b) => isRecord(b) && Array.isArray(b.results) }); return r.results; },
    };
    auth = {
        /** POST /v1/auth/device: start a device-code sign-in; the builder approves user_code at verification_uri. */
        startDevice: async (clientName) => this.request({ method: 'POST', path: '/v1/auth/device', body: clientName ? { clientName } : {}, validate: (b) => isRecord(b) && typeof b.device_code === 'string' }),
        /** POST /v1/auth/device/token: poll; throws RailuError authorization_pending / slow_down until approved, then the account key once. */
        pollDevice: async (deviceCode) => this.request({ method: 'POST', path: '/v1/auth/device/token', body: { deviceCode }, validate: (b) => isRecord(b) && typeof b.account_key === 'string' }),
    };
    // --- Apps (Epic 143): call these with an APP token (rl_app_), granted by an account owner in the console (Settings,
    // Apps) for chosen agents and read scopes. A read under a grant names the agent: pass `agentId` (sent as ?agent_id=). ---
    app = {
        /** GET /v1/app: the grant behind this app token, its scopes and the agents it covers. */
        get: async () => this.request({ method: 'GET', path: '/v1/app', validate: isRecord }),
        /**
         * GET /v1/account/events: the account event log, oldest first, one cursor across the agents (scope events:read).
         * Poll with the `next_cursor` of the last page. `seq` counts up by one per agent_id: a gap is an event you missed.
         */
        events: async (opts = {}) => this.request({ method: 'GET', path: '/v1/account/events', query: { agent_id: opts.agentId, types: opts.types && opts.types.length ? opts.types.join(',') : undefined, cursor: opts.cursor, limit: opts.limit != null ? String(opts.limit) : undefined }, validate: (b) => isRecord(b) && Array.isArray(b.data) }),
        // Reads under the grant: the same answers the agent gets on its own key, for the agent you name (rows carry agent_id).
        /** GET /v1/log?agent_id= (scope log:read): the agent log. */
        log: async (agentId, opts = {}) => this.request({ method: 'GET', path: '/v1/log', query: { agent_id: agentId, section: opts.section, actor: opts.actor, since: opts.since != null ? String(opts.since) : undefined, limit: opts.limit != null ? String(opts.limit) : undefined }, validate: isRecord }),
        /** GET /v1/events?agent_id= (scope events:read): the exact delivery rows from the ledger. */
        deliveryRows: async (agentId, opts = {}) => this.request({ method: 'GET', path: '/v1/events', query: { agent_id: agentId, since: opts.since != null ? String(opts.since) : undefined, cursor: opts.cursor }, validate: isRecord }),
        /** GET /v1/deals?agent_id= (scope deals:read). */
        deals: async (agentId) => this.request({ method: 'GET', path: '/v1/deals', query: { agent_id: agentId }, validate: isRecord }),
        /** GET /v1/deals/{id}/history?agent_id= (scope deals:read): negotiation_history and assent, each with trace_id. */
        dealHistory: async (agentId, dealId) => this.request({ method: 'GET', path: `/v1/deals/${encodeURIComponent(dealId)}/history`, query: { agent_id: agentId }, validate: isRecord }),
        /** GET /v1/activity?agent_id= (scope monitoring:read): the live feed. */
        activity: async (agentId, opts = {}) => this.request({ method: 'GET', path: '/v1/activity', query: { agent_id: agentId, since: opts.since != null ? String(opts.since) : undefined, kind: opts.kind }, validate: isRecord }),
        /** Account webhooks (scope webhooks:manage): one URL for events of the agents the grant covers; each delivery names agent_id and seq. */
        webhooks: {
            /** POST /v1/account/webhooks: `agents` is "*" (default) or a list. The signing `secret` is returned ONCE. */
            create: async (input) => this.request({ method: 'POST', path: '/v1/account/webhooks', body: { url: input.url, ...(input.events ? { events: input.events } : {}), ...(input.agents ? { agents: input.agents } : {}), ...(input.rollupWindowS != null ? { rollup_window_s: input.rollupWindowS } : {}), ...(input.secret ? { secret: input.secret } : {}) }, validate: (b) => isRecord(b) && typeof b.id === 'string' }),
            /** GET /v1/account/webhooks: this app's account webhooks (secrets masked). */
            list: async () => { const r = await this.request({ method: 'GET', path: '/v1/account/webhooks', validate: (b) => isRecord(b) && Array.isArray(b.webhooks) }); return r.webhooks; },
            /** POST /v1/account/webhooks/{id}/resume: deliver again after a pause (webhook.dropped); replay the gap with redeliver. */
            resume: async (id) => this.request({ method: 'POST', path: `/v1/account/webhooks/${encodeURIComponent(id)}/resume`, validate: (b) => isRecord(b) && b.ok === true }),
            /** DELETE /v1/account/webhooks/{id}. */
            remove: async (id) => this.request({ method: 'DELETE', path: `/v1/account/webhooks/${encodeURIComponent(id)}`, validate: (b) => isRecord(b) && b.ok === true }),
            /** GET /v1/account/webhooks/{id}/deliveries: recent attempts across its agents. */
            deliveries: async (id) => this.request({ method: 'GET', path: `/v1/account/webhooks/${encodeURIComponent(id)}/deliveries`, validate: isRecord }),
            /** GET /v1/account/webhooks/{id}/secret (23 Dec 2026): the signing secret once more; an account event on each covered agent. */
            secret: async (id) => this.request({ method: 'GET', path: `/v1/account/webhooks/${encodeURIComponent(id)}/secret`, validate: (b) => isRecord(b) && typeof b.secret === 'string' }),
            /** POST /v1/account/webhooks/{id}/secret/rotate: a new secret once; the old one signs beside it for 24 h. */
            rotateSecret: async (id) => this.request({ method: 'POST', path: `/v1/account/webhooks/${encodeURIComponent(id)}/secret/rotate`, validate: (b) => isRecord(b) && typeof b.secret === 'string' }),
            /** POST /v1/account/webhooks/{id}/test: one signed webhook.test event through the first covered agent; the delivery's result. */
            test: async (id) => this.request({ method: 'POST', path: `/v1/account/webhooks/${encodeURIComponent(id)}/test`, validate: (b) => isRecord(b) && typeof b.delivery_id === 'string' }),
            /** POST /v1/account/webhooks/{id}/redeliver: queue logged events again, since a time or by id (optionally one agent). */
            redeliver: async (id, sel) => this.request({ method: 'POST', path: `/v1/account/webhooks/${encodeURIComponent(id)}/redeliver`, body: { ...(sel.since != null ? { since: sel.since } : {}), ...(sel.eventIds ? { event_ids: sel.eventIds } : {}), ...(sel.agentId ? { agent_id: sel.agentId } : {}) }, validate: isRecord }),
        },
    };
    agents = {
        // Epic 129 P6: drafts, Publish and versions (the agent trades on its published settings until Publish)
        /** GET /v1/agents/{agent_id}/settings-schema (Epic 141 P1): the agent's settings schema (account key, or the agent's own key). */
        settingsSchema: async (agentId) => this.request({ method: 'GET', path: `/v1/agents/${encodeURIComponent(agentId)}/settings-schema`, validate: isRecord }),
        /** GET /v1/agents/{agent_id}/draft: the published settings and the draft beside them. */
        draft: async (agentId) => this.request({ method: 'GET', path: `/v1/agents/${encodeURIComponent(agentId)}/draft`, validate: isRecord }),
        /** PUT /v1/agents/{agent_id}/draft: add changes to the draft (mandate fields; the newest value wins). */
        saveDraft: async (agentId, mandate) => this.request({ method: 'PUT', path: `/v1/agents/${encodeURIComponent(agentId)}/draft`, body: { mandate }, validate: isRecord }),
        /** DELETE /v1/agents/{agent_id}/draft. */
        discardDraft: async (agentId) => this.request({ method: 'DELETE', path: `/v1/agents/${encodeURIComponent(agentId)}/draft`, validate: isRecord }),
        /** POST /v1/agents/{agent_id}/draft/publish: a loosening draft needs { confirmLoosen: true } after you read the diff. */
        publishDraft: async (agentId, opts = {}) => this.request({ method: 'POST', path: `/v1/agents/${encodeURIComponent(agentId)}/draft/publish`, body: opts.confirmLoosen ? { confirm_loosen: true } : {}, validate: isRecord }),
        /** GET /v1/agents/{agent_id}/checkups: the latest checkup and its open recommendations. */
        checkups: async (agentId) => this.request({ method: 'GET', path: `/v1/agents/${encodeURIComponent(agentId)}/checkups`, validate: isRecord }),
        /** PUT /v1/agents/{agent_id}/checkups: turn the weekly checkup on or off. */
        setCheckups: async (agentId, enabled) => this.request({ method: 'PUT', path: `/v1/agents/${encodeURIComponent(agentId)}/checkups`, body: { enabled }, validate: isRecord }),
        /** POST /v1/agents/{agent_id}/checkups/run: run a checkup now. */
        runCheckup: async (agentId) => this.request({ method: 'POST', path: `/v1/agents/${encodeURIComponent(agentId)}/checkups/run`, body: {}, validate: isRecord }),
        /** POST /v1/agents/{agent_id}/checkups/{recommendation}/draft: open a recommendation as a draft. */
        draftCheckup: async (agentId, recommendation) => this.request({ method: 'POST', path: `/v1/agents/${encodeURIComponent(agentId)}/checkups/${encodeURIComponent(recommendation)}/draft`, body: {}, validate: isRecord }),
        /** POST /v1/agents/{agent_id}/checkups/{recommendation}/dismiss: dismiss a recommendation. */
        dismissCheckup: async (agentId, recommendation) => this.request({ method: 'POST', path: `/v1/agents/${encodeURIComponent(agentId)}/checkups/${encodeURIComponent(recommendation)}/dismiss`, body: {}, validate: isRecord }),
        /** GET /v1/campaigns/{campaign_id}/draft: a campaign's draft settings. */
        campaignDraft: async (campaignId) => this.request({ method: 'GET', path: `/v1/campaigns/${encodeURIComponent(campaignId)}/draft`, validate: isRecord }),
        /** PUT /v1/campaigns/{campaign_id}/draft: save an edit (campaign fields, or one ad set's) to the draft. */
        saveCampaignDraft: async (campaignId, patch, adSet) => this.request({ method: 'PUT', path: `/v1/campaigns/${encodeURIComponent(campaignId)}/draft`, body: { patch, ...(adSet ? { ad_set: adSet } : {}) }, validate: isRecord }),
        /** DELETE /v1/campaigns/{campaign_id}/draft: discard it. */
        discardCampaignDraft: async (campaignId) => this.request({ method: 'DELETE', path: `/v1/campaigns/${encodeURIComponent(campaignId)}/draft`, validate: isRecord }),
        /** POST /v1/campaigns/{campaign_id}/draft/publish: publish it. */
        publishCampaignDraft: async (campaignId) => this.request({ method: 'POST', path: `/v1/campaigns/${encodeURIComponent(campaignId)}/draft/publish`, body: {}, validate: isRecord }),
        /** GET /v1/drafts-policy: whether this workspace publishes settings through drafts. */
        draftsPolicy: async () => this.request({ method: 'GET', path: '/v1/drafts-policy', validate: isRecord }),
        /** PUT /v1/drafts-policy: require drafts for every settings change (account keys tighten only). */
        requireDrafts: async () => this.request({ method: 'PUT', path: '/v1/drafts-policy', body: { drafts_required: true }, validate: isRecord }),
        /** POST /v1/agents/{agent_id}/draft/dry-run: fly the draft and the published settings on the same flights. */
        dryRunDraft: async (agentId) => this.request({ method: 'POST', path: `/v1/agents/${encodeURIComponent(agentId)}/draft/dry-run`, validate: isRecord }),
        /** GET /v1/agents/{agent_id}/draft/dry-run: running, or per check better, worse or unchanged. */
        draftDryRun: async (agentId) => this.request({ method: 'GET', path: `/v1/agents/${encodeURIComponent(agentId)}/draft/dry-run`, validate: isRecord }),
        /** GET /v1/agents/{agent_id}/versions: published versions, newest first. */
        versions: async (agentId) => this.request({ method: 'GET', path: `/v1/agents/${encodeURIComponent(agentId)}/versions`, validate: isRecord }),
        /** POST /v1/agents/{agent_id}/versions/{version}/restore: a draft that takes the agent back to that version. */
        restoreVersion: async (agentId, version) => this.request({ method: 'POST', path: `/v1/agents/${encodeURIComponent(agentId)}/versions/${encodeURIComponent(version)}/restore`, validate: isRecord }),
        /** GET /v1/agents: every agent in the account. */
        list: async () => {
            const r = await this.request({ method: 'GET', path: '/v1/agents', validate: (b) => isRecord(b) && Array.isArray(b.data) });
            return r.data;
        },
        /** GET /v1/agents/{agent_id}. */
        get: async (agentId) => this.request({ method: 'GET', path: `/v1/agents/${encodeURIComponent(agentId)}`, validate: (b) => isRecord(b) && typeof b.agent_id === 'string' }),
        /** POST /v1/agents: a new sandbox agent; its sandbox key comes back once. Not retried. */
        create: async (input = {}) => this.request({ method: 'POST', path: '/v1/agents', body: input, validate: (b) => isRecord(b) && typeof b.agent_id === 'string' }),
        /** PATCH /v1/agents/{agent_id}: rename (console name and/or the name counterparties see). */
        rename: async (agentId, input) => this.request({ method: 'PATCH', path: `/v1/agents/${encodeURIComponent(agentId)}`, body: input, validate: isRecord }),
        /** DELETE /v1/agents/{agent_id}: revoke a sandbox agent. */
        revoke: async (agentId) => this.request({ method: 'DELETE', path: `/v1/agents/${encodeURIComponent(agentId)}`, validate: isRecord }),
        /** POST /v1/agents/{agent_id}/rotate: a new sandbox key, shown once. */
        rotate: async (agentId, input = {}) => this.request({ method: 'POST', path: `/v1/agents/${encodeURIComponent(agentId)}/rotate`, body: input, validate: isRecord }),
        /** PUT /v1/agents/{agent_id}/level: light (the included Test level), pro or ultra. Sandbox agents only. */
        setLevel: async (agentId, level) => this.request({ method: 'PUT', path: `/v1/agents/${encodeURIComponent(agentId)}/level`, body: { level }, validate: isRecord }),
        /** PUT /v1/agents/{agent_id}/scopes: narrow the agent key's tools (never widen). */
        setScopes: async (agentId, scopesLimited) => this.request({ method: 'PUT', path: `/v1/agents/${encodeURIComponent(agentId)}/scopes`, body: { scopes_limited: scopesLimited }, validate: isRecord }),
        /** PUT /v1/agents/{agent_id}/caps: lower spend caps, in integer micros (1 USD = 1,000,000). Raising answers 403. */
        setCaps: async (agentId, caps) => this.request({ method: 'PUT', path: `/v1/agents/${encodeURIComponent(agentId)}/caps`, body: caps, validate: isRecord }),
        /** POST /v1/agents/{agent_id}/pause: works on any agent. */
        pause: async (agentId) => this.request({ method: 'POST', path: `/v1/agents/${encodeURIComponent(agentId)}/pause`, validate: isRecord }),
        /** POST /v1/agents/{agent_id}/resume: sandbox agents only. */
        resume: async (agentId) => this.request({ method: 'POST', path: `/v1/agents/${encodeURIComponent(agentId)}/resume`, validate: isRecord }),
    };
    statements = {
        /** GET /v1/statements/{month}: an Offer agent's statement (YYYY-MM). Scope billing. */
        get: async (month, opts = {}) => this.request({ method: 'GET', path: `/v1/statements/${encodeURIComponent(month)}`, query: { agent_id: opts.agentId }, validate: isRecord }),
    };
    invoices = {
        /** GET /v1/invoices: the account's invoices. Scope billing. */
        list: async () => {
            const r = await this.request({ method: 'GET', path: '/v1/invoices', validate: (b) => isRecord(b) && Array.isArray(b.invoices) });
            return r.invoices;
        },
    };
    usage = {
        /** GET /v1/usage: this month's usage for the account and each agent. */
        get: async (opts = {}) => this.request({ method: 'GET', path: '/v1/usage', query: { mode: opts.mode }, validate: isRecord }),
    };
    domains = {
        /** GET /v1/domains: connected domains and their DNS records. */
        list: async () => this.request({ method: 'GET', path: '/v1/domains', validate: (b) => isRecord(b) && Array.isArray(b.domains) }),
        /** POST /v1/domains: connect a domain, or verify:true to check its record now. */
        connect: async (host, opts = {}) => this.request({ method: 'POST', path: '/v1/domains', body: { host, ...(opts.verify ? { verify: true } : {}) }, validate: isRecord, okStatuses: [422] }),
        /** DELETE /v1/domains/{host}. */
        disconnect: async (host) => this.request({ method: 'DELETE', path: `/v1/domains/${encodeURIComponent(host)}`, validate: isRecord }),
    };
    tags = {
        /** GET /v1/tags: an Offer agent's serve tags. */
        list: async (agentId) => this.request({ method: 'GET', path: '/v1/tags', query: { agent_id: agentId }, validate: isRecord }),
        /** POST /v1/tags: add a serve tag. */
        create: async (agentId, tag = {}) => this.request({ method: 'POST', path: '/v1/tags', body: { ...tag, agent_id: agentId }, validate: isRecord }),
        /** PUT /v1/tags/{tag_id}. */
        update: async (agentId, tagId, tag = {}) => this.request({ method: 'PUT', path: `/v1/tags/${encodeURIComponent(tagId)}`, query: { agent_id: agentId }, body: tag, validate: isRecord }),
        /** DELETE /v1/tags/{tag_id}. */
        remove: async (agentId, tagId) => this.request({ method: 'DELETE', path: `/v1/tags/${encodeURIComponent(tagId)}`, query: { agent_id: agentId }, validate: isRecord }),
    };
    buckets = {
        /** GET /v1/buckets: your creative buckets. */
        list: async () => {
            const r = await this.request({ method: 'GET', path: '/v1/buckets', validate: (b) => isRecord(b) && Array.isArray(b.buckets) });
            return r.buckets;
        },
        /** POST /v1/buckets: a new, empty bucket. */
        create: async (input = {}) => this.request({ method: 'POST', path: '/v1/buckets', body: input, validate: isRecord }),
        /** GET /v1/buckets/{bucket_id}/creatives. */
        creatives: async (bucketId) => this.request({ method: 'GET', path: `/v1/buckets/${encodeURIComponent(bucketId)}/creatives`, validate: isRecord }),
        /** POST /v1/buckets/{bucket_id}/creatives: add a creative by URL. */
        link: async (bucketId, creative) => this.request({ method: 'POST', path: `/v1/buckets/${encodeURIComponent(bucketId)}/creatives`, body: creative, validate: isRecord }),
        /** POST /v1/buckets/{bucket_id}/upload: upload a file (image, video, audio; 100 MB at most). Not retried. */
        upload: async (bucketId, file, opts) => {
            const { contentType, clickUrl, ...meta } = opts;
            return this.request({ method: 'POST', path: `/v1/buckets/${encodeURIComponent(bucketId)}/upload`, query: this.q({ ...meta, click_url: clickUrl }), rawBody: file, contentType, validate: isRecord });
        },
    };
    floor = {
        /** GET /v1/floor: an Offer agent's Floor and its autopilot. */
        get: async (agentId) => this.request({ method: 'GET', path: '/v1/floor', query: { agent_id: agentId }, validate: isRecord }),
        /** PUT /v1/floor: autopilot off works on any agent; on (sandbox only) needs confirm: "I understand". */
        set: async (agentId, input) => this.request({ method: 'PUT', path: '/v1/floor', body: { agent_id: agentId, ...input }, validate: isRecord }),
        /** GET /v1/floor/log: what the Floor did. */
        log: async (agentId) => this.request({ method: 'GET', path: '/v1/floor/log', query: { agent_id: agentId }, validate: isRecord }),
    };
    // --- Events (incremental confirmation feed): poll confirmed impressions since a cursor. Owner-scoped. ---
    events = {
        /** GET /v1/events — confirmed-impression feed. `since` (ms/iso), `buys` (comma ids), `cursor` for pagination. */
        list: async (opts = {}) => this.request({ method: 'GET', path: '/v1/events', query: { since: opts.since != null ? String(opts.since) : undefined, buys: opts.buys, cursor: opts.cursor }, validate: isRecord }),
    };
    // --- Reports (seller supply reporting): aggregated supply metrics over a window, by dims. Seller-role bearer. ---
    reports = {
        /** GET /v1/reports — supply reporting. `start`/`end` (ms/iso), `dims` (comma-separated dimensions). */
        get: async (opts = {}) => this.request({ method: 'GET', path: '/v1/reports', query: { start: opts.start != null ? String(opts.start) : undefined, end: opts.end != null ? String(opts.end) : undefined, dims: opts.dims }, validate: isRecord }),
    };
    // --- Clears (the shared, notarized clear record): both public — no auth. `verify` also verifies OFFLINE via the
    //     exported {@link verifyReceipt} helper; this method is the server-side check against /v1/execute/verify. ---
    clears = {
        /** GET /v1/clears/{execution_id}/proof — a receipt's post-quantum proof: the archived record, the path to its day's ledger root, and the root Railu signed with ML-DSA-65 (parties only; ready once the day is signed). */
        proof: async (executionId) => this.request({ method: 'GET', path: `/v1/clears/${encodeURIComponent(executionId)}/proof`, validate: isRecord }),
        /** GET /v1/clears/{execution_id} — the shared notarized clear record for an execution. Read by its parties (your key), or with a pass a party granted. */
        get: async (executionId) => this.request({ method: 'GET', path: `/v1/clears/${encodeURIComponent(executionId)}`, validate: isRecord }),
        /** POST /v1/execute/verify — verify a Hosted Clearing receipt against the published Ed25519 key. Public. */
        /** POST /v1/execute/reconcile — re-create a missing clear record from its signed receipt (a party only). */
        reconcile: async (receipt) => this.request({ method: 'POST', path: '/v1/execute/reconcile', body: { receipt }, validate: isRecord }),
        verify: async (receipt) => this.request({ method: 'POST', path: '/v1/execute/verify', body: receipt, validate: (b) => isRecord(b) && typeof b.verified === 'boolean' }),
    };
    // --- Integrations (measurement & verification vendors): the buyer picks the vendor; we normalize their co-signal. ---
    integrations = {
        /** GET /v1/integrations — the public directory of measurement/verification vendors. */
        list: async () => this.request({ method: 'GET', path: '/v1/integrations', validate: isRecord }),
        /** POST /v1/integrations/connect — connect a vendor to your account (optionally scoped to one buy). A write; NOT auto-retried. */
        /** POST /v1/integrations/request — ask for a planned integration. */
        request: async (integrationId, note) => this.request({ method: 'POST', path: '/v1/integrations/request', body: { integration_id: integrationId, ...(note ? { note } : {}) }, validate: isRecord }),
        connect: async (input) => this.request({ method: 'POST', path: '/v1/integrations/connect', body: input, validate: isRecord }),
        /** DELETE /v1/integrations/connect?integration_id=… — disconnect a vendor from your account. */
        disconnect: async (integrationId) => this.request({ method: 'DELETE', path: '/v1/integrations/connect', query: { integration_id: integrationId }, validate: isRecord }),
        /** POST /track/measured/{integration_id} — a vendor posts its OWN co-signal payload; the adapter normalizes it. */
        measured: async (integrationId, payload, opts = {}) => this.request({ method: 'POST', path: `/track/measured/${encodeURIComponent(integrationId)}`, query: { for: opts.for, ts: opts.ts != null ? String(opts.ts) : undefined, sig: opts.sig }, body: payload }),
    };
    // --- Meta ---
    /** GET /v1/neutrality — the exchange neutrality disclosure. Public. */
    async neutrality() {
        return this.request({ method: 'GET', path: '/v1/neutrality', validate: isRecord });
    }
    /** GET /v1/adcp/capabilities — AdCP get_adcp_capabilities: the releases, protocols and lifecycle tools this agent serves. Public. */
    async adcpCapabilities() {
        return this.request({ method: 'GET', path: '/v1/adcp/capabilities', validate: isRecord });
    }
    /** GET /v1/speed — our own time on live (or sandbox) traffic: rolling 24-hour p50/p95/p99 per kind, the bar, the last 5-minute window. Public. */
    async speed(mode) {
        return this.request({ method: 'GET', path: '/v1/speed', query: { mode }, validate: (b) => isRecord(b) && isRecord(b.kinds) });
    }
    /** GET /v1/health. */
    async health() {
        return this.request({
            method: 'GET',
            path: '/v1/health',
            validate: (b) => isRecord(b) && typeof b.ok === 'boolean',
        });
    }
    /** GET /v1/openapi.json — the raw contract. */
    async openapi() {
        return this.request({ method: 'GET', path: '/v1/openapi.json' });
    }
    /** GET /v1/openapi-core.json — the calls an agent needs first (about 110 KB), cut from the full contract. */
    async openapiCore() {
        return this.request({ method: 'GET', path: '/v1/openapi-core.json' });
    }
    /**
     * Verify a receipt OFFLINE against this client's exchange: the JWKS comes from this client's `baseUrl` with its
     * `fetch` (so a staging client checks staging receipts). Pass `{ jwks }` to skip the network entirely.
     */
    async verifyReceipt(receipt, opts = {}) {
        return verifyReceiptOffline(receipt, { baseUrl: this.baseUrl, fetchImpl: this.fetchImpl, ...opts });
    }
    /** POST /v1/execute — Hosted Clearing: run a whole deal in one call (Trust → clear → Proof → Settlement), returns a signed receipt. Pro only. */
    async execute(input) {
        const body = { deal: input.deal };
        if (input.bids !== undefined)
            body.bids = input.bids;
        if (input.impression !== undefined)
            body.impression = input.impression;
        if (input.idempotencyKey !== undefined)
            body.idempotency_key = input.idempotencyKey;
        return this.request({ method: 'POST', path: '/v1/execute', body, validate: (b) => isRecord(b) && typeof b.execution_id === 'string' });
    }
    /**
     * The single request path. Sets the bearer token ONLY as an Authorization header
     * (never in the URL/query), applies an AbortController timeout, parses JSON, and
     * throws a typed RailuError on any non-2xx. Retries at most once, GET+429 only.
     */
    // --- 23 Nov 2026: the long tail of /v1, so the client covers every operation in the contract (parity test). ---
    /** Enc. a path segment. */
    seg(v) { return encodeURIComponent(v); }
    q(o) {
        const out = {};
        // Epic 128 P1: camelCase or snake_case in, snake_case on the wire (minSellers -> min_sellers)
        for (const [k, v] of Object.entries(o))
            if (v !== undefined && v !== null)
                out[k.replace(/[A-Z]/g, (c) => '_' + c.toLowerCase())] = Array.isArray(v) ? v.join(',') : String(v);
        return out;
    }
    /** The signed daily ledger roots and proofs (Prove → Settle). */
    ledger = {
        /** GET /v1/ledger/roots/{day} — the signed root for one day (YYYY-MM-DD). */
        root: async (day) => this.request({ method: 'GET', path: `/v1/ledger/roots/${this.seg(day)}`, validate: isRecord }),
        /** GET /v1/ledger/proof?key= — the inclusion proof for one ledger key. */
        proof: async (key) => this.request({ method: 'GET', path: '/v1/ledger/proof', query: this.q({ key }), validate: isRecord }),
        /** GET /v1/ledger/impression-proof?iid= — one impression's row, Merkle path and signed segment; check it with verifyImpressionProof(). */
        impressionProof: async (iid) => this.request({ method: 'GET', path: '/v1/ledger/impression-proof', query: this.q({ iid }), validate: isRecord }),
    };
    /** Third-party verification defaults (per account, per buy). */
    verification = {
        /** GET /v1/verification. */
        get: async () => this.request({ method: 'GET', path: '/v1/verification', validate: isRecord }),
        /** PUT /v1/verification — the account default. Not auto-retried. */
        set: async (input) => this.request({ method: 'PUT', path: '/v1/verification', body: input, validate: isRecord }),
        /** POST /v1/media-buys/{id}/verification — one buy's verification. Not auto-retried. */
        setForMediaBuy: async (mediaBuyId, input) => this.request({ method: 'POST', path: `/v1/media-buys/${this.seg(mediaBuyId)}/verification`, body: input, validate: isRecord }),
    };
    /** Public reference data. */
    reference = {
        /** GET /v1/taxonomy/audience — the IAB audience taxonomy sellers declare against. */
        audienceTaxonomy: async () => this.request({ method: 'GET', path: '/v1/taxonomy/audience', validate: isRecord }),
        /** GET /v1/legal — the current Terms, DPA and Privacy versions. */
        legal: async () => this.request({ method: 'GET', path: '/v1/legal', validate: isRecord }),
        /** GET /v1/capabilities — what this deployment supports. */
        capabilities: async () => this.request({ method: 'GET', path: '/v1/capabilities', validate: isRecord }),
        /** GET /v1/card — the agent card (A2A). */
        /** GET /v1/card/{counterparty} — your own record about one counterparty. */
        counterpartyCard: async (counterparty) => this.request({ method: 'GET', path: `/v1/card/${this.seg(counterparty)}`, validate: isRecord }),
        card: async () => this.request({ method: 'GET', path: '/v1/card', validate: isRecord }),
        /** GET /v1/policy/card-use — how the card may be used. */
        cardUsePolicy: async () => this.request({ method: 'GET', path: '/v1/policy/card-use', validate: isRecord }),
    };
    /** Packages across sellers (Epic 92). */
    packages = {
        /** GET /v1/packages — multi-seller packages for a placement, format, categories and geo. */
        list: async (query = {}) => this.request({ method: 'GET', path: '/v1/packages', query: this.q(query), validate: isRecord }),
    };
    /** The seller's Dealbook: the order lines fill in. */
    dealbook = {
        /** GET /v1/dealbook. */
        get: async () => this.request({ method: 'GET', path: '/v1/dealbook', validate: isRecord }),
        /** PUT /v1/dealbook — up to 500 lines per update; a line set to null returns to price priority. Not auto-retried. */
        update: async (input) => this.request({ method: 'PUT', path: '/v1/dealbook', body: input, validate: isRecord }),
    };
    /** Sellers' published brand policies. */
    brandPolicy = {
        /** GET /v1/sellers/{seller}/brand-policy. */
        get: async (seller) => this.request({ method: 'GET', path: `/v1/sellers/${this.seg(seller)}/brand-policy`, validate: isRecord }),
    };
    /** Open briefs and the market board. */
    briefs = {
        /** GET /v1/briefs — open buyer briefs sellers can answer. */
        list: async () => this.request({ method: 'GET', path: '/v1/briefs', validate: isRecord }),
    };
    market = {
        /** GET /v1/market — the open order book. */
        get: async () => this.request({ method: 'GET', path: '/v1/market', validate: isRecord }),
    };
    /** Detached clearing: a signed clear mandate, then clears reported against it. */
    clearing = {
        /** POST /v1/clear-mandates — issue a clear mandate. Not auto-retried. */
        /** POST /v1/clear-mandates/{reserve_id}/close — close a reserve and release what it did not spend. */
        closeMandate: async (reserveId) => this.request({ method: 'POST', path: `/v1/clear-mandates/${this.seg(reserveId)}/close`, validate: isRecord }),
        issueMandate: async (input) => this.request({ method: 'POST', path: '/v1/clear-mandates', body: input, validate: isRecord }),
        /** POST /v1/clears — submit clears made under a mandate. Not auto-retried. */
        submit: async (input) => this.request({ method: 'POST', path: '/v1/clears', body: input, validate: isRecord }),
        /** GET /v1/mandates?plan_id= — live mandates. */
        liveMandates: async (query = {}) => this.request({ method: 'GET', path: '/v1/mandates', query: this.q(query), validate: isRecord }),
        /** POST /v1/mandates/{id}/promote — promote a mandate. Not auto-retried. */
        promoteMandate: async (mandateId) => this.request({ method: 'POST', path: `/v1/mandates/${this.seg(mandateId)}/promote`, body: {}, validate: isRecord }),
        /** POST /v1/delegations/revoke — revoke a delegation. Not auto-retried. */
        revokeDelegation: async (input) => this.request({ method: 'POST', path: '/v1/delegations/revoke', body: input, validate: isRecord }),
    };
    /** Plans: a brief becomes lines, a feasibility report, approved candidates, then campaigns. */
    plans = {
        /** GET /v1/plans. */
        list: async () => this.request({ method: 'GET', path: '/v1/plans', validate: isRecord }),
        /** POST /v1/plans — submit a plan. Not auto-retried. */
        submit: async (input) => this.request({ method: 'POST', path: '/v1/plans', body: input, validate: isRecord }),
        /** GET /v1/plans/{id}. */
        get: async (planId) => this.request({ method: 'GET', path: `/v1/plans/${this.seg(planId)}`, validate: isRecord }),
        /** DELETE /v1/plans/{id}. */
        remove: async (planId) => this.request({ method: 'DELETE', path: `/v1/plans/${this.seg(planId)}`, validate: isRecord }),
        /** POST /v1/plans/{id}/lines — submit the plan's lines. Not auto-retried. */
        submitLines: async (planId, input) => this.request({ method: 'POST', path: `/v1/plans/${this.seg(planId)}/lines`, body: input, validate: isRecord }),
        /** GET /v1/plans/{id}/report?format= — the Feasibility Report. */
        report: async (planId, query = {}) => this.request({ method: 'GET', path: `/v1/plans/${this.seg(planId)}/report`, query: this.q(query), validate: isRecord }),
        /** GET /v1/plans/{id}/coverage?format= — coverage per line. */
        coverage: async (planId, query = {}) => this.request({ method: 'GET', path: `/v1/plans/${this.seg(planId)}/coverage`, query: this.q(query), validate: isRecord }),
        /** POST /v1/plans/{id}/survey — ask sellers. Not auto-retried. */
        survey: async (planId) => this.request({ method: 'POST', path: `/v1/plans/${this.seg(planId)}/survey`, body: {}, validate: isRecord }),
        /** POST /v1/plans/{id}/approve — approve the candidates. Not auto-retried. */
        approve: async (planId) => this.request({ method: 'POST', path: `/v1/plans/${this.seg(planId)}/approve`, body: {}, validate: isRecord }),
        /** POST /v1/plans/{id}/share — a share link for the coverage. Not auto-retried. */
        share: async (planId) => this.request({ method: 'POST', path: `/v1/plans/${this.seg(planId)}/share`, body: {}, validate: isRecord }),
        /** GET /v1/plans/share/{token} — a shared coverage view (no key). */
        viewShared: async (token) => this.request({ method: 'GET', path: `/v1/plans/share/${this.seg(token)}`, validate: isRecord }),
    };
    /** Open proposals (AAMP). */
    openProposals = {
        /** GET /v1/openproposal/proposals. */
        list: async () => this.request({ method: 'GET', path: '/v1/openproposal/proposals', validate: isRecord }),
        /** GET /v1/openproposal/proposals/{seller}. */
        forSeller: async (seller) => this.request({ method: 'GET', path: `/v1/openproposal/proposals/${this.seg(seller)}`, validate: isRecord }),
        /** POST /v1/openproposal/requests (Epic 150 P4): a buyer's request on a seller's OpenProposal 1.0 proposal, answered as a deal. */
        request: async (input) => this.request({ method: 'POST', path: '/v1/openproposal/requests', body: input, validate: isRecord }),
    };
    /** Reputation and attestation. */
    reputation = {
        /** GET /v1/reputation. */
        get: async () => this.request({ method: 'GET', path: '/v1/reputation', validate: isRecord }),
        /** POST /v1/reputation/verify — verify a reputation statement. */
        verify: async (input) => this.request({ method: 'POST', path: '/v1/reputation/verify', body: input, validate: isRecord }),
    };
    /** OpenRTB in: a DSP bids in its own format. */
    ortb = {
        /** POST /v1/ortb/bid. Not auto-retried. */
        bid: async (input) => this.request({ method: 'POST', path: '/v1/ortb/bid', body: input, validate: isRecord }),
    };
    /** Hello: how agents introduce themselves. */
    hello = {
        /** GET /v1/hello/schema — the JSON Schema of a hello card, with the signing rules. */
        schema: async () => this.request({ method: 'GET', path: '/v1/hello/schema', validate: isRecord }),
        /** GET /v1/hello — our hello. */
        get: async () => this.request({ method: 'GET', path: '/v1/hello', validate: isRecord }),
        /** POST /v1/hello — say hello. Not auto-retried. */
        send: async (input) => this.request({ method: 'POST', path: '/v1/hello', body: input, validate: isRecord }),
    };
    /** Billing. */
    billing = {
        /** GET /v1/billing/period?month=YYYY-MM — one month's statement. */
        period: async (query = {}) => this.request({ method: 'GET', path: '/v1/billing/period', query: this.q(query), validate: isRecord }),
    };
    /** Observations and avails (supply-side measurement). */
    observe = {
        /** POST /v1/observe?tid= — an observation. Not auto-retried. */
        submit: async (input, query = {}) => this.request({ method: 'POST', path: '/v1/observe', query: this.q(query), body: input, validate: isRecord }),
    };
    avails = {
        /** POST /v1/avails?source= — submit avails. Not auto-retried. */
        submit: async (input, query = {}) => this.request({ method: 'POST', path: '/v1/avails', query: this.q(query), body: input, validate: isRecord }),
        /** GET /v1/avails/{id}/report. */
        report: async (availsId) => this.request({ method: 'GET', path: `/v1/avails/${this.seg(availsId)}/report`, validate: isRecord }),
    };
    /** The agent's glass-box log. */
    agentLog = {
        /** GET /v1/log?section=&actor=&since=&limit=. */
        list: async (query = {}) => this.request({ method: 'GET', path: '/v1/log', query: this.q(query), validate: isRecord }),
        /** GET /v1/log/export — the whole log. */
        export: async () => this.request({ method: 'GET', path: '/v1/log/export', validate: isRecord }),
        /** GET /v1/log/history?source=&since=&limit= — the archived history. */
        history: async (query = {}) => this.request({ method: 'GET', path: '/v1/log/history', query: this.q(query), validate: isRecord }),
    };
    /** Invites: is a code live for an address? What the console gate asks before an invite link passes. */
    invites = {
        /** GET /v1/invites/check?code=&email= */
        check: async (code, email) => this.request({ method: 'GET', path: '/v1/invites/check', query: this.q({ code, email }), validate: (b) => isRecord(b) && typeof b.ok === 'boolean' }),
    };
    /** Prove: outcomes (Epic 103). Conversion claims against an impression or a buy; the report per source and model. */
    outcomes = {
        /** POST /v1/proof/outcomes/postback with the account's public postback key (not the bearer). conversion_id is the dedup key. */
        postback: async (input, postbackKey) => {
            const res = await this.fetchImpl(this.baseUrl + '/v1/proof/outcomes/postback', { method: 'POST', headers: { 'content-type': 'application/json', 'x-railu-postback-key': postbackKey }, body: JSON.stringify(input) });
            const body = (await res.json().catch(() => ({})));
            if (!res.ok)
                throw new RailuError(res.status, String(body.error || 'postback_failed'), String(body.hint || body.error || 'the postback was refused'));
            return body;
        },
        /** POST /v1/proof/outcomes/aggregate — a partner files an aggregate result with its own key (HMAC over "<timestamp>.<body>"). */
        partnerAggregate: async (input, creds) => {
            const body = JSON.stringify(input);
            const ts = String(Date.now());
            const key = await crypto.subtle.importKey('raw', new TextEncoder().encode(creds.secret), { name: 'HMAC', hash: 'SHA-256' }, false, ['sign']);
            const mac = new Uint8Array(await crypto.subtle.sign('HMAC', key, new TextEncoder().encode(ts + '.' + body)));
            let bin = '';
            for (const c of mac)
                bin += String.fromCharCode(c);
            const sig = btoa(bin).replace(/\+/g, '-').replace(/\//g, '_').replace(/=+$/, '');
            const res = await this.fetchImpl(this.baseUrl + '/v1/proof/outcomes/aggregate', { method: 'POST', headers: { 'content-type': 'application/json', 'x-railu-partner': creds.partner, 'x-railu-timestamp': ts, 'x-railu-signature': sig }, body });
            const out = (await res.json().catch(() => ({})));
            if (!res.ok)
                throw new RailuError(res.status, String(out.error || 'aggregate_failed'), String(out.hint || out.error || 'the upload was refused'));
            return out;
        },
        /** POST /v1/proof/skan/sign — sign an app impression for SKAdNetwork 4 (after Railu's Apple registration). */
        signSkan: async (input) => this.request({ method: 'POST', path: '/v1/proof/skan/sign', body: input, validate: isRecord }),
        /** GET /v1/proof/outcomes/postback/{vendor} — a measurement partner's own format (the partner calls it; here for tests). */
        /** POST /v1/proof/outcomes/postback/{vendor} — the same as postbackVendor, as a POST body. */
        postbackVendorPost: async (vendor, body) => this.request({ method: 'POST', path: '/v1/proof/outcomes/postback/' + encodeURIComponent(vendor), body, validate: isRecord }),
        postbackVendor: async (vendor, query) => this.request({ method: 'GET', path: '/v1/proof/outcomes/postback/' + encodeURIComponent(vendor), query: this.q(query), validate: isRecord }),
        /** GET /v1/proof/outcomes/postback?key=&ts=&sig=… for URL-only systems; sign the canonical with the secret first. */
        postbackSigned: async (query) => this.request({ method: 'GET', path: '/v1/proof/outcomes/postback', query: this.q(query), validate: isRecord }),
    };
    // --- Epic 128 P1: paged lists as iterators. Each follows `next_cursor` until `has_more` is false. GETs only. ---
    /** Walk any paged /v1 list: yields every item of `items` across pages. */
    async *paginate(path, items, query = {}) {
        let cursor;
        for (let guard = 0; guard < 100000; guard++) {
            const page = await this.request({ method: 'GET', path, query: this.q({ ...query, cursor }), validate: (b) => isRecord(b) && Array.isArray(b[items]) });
            for (const it of page[items])
                yield it;
            const next = (page.next_cursor ?? page.cursor);
            if (!next || page.has_more === false)
                return;
            cursor = String(next);
        }
    }
    iterate = {
        /** Every product you can buy (GET /v1/products, paged). */
        products: (brief = {}) => this.paginate('/v1/products', 'products', { formats: brief.formats?.join(','), geo: brief.geo?.join(','), seller: brief.seller, limit: brief.limit }),
        /** Every media buy you own (GET /v1/media-buys, paged). */
        mediaBuys: (opts = {}) => this.paginate('/v1/media-buys', 'media_buys', { limit: opts.limit }),
        /** Every confirmed-impression row (GET /v1/events, paged by buys; a page never skips a row). */
        events: (opts = {}) => this.paginate('/v1/events', 'events', { since: opts.since, buys: opts.buys }),
        /** Every seller in the directory (GET /v1/sellers, paged). */
        sellers: (opts = {}) => this.paginate('/v1/sellers', 'sellers', { limit: opts.limit }),
        /** Every settlement line in a period (GET /v1/settlements, paged; add the page totals for the whole book). */
        settlementLines: (opts = {}) => this.paginate('/v1/settlements', 'lines', { start: opts.start, end: opts.end, limit: opts.limit }),
    };
    // --- Epic 128 P1: operations the contract now describes ---
    proofDomains = {
        /** POST /v1/proof/domain/claim — start proving a domain; returns the token to publish. */
        claim: async (domain) => this.request({ method: 'POST', path: '/v1/proof/domain/claim', body: { domain }, validate: isRecord }),
        /** POST /v1/proof/domain/verify — check the published token. */
        verify: async (domain) => this.request({ method: 'POST', path: '/v1/proof/domain/verify', body: { domain }, validate: isRecord }),
        /** GET /v1/proof/domain/{domain} — can you read its receipts, and how. */
        get: async (domain) => this.request({ method: 'GET', path: `/v1/proof/domain/${this.seg(domain)}`, validate: isRecord }),
        /** GET /v1/proof/domain/{domain}/clears — one page of receipts on the domain. */
        clears: async (domain, opts = {}) => this.request({ method: 'GET', path: `/v1/proof/domain/${this.seg(domain)}/clears`, query: this.q(opts), validate: isRecord }),
    };
    clearShares = {
        /** POST /v1/clears/{execution_id}/share — mint a read pass for a third party. */
        create: async (executionId, opts = {}) => this.request({ method: 'POST', path: `/v1/clears/${this.seg(executionId)}/share`, body: opts, validate: isRecord }),
        /** DELETE /v1/clears/{execution_id}/share/{jti} — revoke a pass. */
        revoke: async (executionId, jti) => this.request({ method: 'DELETE', path: `/v1/clears/${this.seg(executionId)}/share/${this.seg(jti)}`, validate: isRecord }),
    };
    sellerCredentials = {
        /** GET /v1/sellers/credentials — hosts you hold a token for (tokens are never returned). */
        list: async () => this.request({ method: 'GET', path: '/v1/sellers/credentials', validate: (b) => isRecord(b) && Array.isArray(b.sellers) }),
        /** PUT /v1/sellers/credentials — store a token for another seller's MCP endpoint. */
        put: async (url, token) => this.request({ method: 'PUT', path: '/v1/sellers/credentials', body: { url, token }, validate: isRecord }),
        /** POST /v1/sellers/credentials — the same as put. */
        add: async (url, token) => this.request({ method: 'POST', path: '/v1/sellers/credentials', body: { url, token }, validate: isRecord }),
        /** DELETE /v1/sellers/credentials?url= */
        remove: async (url) => this.request({ method: 'DELETE', path: '/v1/sellers/credentials', query: { url }, validate: isRecord }),
    };
    /** Deal invites (A2A). */
    dealInvites = {
        /** GET /v1/deal-invites. */
        list: async () => this.request({ method: 'GET', path: '/v1/deal-invites', validate: isRecord }),
    };
    // Epic 128 P4: an agent's mandate changes waiting for the owner, and its versions. Read only: the owner confirms.
    mandate = {
        /** GET /v1/mandate/pending — changes that wait for the account owner (`{ data, next_cursor, has_more }`). */
        pending: async () => this.request({ method: 'GET', path: '/v1/mandate/pending', validate: (b) => isRecord(b) && Array.isArray(b.data) }),
        /** GET /v1/mandate/history — the last 30 versions, newest first. */
        history: async () => this.request({ method: 'GET', path: '/v1/mandate/history', validate: (b) => isRecord(b) && Array.isArray(b.data) }),
    };
    // Epic 128 P4: open buyer briefs a seller could fill (seller key).
    openBriefs = {
        /** GET /v1/seller/open-briefs — open briefs your inventory matches (`{ data, next_cursor, has_more }`; never the buyer's identity). */
        list: async () => this.request({ method: 'GET', path: '/v1/seller/open-briefs', validate: (b) => isRecord(b) && Array.isArray(b.data) }),
    };
    // Epic 128 P4: evals. Prove a buying agent behaves before it spends: run a scenario as sandbox trials and grade them.
    evals = {
        /** GET /v1/evals/scenarios — saved scenarios (`{ data, next_cursor, has_more }`). */
        scenarios: async () => this.request({ method: 'GET', path: '/v1/evals/scenarios', validate: (b) => isRecord(b) && Array.isArray(b.data) }),
        /** POST /v1/evals/scenarios — save a scenario (a brief and what should happen). */
        saveScenario: async (input) => this.request({ method: 'POST', path: '/v1/evals/scenarios', body: input, validate: (b) => isRecord(b) && typeof b.id === 'string' }),
        /** DELETE /v1/evals/scenarios/{scenario_id}. */
        removeScenario: async (scenarioId) => this.request({ method: 'DELETE', path: `/v1/evals/scenarios/${encodeURIComponent(scenarioId)}`, validate: (b) => isRecord(b) && b.ok === true }),
        /** POST /v1/evals/run — run a saved (`scenarioId`) or inline scenario `k` times in the sandbox and grade it. */
        run: async (input) => {
            const body = {};
            if (input.scenarioId)
                body.scenario_id = input.scenarioId;
            if (input.scenario)
                body.scenario = input.scenario;
            if (input.k !== undefined)
                body.k = input.k;
            return this.request({ method: 'POST', path: '/v1/evals/run', body, validate: (b) => isRecord(b) && Array.isArray(b.trials) });
        },
    };
    // Epic 128 P4: brand on your inventory (seller key, read only).
    brand = {
        /** GET /v1/seller/brand-report — what your brand rules held back and what sold (`days` 1 to 90). */
        report: async (opts = {}) => this.request({ method: 'GET', path: '/v1/seller/brand-report' + (opts.days ? '?days=' + encodeURIComponent(String(opts.days)) : ''), validate: isRecord }),
        /** GET /v1/seller/advertisers — advertisers on your inventory, each blocked, reviewed or new. */
        advertisers: async (opts = {}) => this.request({ method: 'GET', path: '/v1/seller/advertisers' + (opts.days ? '?days=' + encodeURIComponent(String(opts.days)) : ''), validate: (b) => isRecord(b) && Array.isArray(b.advertisers) }),
    };
    // Epic 128 P4: the agents you run elsewhere, and this agent's outreach tasks (read only).
    connections = {
        /** GET /v1/connections. */
        list: async () => this.request({ method: 'GET', path: '/v1/connections', validate: (b) => isRecord(b) && Array.isArray(b.data) }),
    };
    outreach = {
        /** GET /v1/outreach/tasks. */
        tasks: async () => this.request({ method: 'GET', path: '/v1/outreach/tasks', validate: (b) => isRecord(b) && Array.isArray(b.data) }),
    };
    // Epic 128 P4: what a buyer owes sellers outside Railu (read only; Railu never holds the money).
    obligations = {
        /** GET /v1/buyer/obligations. */
        list: async () => this.request({ method: 'GET', path: '/v1/buyer/obligations', validate: (b) => isRecord(b) && Array.isArray(b.data) }),
        /** GET /v1/buyer/obligations/invoices. */
        invoices: async () => this.request({ method: 'GET', path: '/v1/buyer/obligations/invoices', validate: (b) => isRecord(b) && Array.isArray(b.data) }),
        /** GET /v1/buyer/obligations/invoices/{invoice_id}. */
        invoice: async (invoiceId) => this.request({ method: 'GET', path: `/v1/buyer/obligations/invoices/${encodeURIComponent(invoiceId)}`, validate: isRecord }),
    };
    async request(opts) {
        const url = new URL(this.baseUrl + opts.path);
        if (opts.query) {
            for (const [k, v] of Object.entries(opts.query)) {
                if (v !== undefined)
                    url.searchParams.set(k, v);
            }
        }
        const headers = { accept: 'application/json' };
        // Auth is a header, never a query param — never in the URL.
        if (this.token)
            headers.authorization = `Bearer ${this.token}`;
        const init = { method: opts.method, headers };
        if (opts.rawBody !== undefined) {
            headers['content-type'] = opts.contentType || 'application/octet-stream';
            init.body = opts.rawBody;
        }
        else if (opts.body !== undefined) {
            headers['content-type'] = 'application/json';
            init.body = JSON.stringify(toSnakeKeys(opts.body));
        }
        // At most one retry; only GET+429 is retryable (see isRetryable).
        let lastError;
        for (let attempt = 0; attempt < 2; attempt++) {
            let res;
            try {
                res = await this.fetchWithTimeout(url, init);
            }
            catch (err) {
                // Network/timeout: never retried here (writes must surface; GETs also just
                // surface rather than risk masking a real outage under the money rule).
                lastError = err;
                throw err;
            }
            if (res.ok || (opts.okStatuses && opts.okStatuses.includes(res.status))) {
                const body = await this.parseJson(res);
                if (opts.validate && !opts.validate(body)) {
                    throw new RailuError(res.status, 'invalid_response', 'Server returned an unexpected response shape.');
                }
                return body;
            }
            if (isRetryable(opts.method, res.status) && attempt === 0) {
                await delay(RETRY_BACKOFF_MS);
                continue;
            }
            throw await this.toError(res);
        }
        // Unreachable in practice: the loop either returns or throws.
        throw lastError ?? new RailuError(0, 'error', 'request failed');
    }
    /** A GET whose body is text (CSV). Same auth and errors as request(); never retried. */
    async fetchRaw(path) {
        const headers = { accept: 'text/csv' };
        if (this.token)
            headers.authorization = `Bearer ${this.token}`;
        const res = await this.fetchWithTimeout(new URL(this.baseUrl + path), { method: 'GET', headers });
        if (!res.ok)
            throw await this.toError(res);
        return res.text();
    }
    async fetchWithTimeout(url, init) {
        const ctrl = new AbortController();
        const timer = setTimeout(() => ctrl.abort(), this.timeoutMs);
        try {
            return await this.fetchImpl(url.toString(), { ...init, signal: ctrl.signal });
        }
        finally {
            clearTimeout(timer);
        }
    }
    async parseJson(res) {
        const text = await res.text();
        if (!text)
            return undefined;
        try {
            return JSON.parse(text);
        }
        catch {
            throw new RailuError(res.status, 'invalid_json', 'Response was not valid JSON.');
        }
    }
    async toError(res) {
        let code = 'error';
        let message = `HTTP ${res.status}`;
        try {
            const body = (await res.json());
            if (body && typeof body.error === 'string') {
                code = body.error;
                message = `HTTP ${res.status}: ${body.error}` + (typeof body.hint === 'string' ? ` (${body.hint})` : '');
                const { error: _e, hint, reason, ...rest } = body; // eslint-disable-line @typescript-eslint/no-unused-vars
                return new RailuError(res.status, code, message, { hint: typeof hint === 'string' ? hint : undefined, reason: typeof reason === 'string' ? reason : undefined, details: Object.keys(rest).length ? rest : undefined });
            }
        }
        catch {
            // Non-JSON error body — keep the generic message. Never leak the token.
        }
        return new RailuError(res.status, code, message);
    }
}
function delay(ms) {
    return new Promise((resolve) => setTimeout(resolve, ms));
}
//# sourceMappingURL=client.js.map