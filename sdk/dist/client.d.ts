import type { components, operations } from './generated/schema.js';
import { type ReceiptVerification, type VerifyReceiptOptions } from './verify.js';
export type Product = components['schemas']['Product'];
export type MediaBuy = components['schemas']['MediaBuy'];
export type Delivery = components['schemas']['Delivery'];
export type Pacing = components['schemas']['Pacing'];
export type AgentView = components['schemas']['AgentView'];
export type Campaign = components['schemas']['Campaign'];
export type CampaignDelivery = components['schemas']['CampaignDelivery'];
export type CampaignPace = components['schemas']['CampaignPace'];
export type InventoryProduct = components['schemas']['InventoryProduct'];
export type Seller = components['schemas']['Seller'];
export type SellerSummary = components['schemas']['SellerSummary'];
export type Supply = components['schemas']['Supply'];
export type Offer = components['schemas']['Offer'];
export type HouseAd = components['schemas']['HouseAd'];
export type DealGroup = components['schemas']['DealGroup'];
export type AdSet = components['schemas']['AdSet'];
export type Ad = components['schemas']['Ad'];
export type Property = components['schemas']['Property'];
export type ImportResult = components['schemas']['ImportResult'];
export type Deal = components['schemas']['Deal'];
export type DealTerms = components['schemas']['DealTerms'];
export type Webhook = components['schemas']['Webhook'];
export type SettlementStatement = components['schemas']['SettlementStatement'];
export type Payout = components['schemas']['Payout'];
type HealthResponse = operations['getHealth']['responses'][200]['content']['application/json'];
type RegisterResponse = operations['connectRegister']['responses'][201]['content']['application/json'];
type CertifyResponse = operations['connectCertify']['responses'][200]['content']['application/json'];
type PromoteResponse = operations['connectPromote']['responses'][200]['content']['application/json'];
type CreateCampaignBody = operations['createCampaign']['requestBody']['content']['application/json'];
export interface ProofMeasure {
    iid: string;
    tags: Record<string, string>;
    price?: string;
}
export interface ProofStatus {
    iid: string;
    status: string;
    signal?: string | null;
    source_class?: string | null;
    confirmed_at?: number | null;
    events?: unknown[];
}
export interface ProofReport {
    measured: number;
    confirmed: number;
    confirm_rate: number;
    by_signal_class: Record<string, number>;
    price_per_1k_usd: number;
    spend_usd: number;
}
export interface TrustSignals {
    ua?: string;
    ip?: string;
    ifa?: string;
    devicetype?: number;
    format?: string;
    coppa?: number;
    datacenter?: boolean;
}
export interface TrustVerdict {
    ok: boolean;
    reason?: string;
}
export interface TrustReport {
    assessed: number;
    blocked: number;
    block_rate: number;
    price_per_1m_usd: number;
    spend_usd: number;
}
/** Options for constructing a {@link Railu} client. */
export interface RailuOptions {
    /** API origin. Defaults to `https://api.railu.ai`. */
    baseUrl?: string;
    /** Bearer token. Omit for anonymous public reads. */
    token?: string;
    /** `fetch` implementation. Defaults to the platform `globalThis.fetch`. */
    fetch?: typeof globalThis.fetch;
    /** Per-request timeout in ms (AbortController). Defaults to 10000. */
    timeoutMs?: number;
}
/** Ergonomic brief for {@link Railu.products}.list. */
export interface ProductBrief {
    formats?: string[];
    geo?: string[];
    minDuration?: number;
    maxDuration?: number;
}
type HttpMethod = 'GET' | 'POST' | 'PUT' | 'PATCH' | 'DELETE';
/** Epic 128 P3: an agent of the account, as an account key reads it. Money in integer micros. */
export interface AccountAgent {
    agent_id: string;
    name: string;
    display_name: string;
    role: 'buyer' | 'seller' | 'curator';
    mode: 'sandbox' | 'live';
    hosted: boolean;
    level: 'light' | 'pro' | 'ultra' | null;
    curates: string | null;
    paused: boolean;
    scopes_limited: string[] | null;
    caps: {
        daily_micros: number | null;
        monthly_micros: number | null;
    };
    key_last4: string | null;
    created_at: string | null;
}
/** Epic 128 P1: inputs may be camelCase or snake_case; the wire is snake_case. Top-level keys only (nested objects such
 * as `ext` or a targeting overlay are passed through as given). A key already in snake_case wins over its camel twin. */
export declare const toSnakeKeys: (body: unknown) => unknown;
/**
 * Retry policy, keyed on method, kept as an obviously-correct pure helper so the
 * money-safety rule is testable in isolation: retry ONLY idempotent GETs. A POST
 * (create/certify/promote/register) is NEVER retried — a 429/timeout on a write
 * must surface to the caller so the SDK can never double-spend.
 */
export declare function isRetryable(method: HttpMethod, status: number): boolean;
export declare class Railu {
    private readonly baseUrl;
    private readonly token?;
    private readonly fetchImpl;
    private readonly timeoutMs;
    constructor(opts?: RailuOptions);
    readonly products: {
        /** GET /v1/products — optionally mandate-scoped when a token is set. */
        list: (brief?: ProductBrief) => Promise<Product[]>;
    };
    readonly mediaBuys: {
        /**
         * POST /v1/media-buys — 201. NEVER auto-retried (money safety).
         * `flightStart`/`flightEnd`/`pacing` are optional; when omitted the wire body is
         * exactly `{product_ids, budget}` (the server applies its own defaults).
         */
        create: (input: {
            productIds?: string[];
            budget: number;
            flightStart?: string | number;
            flightEnd?: string | number;
            pacing?: "even" | "asap" | "front_loaded" | "back_loaded";
            /** AdCP targeting overlay — enforced per-impression, fail-closed. */
            targetingOverlay?: Record<string, unknown>;
            /** Inline creatives so the buy can direct-fill (https + allow-listed or hosting:"courier"). */
            creatives?: Array<Record<string, unknown>>;
            /** Reference approved library creatives by id instead of inlining them. */
            creativeAssignments?: Array<{
                creative_id: string;
            }>;
            /** Buy against an ACTIVE deal you are the buyer of — inventory + price come from the deal. */
            dealId?: string;
            /** One stable key per logical buy: a repeat with the same key returns the first buy instead of buying twice. */
            idempotencyKey?: string;
        }) => Promise<MediaBuy>;
        /** GET /v1/media-buys/{id}/delivery — owner-only. */
        delivery: (mediaBuyId: string) => Promise<Delivery>;
        /** GET /v1/media-buys/{id}/impressions — one page of the whole per-impression ledger (owner-only, no row cap). Pass `next_cursor` back as `cursor` until it is null. */
        impressions: (mediaBuyId: string, opts?: {
            cursor?: string;
            limit?: number;
            outcome?: "all" | "billed";
        }) => Promise<Record<string, unknown>>;
        /** GET /v1/media-buys/{id}/impressions.csv — the whole ledger as CSV text (every page). */
        impressionsCsv: (mediaBuyId: string, opts?: {
            outcome?: "all" | "billed";
        }) => Promise<string>;
        /** POST /v1/media-buys/{id}/outcomes/aggregate — a model, clean-room or lift-study result for the buy, its own column. */
        uploadAggregateOutcome: (mediaBuyId: string, input: {
            report_id: string;
            version?: number;
            source: "cleanroom" | "model" | "buyer" | "mmp";
            model?: "modelled" | "incremental";
            event?: string;
            conversions: number;
            value?: number;
            currency?: string;
            period: {
                start: string;
                end: string;
            };
            seller?: string;
            label?: string;
        }) => Promise<Record<string, unknown>>;
        /** PATCH /v1/media-buys/{id}/outcomes — the buy's attribution windows (click_days, view_days). */
        setOutcomesLookback: (mediaBuyId: string, input: {
            click_days?: number;
            view_days?: number;
        }) => Promise<Record<string, unknown>>;
        /** GET /v1/media-buys/{id}/outcomes — Prove: outcomes, one column per source and model, CPA and ROAS against signed spend. */
        outcomes: (mediaBuyId: string) => Promise<Record<string, unknown>>;
        /** GET /v1/media-buys/{id}/pacing — owner-only pacing state. */
        pacing: (mediaBuyId: string) => Promise<Pacing>;
        /** GET /v1/media-buys — your media buys. */
        list: () => Promise<Record<string, unknown>[]>;
        /** POST /v1/media-buys/batch — create several media buys in one call (never auto-retried). */
        batch: (input: Record<string, unknown>) => Promise<Record<string, unknown>>;
        /** POST /v1/media-buys/{id} — update a media buy (pause/resume/cancel, budget, pacing, flight). */
        update: (mediaBuyId: string, input: Record<string, unknown>) => Promise<MediaBuy>;
        /** POST /v1/performance-feedback — report how a media buy performed (performance_index; 1.0 = expected). */
        feedback: (input: Record<string, unknown>) => Promise<Record<string, unknown>>;
        /** POST /v1/media-buys/{id}/conversions — report your own first-party conversions for an incrementality holdout. A write; NOT auto-retried. */
        reportConversions: (mediaBuyId: string, input: Record<string, unknown>) => Promise<Record<string, unknown>>;
        /** GET /v1/media-buys/{id}/incrementality — test-vs-control CVR and lift readout (owner-only). */
        /** GET /v1/media-buys/{id}/intent — how delivery compares with the buy's brief (advisory). */
        intent: (mediaBuyId: string) => Promise<Record<string, unknown>>;
        /** PATCH /v1/media-buys/{id} — the same update as `update` (POST). */
        patch: (mediaBuyId: string, input: Record<string, unknown>) => Promise<MediaBuy>;
        incrementality: (mediaBuyId: string) => Promise<Record<string, unknown>>;
    };
    readonly tasks: {
        /** GET /v1/tasks/{context_id} — a task's state (e.g. input_required for over-mandate approvals). */
        get: (contextId: string) => Promise<Record<string, unknown>>;
        /** POST /v1/tasks/{context_id} — resolve a task (e.g. approve | reject). */
        resolve: (contextId: string, input: Record<string, unknown>) => Promise<Record<string, unknown>>;
    };
    readonly privacy: {
        /** POST /v1/privacy/request — submit a privacy / data-subject request. */
        request: (input: Record<string, unknown>) => Promise<Record<string, unknown>>;
    };
    readonly connect: {
        /** POST /v1/connect/register — mints a sandbox credential. */
        register: (input?: {
            name?: string;
            role?: "buyer" | "seller";
            advertiserDomains?: string[];
            /** Beta invite code (rl_inv_). Required when onboarding is invite-only. */
            inviteCode?: string;
            /** Your email — required when redeeming an email-bound invite (must match the invited address). */
            email?: string;
        }) => Promise<RegisterResponse>;
        /** GET /v1/connect/status — masked view of the calling credential. */
        status: () => Promise<AgentView>;
        /** POST /v1/connect/certify — certify from a real sandbox delivery. */
        certify: (input: {
            mediaBuyId: string;
        }) => Promise<CertifyResponse>;
        /** POST /v1/connect/promote — promote a certified sandbox credential to live. */
        promote: () => Promise<PromoteResponse>;
        /**
         * Convenience: register, then return a NEW Railu bound to the minted sandbox
         * token (same baseUrl/fetch/timeout). `const sandbox = await railu.connect.onboard()`
         * then `sandbox.mediaBuys.create(...)` just works.
         */
        onboard: (input?: {
            name?: string;
            role?: "buyer" | "seller";
            advertiserDomains?: string[];
            /** Beta invite code (rl_inv_): every key needs one during the beta. */
            inviteCode?: string;
            /** The address the invite was sent to. */
            email?: string;
        }) => Promise<Railu>;
    };
    readonly proof: {
        /** POST /v1/proof/measure — mint an iid + /track tags for delivery served anywhere. A write; NOT auto-retried. */
        measure: () => Promise<ProofMeasure>;
        /** GET /v1/proof/{iid} — redacted confirmation status (never buy/principal/creative/pricing). */
        get: (iid: string) => Promise<ProofStatus>;
        /** GET /v1/proof/report — owner-scoped Proof usage. */
        report: () => Promise<ProofReport>;
    };
    readonly trust: {
        /** POST /v1/trust/assess — allow/block verdict for a request from your own stack. A write; NOT auto-retried. */
        assess: (signals?: TrustSignals) => Promise<TrustVerdict>;
        /** GET /v1/trust/report — owner-scoped Trust usage. */
        report: () => Promise<TrustReport>;
    };
    readonly campaign: {
        /** POST /v1/campaigns — create a managed buying campaign (status "draft"). A write; NOT auto-retried. */
        create: (input: CreateCampaignBody) => Promise<Campaign>;
        /** GET /v1/campaigns — list the caller's campaigns. */
        list: () => Promise<Campaign[]>;
        /** GET /v1/campaigns/{id}. */
        get: (campaignId: string) => Promise<Campaign>;
        /** POST /v1/campaigns/{id}/run — status → running. */
        run: (campaignId: string) => Promise<Campaign>;
        /** GET /v1/campaigns/{id}/quality — how the impressions you paid for were confirmed, and whether every buy reconciles. */
        quality: (campaignId: string) => Promise<Record<string, unknown>>;
        /** GET /v1/campaigns/{id}/intent — delivery against the brief (advisory). */
        intent: (campaignId: string) => Promise<Record<string, unknown>>;
        /** GET /v1/campaigns/{id}/outcomes — the buys' outcome reports, column by column. */
        outcomes: (campaignId: string) => Promise<Record<string, unknown>>;
        /** POST /v1/campaigns/{id}/pause — status → paused. */
        pause: (campaignId: string) => Promise<Campaign>;
        /** GET /v1/campaigns/{id}/pace — is it on pace? Campaign and ad set pace (money in integer micros). */
        pace: (campaignId: string) => Promise<CampaignPace>;
        /** GET /v1/campaigns/{id}/delivery — aggregate delivery. */
        delivery: (campaignId: string) => Promise<CampaignDelivery>;
        /** PATCH /v1/campaigns/{id} — name, objective, budget_total, flight dates. */
        update: (campaignId: string, input: Record<string, unknown>) => Promise<Campaign>;
        /** POST /v1/campaigns/{id}/ad-sets. */
        addAdSet: (campaignId: string, input: Partial<AdSet>) => Promise<Campaign>;
        /** PATCH /v1/campaigns/{id}/ad-sets/{ad_set_id}. */
        updateAdSet: (campaignId: string, adSetId: string, input: Partial<AdSet>) => Promise<Campaign>;
        /** DELETE /v1/campaigns/{id}/ad-sets/{ad_set_id} — an ad set that never spent. */
        removeAdSet: (campaignId: string, adSetId: string) => Promise<Campaign>;
        /** POST /v1/campaigns/{id}/ads. */
        addAd: (campaignId: string, input: Partial<Ad> & {
            creative: string;
        }) => Promise<Campaign>;
        /** PATCH /v1/campaigns/{id}/ads/{ad_id}. */
        updateAd: (campaignId: string, adId: string, input: Partial<Ad>) => Promise<Campaign>;
        /** DELETE /v1/campaigns/{id}/ads/{ad_id}. */
        removeAd: (campaignId: string, adId: string) => Promise<Campaign>;
        /** POST /v1/campaigns/{id}/agent — ask to move the campaign to another of the owner's buying agents (202: waits for the owner). */
        changeAgent: (campaignId: string, principal: string) => Promise<Record<string, unknown>>;
        /** POST /v1/campaigns/from-plan-line — a draft campaign from a plan line's live mandate. */
        fromPlanLine: (input: Record<string, unknown>) => Promise<Campaign>;
    };
    readonly model: {
        /** GET /v1/model — every field of the model: type, default, who sets it, what the simple view asks. */
        get: () => Promise<Record<string, unknown>>;
    };
    readonly supply: {
        /** GET /v1/supply — the places you sell, with formats, Serve tag and whether the domain is proved. */
        list: () => Promise<Supply[]>;
        /** POST /v1/supply — add a place; with `floor`, one offer per format at your lowest CPM. */
        create: (input: {
            kind: string;
            name: string;
            domain: string;
            formats?: string[];
            floor?: number;
        }) => Promise<{
            supply: Supply;
            offers: Offer[];
            next?: string;
        }>;
        /** PATCH /v1/supply/{id} — name, kind, domain (a new domain is unproved again). */
        update: (supplyId: string, input: {
            name?: string;
            kind?: string;
            domain?: string;
        }) => Promise<{
            supply: Supply;
            note?: string;
        }>;
        /** DELETE /v1/supply/{id} — the place and its offers. */
        remove: (supplyId: string) => Promise<{
            ok: boolean;
            deleted: string;
            offers_removed: number;
        }>;
        /** GET /v1/supply/fill — why your deals and lines did not fill (no buyer bid, buyer side, below floor, another line); aggregate only. */
        fill: (opts?: {
            range?: "1h" | "today" | "7d";
            dealId?: string;
        }) => Promise<Record<string, unknown>>;
        /** GET /v1/supply/live — exact counts for the last hour and day, alerts, and 7 days per site and format (`history: false` skips the 7 days). */
        live: (opts?: {
            history?: boolean;
        }) => Promise<Record<string, unknown>>;
        /** GET /v1/supply/report — what sold and at what price, price suggestions, packages and seasons (`days` 7 to 90). */
        report: (opts?: {
            days?: number;
        }) => Promise<Record<string, unknown>>;
        /** GET /v1/supply/observed — what the Railu analytics adapter saw, by site and format, and the bidders that win. */
        observed: (opts?: {
            days?: number;
        }) => Promise<Record<string, unknown>>;
        /** GET /v1/supply/attention — time in view per placement, last 7 days. */
        attention: () => Promise<Record<string, unknown>>;
        /** GET /v1/supply/demand — what buyers want, per format and country, in bands. */
        demand: () => Promise<Record<string, unknown>>;
        /** GET /v1/supply/history — the summary of the sales reports you imported (declared figures). */
        history: () => Promise<Record<string, unknown>>;
        /** POST /v1/supply/history/preview — read a sales report (CSV) without importing it. */
        previewHistory: (input: {
            csv: string;
            source?: string;
            mapping?: Record<string, unknown>;
        }) => Promise<Record<string, unknown>>;
        /** POST /v1/supply/history — import a sales report (CSV, up to 20 MB). A write; NOT auto-retried. */
        importHistory: (input: {
            csv: string;
            source?: string;
            mapping?: Record<string, unknown>;
        }) => Promise<Record<string, unknown>>;
        /** DELETE /v1/supply/history?source= — remove one source's imported rows. */
        removeHistory: (source: string) => Promise<Record<string, unknown>>;
        /** POST /v1/supply/events — add or remove your own events; switch the earnings-season preset. */
        events: (input: {
            add?: {
                name: string;
                from: string;
                to?: string;
                yearly?: boolean;
            };
            remove?: string;
            earnings?: boolean;
        }) => Promise<Record<string, unknown>>;
    };
    readonly offers: {
        /** GET /v1/offers — your offers on the model. */
        list: () => Promise<Offer[]>;
        /** POST /v1/offers — add an offer to one of your places (supply, format, floor and the rest). */
        create: (input: Partial<Offer> & {
            supply: string;
            floor: number;
        }) => Promise<Offer>;
        /** PATCH /v1/offers/{id}. */
        update: (offerId: string, input: Partial<Offer>) => Promise<Offer>;
        /** DELETE /v1/offers/{id}. */
        remove: (offerId: string) => Promise<{
            ok: boolean;
            deleted: string;
        }>;
    };
    readonly houseAds: {
        /** GET /v1/house-ads — with what each did in the last 30 days. */
        list: () => Promise<HouseAd[]>;
        /** POST /v1/house-ads — a house ad from a creative in your library. */
        create: (input: Partial<HouseAd> & {
            creative: string;
        }) => Promise<{
            house_ads: HouseAd[];
            house_ad: HouseAd;
        }>;
        /** PATCH /v1/house-ads/{id}. */
        update: (houseAdId: string, input: Partial<HouseAd>) => Promise<{
            house_ads: HouseAd[];
            house_ad: HouseAd;
        }>;
        /** DELETE /v1/house-ads/{id}. */
        remove: (houseAdId: string) => Promise<{
            house_ads: HouseAd[];
        }>;
    };
    readonly dealGroups: {
        /** GET /v1/deal-groups — each with its counterparties' deals and statuses. */
        list: () => Promise<DealGroup[]>;
        /** GET /v1/deal-groups/{id}. */
        get: (dealGroupId: string) => Promise<DealGroup>;
        /** POST /v1/deal-groups — one set of terms to several counterparties, each its own deal. */
        create: (input: {
            name?: string;
            counterparties: string[];
            offers: string[];
            cpm: number;
            price_model?: string;
            flight_start?: string;
            flight_end?: string;
        }) => Promise<DealGroup>;
        /** POST /v1/deal-groups/{id}/close — withdraws every proposal still open; accepted deals run on. */
        close: (dealGroupId: string) => Promise<DealGroup & {
            withdrawn: number;
        }>;
    };
    readonly inventory: {
        /** GET /v1/inventory — your own products. */
        list: () => Promise<InventoryProduct[]>;
        /** POST /v1/inventory — add or replace a product. */
        create: (input: InventoryProduct) => Promise<InventoryProduct>;
        /** GET /v1/inventory/{product_id} — one of your own products. */
        get: (productId: string) => Promise<InventoryProduct>;
        /** DELETE /v1/inventory/{product_id}. */
        delete: (productId: string) => Promise<{
            ok: boolean;
            deleted: string;
        }>;
        /** POST /v1/inventory/import — bulk-import a product feed (partial success; bad rows in errors[]). */
        import: (products: InventoryProduct[]) => Promise<ImportResult>;
        /** GET /v1/inventory/schema — the fields a product can carry, with their allowed values. */
        schema: () => Promise<Record<string, unknown>>;
        /** POST /v1/inventory/bulk-floor — raise (`pct` 10) or lower (`pct` -5) every product floor, optionally one `format`. */
        bulkFloor: (input: {
            pct: number;
            format?: string;
        }) => Promise<{
            ok: boolean;
            changed: number;
            total: number;
        }>;
    };
    readonly seller: {
        /** GET /v1/seller/sessions — gross, fee and net per session. */
        sessions: () => Promise<Record<string, unknown>>;
        /** GET /v1/seller — your seller profile. */
        get: () => Promise<Seller>;
        /** PUT /v1/seller — set your profile (handle + publisher domain). */
        set: (input: Seller) => Promise<Seller>;
        /** GET /v1/sellers — the public seller directory. */
        directory: () => Promise<SellerSummary[]>;
        /** GET /v1/seller/mandate — the seller agent's mandate (outer limits) + presets. */
        mandate: () => Promise<Record<string, unknown>>;
        /** PUT /v1/seller/mandate — update the mandate (upsert; normalized/clamped server-side). */
        setMandate: (mandate: Record<string, unknown>) => Promise<Record<string, unknown>>;
        /** DELETE /v1/seller/mandate/pending (Epic 132) — cancel the looser mandate change waiting its cool-off; the mandate in force is untouched. 404 no_pending_change when nothing waits. */
        cancelPendingMandate: () => Promise<Record<string, unknown>>;
        /** GET /v1/seller/log — the glass-box action log (optional section/actor/since filters). */
        log: (filters?: {
            section?: string;
            actor?: string;
            since?: number;
        }) => Promise<Record<string, unknown>>;
        /** POST /v1/seller/deals/respond — run the deals auto-respond engine now over open proposals. */
        dealsRespond: () => Promise<Record<string, unknown>>;
    };
    readonly buyer: {
        /** GET /v1/buyer/quality — your quality floor and how much supply meets it. */
        quality: () => Promise<Record<string, unknown>>;
        /** GET /v1/buyer/verify-domain — the domain you proved, and how to prove one. */
        verifiedDomain: () => Promise<Record<string, unknown>>;
        /** POST /v1/buyer/verify-domain — prove a domain. Not found yet answers `{ verified: false, how, hint }`. */
        verifyDomain: (domain: string) => Promise<Record<string, unknown>>;
        /** GET /v1/buyer/mandate — the buyer agent's mandate (outer limits) + presets. */
        mandate: () => Promise<Record<string, unknown>>;
        /** PUT /v1/buyer/mandate — update the mandate (upsert). Budget fields engage enforced spend caps. */
        setMandate: (mandate: Record<string, unknown>) => Promise<Record<string, unknown>>;
        /** DELETE /v1/buyer/mandate/pending (Epic 132) — cancel the looser mandate change waiting its cool-off; the mandate in force is untouched. 404 no_pending_change when nothing waits. */
        cancelPendingMandate: () => Promise<Record<string, unknown>>;
        /** GET /v1/buyer/log — the glass-box action log (optional section/actor/since filters). */
        log: (filters?: {
            section?: string;
            actor?: string;
            since?: number;
        }) => Promise<Record<string, unknown>>;
        /** GET /v1/buyer/briefs — this agent's briefs, open and closed (`{ data, next_cursor, has_more }`). */
        briefs: () => Promise<Record<string, unknown> & {
            data: Array<Record<string, unknown>>;
        }>;
        /** POST /v1/buyer/briefs — publish a brief (budget and price go out in bands unless `publishExact`). A write; NOT auto-retried. */
        createBrief: (input: {
            name: string;
            formats?: string[];
            geo?: string[];
            devices?: string[];
            languages?: string[];
            budgetUsd?: number;
            maxCpm?: number;
            publishExact?: boolean;
            briefId?: string;
        }) => Promise<Record<string, unknown>>;
        /** POST /v1/buyer/briefs/{brief_id}/close — close one of your briefs. */
        closeBrief: (briefId: string) => Promise<Record<string, unknown>>;
    };
    readonly property: {
        /** GET /v1/properties — your effective properties (real, or a synthesized default from your domain). */
        list: () => Promise<Property[]>;
        /** POST /v1/properties — add or replace a property. */
        create: (input: Property) => Promise<Property>;
        /** DELETE /v1/properties/{property_id}. */
        delete: (propertyId: string) => Promise<{
            ok: boolean;
            deleted: string;
        }>;
        /** POST /v1/properties/verify — prove a property (your first one when no id): `method` is adagents.json, ads.txt,
         * app-ads.txt or auto. Not verified is an answer, not an error: `{ verified: false, reason, hint, tried }`. */
        verify: (propertyId?: string, method?: "adagents.json" | "ads.txt" | "app-ads.txt" | "auto") => Promise<{
            property_id: string;
            domain: string;
            verified: boolean;
            verified_via?: string;
            relationship?: string | null;
            reason?: string;
            hint?: string;
            tried?: unknown;
        }>;
    };
    /** The Negotiator on your deals (sellers and buyers): its suggested answer, and whether an answer stays inside your mandate. */
    /** GET /v1/activity — what your agent lost, held back or skipped, and why, per minute (the last hour), and its own moves (the last 24 hours). */
    activity: (opts?: {
        since?: string | number;
        kind?: Array<"lost" | "throttle" | "skip" | "shift" | "bid" | "curate">;
    }) => Promise<{
        data: Array<Record<string, unknown>>;
        next_cursor: string | null;
        has_more: boolean;
    }>;
    /** GET /v1/monitoring — history for any range (delivery, spend, pace and decisions per period). `format: 'csv'` returns the CSV text. */
    monitoring: (opts: {
        scope: "campaign" | "ad_set" | "deal" | "agent";
        id?: string;
        from?: string | number;
        to?: string | number;
        granularity?: "minute" | "hour" | "day";
        format?: "json" | "csv";
    }) => Promise<Record<string, unknown> & {
        data?: Array<Record<string, unknown>>;
        csv?: string;
    }>;
    readonly negotiator: {
        /** POST /v1/negotiator/suggest — the Negotiator's suggested answer on one of your deals. */
        suggest: (dealId: string) => Promise<Record<string, unknown>>;
        /** POST /v1/negotiator/check — does an answer you mean to send stay inside your mandate? */
        check: (input: {
            dealId: string;
            decision: "accept" | "counter" | "decline" | "hold";
            terms?: Record<string, unknown>;
        }) => Promise<Record<string, unknown>>;
        /** GET /v1/negotiator (account key): an agent's Negotiator: settings, level, drafts waiting. */
        get: (agentId: string) => Promise<Record<string, unknown>>;
        /** PUT /v1/negotiator (account key): change its settings. Sandbox agents only. */
        set: (agentId: string, settings: {
            firmness?: string;
            mode?: "simple" | "detailed";
            detailed?: Record<string, unknown>;
            drafting?: string;
        }) => Promise<Record<string, unknown>>;
        /** GET /v1/negotiator/playbooks (account key): how it treats each buyer, versions and suggestions. */
        playbooks: (agentId: string) => Promise<Record<string, unknown>>;
        /** POST /v1/negotiator/playbooks (account key): set, remove, revert or auto_apply_firm. Sandbox agents only. */
        changePlaybooks: (agentId: string, change: {
            action: "set" | "remove" | "revert" | "auto_apply_firm";
            counterparty?: string;
            firmness?: string | null;
            acceptFromCpm?: number | null;
            v?: number;
            on?: boolean;
        }) => Promise<Record<string, unknown>>;
        /** POST /v1/negotiator/drafts (account key): send or discard a draft waiting for you. Sandbox agents only. */
        answerDraft: (agentId: string, input: {
            dealId: string;
            action: "send" | "discard";
            draftId?: string;
        }) => Promise<Record<string, unknown>>;
    };
    readonly deals: {
        /** GET /v1/proposals — your deals as AdCP 3.3 proposals (list_proposals). */
        proposals: () => Promise<Record<string, unknown>>;
        /** GET /v1/deals/{id}/pace — is the deal on pace? (either party; money in integer micros; the seller also gets `fill` and `seller_reason`) */
        pace: (dealId: string) => Promise<Record<string, unknown>>;
        /** POST /v1/deals/pitch — preview a second-price clear among the buyers you invited (stateless, nothing stored). */
        pitch: (input: {
            floorCpm?: number;
            bids: Array<{
                seat?: string;
                cpm: number;
            }>;
        }) => Promise<Record<string, unknown>>;
        /** POST /v1/deals/invite-external — propose a deal to an agent outside Railu and send it a signed offer. A write; NOT auto-retried. */
        inviteExternal: (input: {
            endpoint: string;
            productIds: string[];
            cpm: number;
            model?: "fixed_cpm" | "floor";
            name?: string;
            targetingOverlay?: Record<string, unknown>;
            flightStartMs?: number;
            flightEndMs?: number;
        }) => Promise<Record<string, unknown>>;
        /** POST /v1/deals — propose a deal to a counterparty (they must accept). */
        create: (input: {
            proposerRole: "seller" | "buyer";
            counterparty: string;
            productIds: string[];
            pricing: {
                model: "fixed_cpm" | "floor";
                cpm: number;
            };
            name?: string;
            targetingOverlay?: Record<string, unknown>;
            flightStartMs?: number;
            flightEndMs?: number;
            /** Optional terms beyond the price (contract 1.6.0): impressions a day or in all, exclusivity, format, guarantee, or the flight as start_in_days + flight_days. */
            terms?: DealTerms;
        }) => Promise<Deal>;
        /** GET /v1/deals — deals you are a party to. */
        list: () => Promise<Deal[]>;
        /** GET /v1/deals/{id}. */
        get: (dealId: string) => Promise<Deal>;
        /** POST /v1/deals/{id}/{accept|pause|resume|complete|decline} — advance the lifecycle. */
        lifecycle: (dealId: string, action: "accept" | "pause" | "resume" | "complete" | "decline") => Promise<Deal>;
        /** POST /v1/deals/{id}/counter — counter a proposed deal (flips the proposer to you). Pass a CPM, or any terms:
         * `{ cpm?, flight?: { start?, end? }, targetingOverlay?, reason?, terms? }` (at least one). `terms` moves the volume,
         * exclusivity, format or guarantee (contract 1.6.0): a counter may offer a smaller volume at the same price. */
        counter: (dealId: string, terms: number | {
            cpm?: number;
            flight?: {
                start?: string;
                end?: string;
            };
            targetingOverlay?: Record<string, unknown>;
            targeting_overlay?: Record<string, unknown>;
            reason?: string;
            reason_code?: string;
            terms?: DealTerms;
        }) => Promise<Deal>;
        /** POST /v1/deals/{id}/pause. */
        pause: (dealId: string) => Promise<Deal>;
        /** POST /v1/deals/{id}/resume. */
        resume: (dealId: string) => Promise<Deal>;
        /** POST /v1/deals/{id}/complete. */
        complete: (dealId: string) => Promise<Deal>;
        /** POST /v1/deals/{id}/decline — decline a proposed deal (terminal). */
        decline: (dealId: string) => Promise<Deal>;
        /** GET /v1/deals/{id}/delivery — aggregated delivery for the deal (both parties). */
        delivery: (dealId: string) => Promise<Record<string, unknown>>;
    };
    readonly settlements: {
        /** GET /v1/settlements — the settlement statement for a period: totals + per-buy lines + a `payable` breakdown by counterparty. */
        list: (input?: {
            start?: string | number;
            end?: string | number;
        }) => Promise<SettlementStatement>;
        /** GET /v1/settlements/{id} — a single Hosted Clearing settlement record. */
        get: (settlementId: string) => Promise<Record<string, unknown>>;
    };
    readonly payouts: {
        /** POST /v1/payouts — cut a signed instruction of what's owed. Optional `counterparty` (a seller principal, or "exchange") scopes it to one remit destination. */
        create: (input?: {
            start?: string | number;
            end?: string | number;
            counterparty?: string;
            reference?: string;
            idempotencyKey?: string;
        }) => Promise<Payout>;
        /** GET /v1/payouts — your payouts/invoices. */
        list: () => Promise<Payout[]>;
        /** GET /v1/payouts/{id} — the full signed payout instruction. */
        get: (payoutId: string) => Promise<Payout>;
        /** POST /v1/payouts/{id}/mark-paid — record that you paid the counterparty directly (idempotent). */
        markPaid: (payoutId: string, input?: {
            reference?: string;
        }) => Promise<Payout>;
    };
    readonly webhooks: {
        /** POST /v1/webhooks — subscribe a URL. The signing `secret` is returned ONCE. */
        create: (input: {
            url: string;
            events?: string[];
            secret?: string;
        }) => Promise<Webhook>;
        /** GET /v1/webhooks — your subscriptions (secrets masked) + the available_events catalog. */
        list: () => Promise<Webhook[]>;
        /** DELETE /v1/webhooks/{id}. */
        delete: (id: string) => Promise<{
            ok: boolean;
            deleted: string;
        }>;
        /** GET /v1/webhooks/{id}/deliveries — recent delivery attempts (the glass box). */
        deliveries: (id: string) => Promise<Record<string, unknown>>;
    };
    readonly radar: {
        /** GET /v1/radar — your current level (+ optional ?domain= for the per-source glass box). */
        get: (domain?: string) => Promise<Record<string, unknown>>;
        /** POST /v1/radar — set the dial: auto | relaxed | balanced | aggressive, or a number 0..1. */
        set: (level: "auto" | "relaxed" | "balanced" | "aggressive" | number) => Promise<Record<string, unknown>>;
    };
    readonly creatives: {
        /** POST /v1/creatives — bulk upsert (sync_creatives). Each item needs a stable creative_id. A write; NOT auto-retried. */
        sync: (creatives: Array<Record<string, unknown>>, opts?: {
            idempotencyKey?: string;
            dryRun?: boolean;
            validationMode?: "strict" | "lenient";
            deleteMissing?: boolean;
        }) => Promise<Record<string, unknown>>;
        /** GET /v1/creatives — your creative library. */
        list: () => Promise<Record<string, unknown>>;
        /** GET /v1/creative-formats — the creative formats (and requirements) this agent accepts. */
        formats: () => Promise<Record<string, unknown>>;
        /** DELETE /v1/creatives/{creative_id}. */
        delete: (creativeId: string) => Promise<{
            ok: boolean;
            deleted: string;
        }>;
    };
    readonly diagnostics: {
        /** GET /v1/diagnostics — plain-English checks + fixes (optional domain/format/mediaBuyId). */
        get: (opts?: {
            domain?: string;
            format?: string;
            mediaBuyId?: string;
        }) => Promise<Record<string, unknown>>;
    };
    readonly curator: {
        /** GET /v1/curator/cube — the Curator's price model of your supply, with a floor preview for one brief. */
        cube: (brief?: {
            country?: string;
            device?: string;
            format?: string;
            audience?: string;
            placement?: string;
        }) => Promise<Record<string, unknown>>;
        /** POST /v1/curator/package — preview the package your selling agent would offer for a brief. */
        package: (brief: {
            country?: string;
            device?: string;
            format?: string;
            audience?: string[];
        }) => Promise<Record<string, unknown>>;
        /** GET /v1/curator/candidates — demand-shaped candidate products from your observed supply (read-only). */
        candidates: () => Promise<Record<string, unknown>>;
        /** POST /v1/curator/publish — publish approved candidates (tagged auto). A write; NOT auto-retried. */
        publish: (sel?: {
            all?: boolean;
            candidateIds?: string[];
        }) => Promise<Record<string, unknown>>;
        /** GET /v1/curator/auto — is full-auto curation on? */
        getAuto: () => Promise<{
            auto: boolean;
        }>;
        /** POST /v1/curator/auto — turn full-auto curation on/off. */
        setAuto: (enabled: boolean) => Promise<{
            ok: boolean;
            auto: boolean;
        }>;
        /** GET /v1/curator/report — Curator usage + metering (curated impressions sold, spend). */
        report: () => Promise<Record<string, unknown>>;
        /** GET /v1/curator/pending (account key): price and product changes waiting, per Offer agent. */
        pending: (agentId?: string) => Promise<Record<string, unknown>>;
        /** POST /v1/curator/apply (account key): apply a Floor price, a Curator package, or undo one. Sandbox agents only. */
        apply: (agentId: string, change: {
            action: "floor" | "package" | "restore";
            format?: string;
            country?: string;
            placement?: string;
            floorCpm?: number;
            products?: unknown[];
        }) => Promise<Record<string, unknown>>;
        /** POST /v1/curator/keep (account key): hold a price so the Floor leaves it (unkeep: let it change it again). */
        keep: (agentId: string, input: {
            key: string;
            price?: number;
            unkeep?: boolean;
        }) => Promise<Record<string, unknown>>;
    };
    readonly account: {
        /** GET /v1/account: the account, this key, its scopes and the rules it works under. */
        get: () => Promise<Record<string, unknown>>;
    };
    readonly agents: {
        /** GET /v1/agents: every agent in the account. */
        list: () => Promise<AccountAgent[]>;
        /** GET /v1/agents/{agent_id}. */
        get: (agentId: string) => Promise<AccountAgent>;
        /** POST /v1/agents: a new sandbox agent; its sandbox key comes back once. Not retried. */
        create: (input?: {
            name?: string;
            role?: "buyer" | "seller" | "curator";
            curates?: string;
            hosted?: boolean;
            starter?: boolean;
        }) => Promise<Record<string, unknown>>;
        /** PATCH /v1/agents/{agent_id}: rename (console name and/or the name counterparties see). */
        rename: (agentId: string, input: {
            name?: string;
            displayName?: string;
        }) => Promise<Record<string, unknown>>;
        /** DELETE /v1/agents/{agent_id}: revoke a sandbox agent. */
        revoke: (agentId: string) => Promise<Record<string, unknown>>;
        /** POST /v1/agents/{agent_id}/rotate: a new sandbox key, shown once. */
        rotate: (agentId: string, input?: {
            graceSeconds?: number;
        }) => Promise<Record<string, unknown>>;
        /** PUT /v1/agents/{agent_id}/level: light (the included Test level), pro or ultra. Sandbox agents only. */
        setLevel: (agentId: string, level: "light" | "pro" | "ultra") => Promise<Record<string, unknown>>;
        /** PUT /v1/agents/{agent_id}/scopes: narrow the agent key's tools (never widen). */
        setScopes: (agentId: string, scopesLimited: string[]) => Promise<Record<string, unknown>>;
        /** PUT /v1/agents/{agent_id}/caps: lower spend caps, in integer micros (1 USD = 1,000,000). Raising answers 403. */
        setCaps: (agentId: string, caps: {
            dailyMicros?: number;
            monthlyMicros?: number;
        }) => Promise<Record<string, unknown>>;
        /** POST /v1/agents/{agent_id}/pause: works on any agent. */
        pause: (agentId: string) => Promise<Record<string, unknown>>;
        /** POST /v1/agents/{agent_id}/resume: sandbox agents only. */
        resume: (agentId: string) => Promise<Record<string, unknown>>;
    };
    readonly statements: {
        /** GET /v1/statements/{month}: an Offer agent's statement (YYYY-MM). Scope billing. */
        get: (month: string, opts?: {
            agentId?: string;
        }) => Promise<Record<string, unknown>>;
    };
    readonly invoices: {
        /** GET /v1/invoices: the account's invoices. Scope billing. */
        list: () => Promise<Record<string, unknown>[]>;
    };
    readonly usage: {
        /** GET /v1/usage: this month's usage for the account and each agent. */
        get: (opts?: {
            mode?: "sandbox";
        }) => Promise<Record<string, unknown>>;
    };
    readonly domains: {
        /** GET /v1/domains: connected domains and their DNS records. */
        list: () => Promise<Record<string, unknown>>;
        /** POST /v1/domains: connect a domain, or verify:true to check its record now. */
        connect: (host: string, opts?: {
            verify?: boolean;
        }) => Promise<Record<string, unknown>>;
        /** DELETE /v1/domains/{host}. */
        disconnect: (host: string) => Promise<Record<string, unknown>>;
    };
    readonly tags: {
        /** GET /v1/tags: an Offer agent's serve tags. */
        list: (agentId: string) => Promise<Record<string, unknown>>;
        /** POST /v1/tags: add a serve tag. */
        create: (agentId: string, tag?: Record<string, unknown>) => Promise<Record<string, unknown>>;
        /** PUT /v1/tags/{tag_id}. */
        update: (agentId: string, tagId: string, tag?: Record<string, unknown>) => Promise<Record<string, unknown>>;
        /** DELETE /v1/tags/{tag_id}. */
        remove: (agentId: string, tagId: string) => Promise<Record<string, unknown>>;
    };
    readonly buckets: {
        /** GET /v1/buckets: your creative buckets. */
        list: () => Promise<Record<string, unknown>[]>;
        /** POST /v1/buckets: a new, empty bucket. */
        create: (input?: {
            name?: string;
        }) => Promise<Record<string, unknown>>;
        /** GET /v1/buckets/{bucket_id}/creatives. */
        creatives: (bucketId: string) => Promise<Record<string, unknown>>;
        /** POST /v1/buckets/{bucket_id}/creatives: add a creative by URL. */
        link: (bucketId: string, creative: Record<string, unknown>) => Promise<Record<string, unknown>>;
        /** POST /v1/buckets/{bucket_id}/upload: upload a file (image, video, audio; 100 MB at most). Not retried. */
        upload: (bucketId: string, file: Blob | ArrayBuffer | Uint8Array, opts: {
            contentType: string;
            filename?: string;
            name?: string;
            format?: string;
            width?: number;
            height?: number;
            duration?: number;
            clickUrl?: string;
        }) => Promise<Record<string, unknown>>;
    };
    readonly floor: {
        /** GET /v1/floor: an Offer agent's Floor and its autopilot. */
        get: (agentId: string) => Promise<Record<string, unknown>>;
        /** PUT /v1/floor: autopilot off works on any agent; on (sandbox only) needs confirm: "I understand". */
        set: (agentId: string, input: {
            autopilot: boolean;
            confirm?: string;
        }) => Promise<Record<string, unknown>>;
        /** GET /v1/floor/log: what the Floor did. */
        log: (agentId: string) => Promise<Record<string, unknown>>;
    };
    readonly events: {
        /** GET /v1/events — confirmed-impression feed. `since` (ms/iso), `buys` (comma ids), `cursor` for pagination. */
        list: (opts?: {
            since?: string | number;
            buys?: string;
            cursor?: string;
        }) => Promise<Record<string, unknown>>;
    };
    readonly reports: {
        /** GET /v1/reports — supply reporting. `start`/`end` (ms/iso), `dims` (comma-separated dimensions). */
        get: (opts?: {
            start?: string | number;
            end?: string | number;
            dims?: string;
        }) => Promise<Record<string, unknown>>;
    };
    readonly clears: {
        /** GET /v1/clears/{execution_id} — the shared notarized clear record for an execution. Read by its parties (your key), or with a pass a party granted. */
        get: (executionId: string) => Promise<Record<string, unknown>>;
        /** POST /v1/execute/verify — verify a Hosted Clearing receipt against the published Ed25519 key. Public. */
        /** POST /v1/execute/reconcile — re-create a missing clear record from its signed receipt (a party only). */
        reconcile: (receipt: Record<string, unknown>) => Promise<Record<string, unknown>>;
        verify: (receipt: Record<string, unknown>) => Promise<Record<string, unknown>>;
    };
    readonly integrations: {
        /** GET /v1/integrations — the public directory of measurement/verification vendors. */
        list: () => Promise<Record<string, unknown>>;
        /** POST /v1/integrations/connect — connect a vendor to your account (optionally scoped to one buy). A write; NOT auto-retried. */
        /** POST /v1/integrations/request — ask for a planned integration. */
        request: (integrationId: string, note?: string) => Promise<Record<string, unknown>>;
        connect: (input: Record<string, unknown>) => Promise<Record<string, unknown>>;
        /** DELETE /v1/integrations/connect?integration_id=… — disconnect a vendor from your account. */
        disconnect: (integrationId: string) => Promise<Record<string, unknown>>;
        /** POST /track/measured/{integration_id} — a vendor posts its OWN co-signal payload; the adapter normalizes it. */
        measured: (integrationId: string, payload: unknown, opts?: {
            for?: string;
            ts?: string | number;
            sig?: string;
        }) => Promise<unknown>;
    };
    /** GET /v1/neutrality — the exchange neutrality disclosure. Public. */
    neutrality(): Promise<Record<string, unknown>>;
    /** GET /v1/adcp/capabilities — AdCP get_adcp_capabilities: the releases, protocols and lifecycle tools this agent serves. Public. */
    adcpCapabilities(): Promise<Record<string, unknown>>;
    /** GET /v1/speed — our own time on live (or sandbox) traffic: rolling 24-hour p50/p95/p99 per kind, the bar, the last 5-minute window. Public. */
    speed(mode?: 'live' | 'sandbox'): Promise<Record<string, unknown>>;
    /** GET /v1/health. */
    health(): Promise<HealthResponse>;
    /** GET /v1/openapi.json — the raw contract. */
    openapi(): Promise<unknown>;
    /** GET /v1/openapi-core.json — the calls an agent needs first (about 110 KB), cut from the full contract. */
    openapiCore(): Promise<unknown>;
    /**
     * Verify a receipt OFFLINE against this client's exchange: the JWKS comes from this client's `baseUrl` with its
     * `fetch` (so a staging client checks staging receipts). Pass `{ jwks }` to skip the network entirely.
     */
    verifyReceipt(receipt: unknown, opts?: VerifyReceiptOptions): Promise<ReceiptVerification>;
    /** POST /v1/execute — Hosted Clearing: run a whole deal in one call (Trust → clear → Proof → Settlement), returns a signed receipt. Pro only. */
    execute(input: {
        deal: Record<string, unknown>;
        bids?: unknown[];
        impression?: Record<string, unknown>;
        idempotencyKey?: string;
    }): Promise<Record<string, unknown>>;
    /**
     * The single request path. Sets the bearer token ONLY as an Authorization header
     * (never in the URL/query), applies an AbortController timeout, parses JSON, and
     * throws a typed RailuError on any non-2xx. Retries at most once, GET+429 only.
     */
    /** Enc. a path segment. */
    private seg;
    private q;
    /** The signed daily ledger roots and proofs (Prove → Settle). */
    readonly ledger: {
        /** GET /v1/ledger/roots/{day} — the signed root for one day (YYYY-MM-DD). */
        root: (day: string) => Promise<Record<string, unknown>>;
        /** GET /v1/ledger/proof?key= — the inclusion proof for one ledger key. */
        proof: (key: string) => Promise<Record<string, unknown>>;
        /** GET /v1/ledger/impression-proof?iid= — one impression's row, Merkle path and signed segment; check it with verifyImpressionProof(). */
        impressionProof: (iid: string) => Promise<Record<string, unknown>>;
    };
    /** Third-party verification defaults (per account, per buy). */
    readonly verification: {
        /** GET /v1/verification. */
        get: () => Promise<Record<string, unknown>>;
        /** PUT /v1/verification — the account default. Not auto-retried. */
        set: (input: Record<string, unknown>) => Promise<Record<string, unknown>>;
        /** POST /v1/media-buys/{id}/verification — one buy's verification. Not auto-retried. */
        setForMediaBuy: (mediaBuyId: string, input: Record<string, unknown>) => Promise<Record<string, unknown>>;
    };
    /** Public reference data. */
    readonly reference: {
        /** GET /v1/taxonomy/audience — the IAB audience taxonomy sellers declare against. */
        audienceTaxonomy: () => Promise<Record<string, unknown>>;
        /** GET /v1/legal — the current Terms, DPA and Privacy versions. */
        legal: () => Promise<Record<string, unknown>>;
        /** GET /v1/capabilities — what this deployment supports. */
        capabilities: () => Promise<Record<string, unknown>>;
        /** GET /v1/card — the agent card (A2A). */
        /** GET /v1/card/{counterparty} — your own record about one counterparty. */
        counterpartyCard: (counterparty: string) => Promise<Record<string, unknown>>;
        card: () => Promise<Record<string, unknown>>;
        /** GET /v1/policy/card-use — how the card may be used. */
        cardUsePolicy: () => Promise<Record<string, unknown>>;
    };
    /** Packages across sellers (Epic 92). */
    readonly packages: {
        /** GET /v1/packages — multi-seller packages for a placement, format, categories and geo. */
        list: (query?: {
            placement?: string;
            format?: string;
            categories?: string[];
            geo?: string;
            min_sellers?: number;
        }) => Promise<Record<string, unknown>>;
    };
    /** The seller's Dealbook: the order lines fill in. */
    readonly dealbook: {
        /** GET /v1/dealbook. */
        get: () => Promise<Record<string, unknown>>;
        /** PUT /v1/dealbook — up to 500 lines per update; a line set to null returns to price priority. Not auto-retried. */
        update: (input: Record<string, unknown>) => Promise<Record<string, unknown>>;
    };
    /** Sellers' published brand policies. */
    readonly brandPolicy: {
        /** GET /v1/sellers/{seller}/brand-policy. */
        get: (seller: string) => Promise<Record<string, unknown>>;
    };
    /** Open briefs and the market board. */
    readonly briefs: {
        /** GET /v1/briefs — open buyer briefs sellers can answer. */
        list: () => Promise<Record<string, unknown>>;
    };
    readonly market: {
        /** GET /v1/market — the open order book. */
        get: () => Promise<Record<string, unknown>>;
    };
    /** Detached clearing: a signed clear mandate, then clears reported against it. */
    readonly clearing: {
        /** POST /v1/clear-mandates — issue a clear mandate. Not auto-retried. */
        /** POST /v1/clear-mandates/{reserve_id}/close — close a reserve and release what it did not spend. */
        closeMandate: (reserveId: string) => Promise<Record<string, unknown>>;
        issueMandate: (input: Record<string, unknown>) => Promise<Record<string, unknown>>;
        /** POST /v1/clears — submit clears made under a mandate. Not auto-retried. */
        submit: (input: Record<string, unknown>) => Promise<Record<string, unknown>>;
        /** GET /v1/mandates?plan_id= — live mandates. */
        liveMandates: (query?: {
            plan_id?: string;
        }) => Promise<Record<string, unknown>>;
        /** POST /v1/mandates/{id}/promote — promote a mandate. Not auto-retried. */
        promoteMandate: (mandateId: string) => Promise<Record<string, unknown>>;
        /** POST /v1/delegations/revoke — revoke a delegation. Not auto-retried. */
        revokeDelegation: (input: Record<string, unknown>) => Promise<Record<string, unknown>>;
    };
    /** Plans: a brief becomes lines, a feasibility report, approved candidates, then campaigns. */
    readonly plans: {
        /** GET /v1/plans. */
        list: () => Promise<Record<string, unknown>>;
        /** POST /v1/plans — submit a plan. Not auto-retried. */
        submit: (input: Record<string, unknown>) => Promise<Record<string, unknown>>;
        /** GET /v1/plans/{id}. */
        get: (planId: string) => Promise<Record<string, unknown>>;
        /** DELETE /v1/plans/{id}. */
        remove: (planId: string) => Promise<Record<string, unknown>>;
        /** POST /v1/plans/{id}/lines — submit the plan's lines. Not auto-retried. */
        submitLines: (planId: string, input: Record<string, unknown>) => Promise<Record<string, unknown>>;
        /** GET /v1/plans/{id}/report?format= — the Feasibility Report. */
        report: (planId: string, query?: {
            format?: string;
        }) => Promise<Record<string, unknown>>;
        /** GET /v1/plans/{id}/coverage?format= — coverage per line. */
        coverage: (planId: string, query?: {
            format?: string;
        }) => Promise<Record<string, unknown>>;
        /** POST /v1/plans/{id}/survey — ask sellers. Not auto-retried. */
        survey: (planId: string) => Promise<Record<string, unknown>>;
        /** POST /v1/plans/{id}/approve — approve the candidates. Not auto-retried. */
        approve: (planId: string) => Promise<Record<string, unknown>>;
        /** POST /v1/plans/{id}/share — a share link for the coverage. Not auto-retried. */
        share: (planId: string) => Promise<Record<string, unknown>>;
        /** GET /v1/plans/share/{token} — a shared coverage view (no key). */
        viewShared: (token: string) => Promise<Record<string, unknown>>;
    };
    /** Open proposals (AAMP). */
    readonly openProposals: {
        /** GET /v1/openproposal/proposals. */
        list: () => Promise<Record<string, unknown>>;
        /** GET /v1/openproposal/proposals/{seller}. */
        forSeller: (seller: string) => Promise<Record<string, unknown>>;
    };
    /** Reputation and attestation. */
    readonly reputation: {
        /** GET /v1/reputation. */
        get: () => Promise<Record<string, unknown>>;
        /** POST /v1/reputation/verify — verify a reputation statement. */
        verify: (input: Record<string, unknown>) => Promise<Record<string, unknown>>;
    };
    /** OpenRTB in: a DSP bids in its own format. */
    readonly ortb: {
        /** POST /v1/ortb/bid. Not auto-retried. */
        bid: (input: Record<string, unknown>) => Promise<Record<string, unknown>>;
    };
    /** Hello: how agents introduce themselves. */
    readonly hello: {
        /** GET /v1/hello/schema — the JSON Schema of a hello card, with the signing rules. */
        schema: () => Promise<Record<string, unknown>>;
        /** GET /v1/hello — our hello. */
        get: () => Promise<Record<string, unknown>>;
        /** POST /v1/hello — say hello. Not auto-retried. */
        send: (input: Record<string, unknown>) => Promise<Record<string, unknown>>;
    };
    /** Billing. */
    readonly billing: {
        /** GET /v1/billing/period?month=YYYY-MM — one month's statement. */
        period: (query?: {
            month?: string;
        }) => Promise<Record<string, unknown>>;
    };
    /** Observations and avails (supply-side measurement). */
    readonly observe: {
        /** POST /v1/observe?tid= — an observation. Not auto-retried. */
        submit: (input: Record<string, unknown>, query?: {
            tid?: string;
        }) => Promise<Record<string, unknown>>;
    };
    readonly avails: {
        /** POST /v1/avails?source= — submit avails. Not auto-retried. */
        submit: (input: Record<string, unknown>, query?: {
            source?: string;
        }) => Promise<Record<string, unknown>>;
        /** GET /v1/avails/{id}/report. */
        report: (availsId: string) => Promise<Record<string, unknown>>;
    };
    /** The agent's glass-box log. */
    readonly agentLog: {
        /** GET /v1/log?section=&actor=&since=&limit=. */
        list: (query?: {
            section?: string;
            actor?: string;
            since?: string;
            limit?: number;
        }) => Promise<Record<string, unknown>>;
        /** GET /v1/log/export — the whole log. */
        export: () => Promise<Record<string, unknown>>;
        /** GET /v1/log/history?source=&since=&limit= — the archived history. */
        history: (query?: {
            source?: string;
            since?: string;
            limit?: number;
        }) => Promise<Record<string, unknown>>;
    };
    /** Invites: is a code live for an address? What the console gate asks before an invite link passes. */
    readonly invites: {
        /** GET /v1/invites/check?code=&email= */
        check: (code: string, email?: string) => Promise<{
            ok: boolean;
            reason: string | null;
        }>;
    };
    /** Prove: outcomes (Epic 103). Conversion claims against an impression or a buy; the report per source and model. */
    readonly outcomes: {
        /** POST /v1/proof/outcomes/postback with the account's public postback key (not the bearer). conversion_id is the dedup key. */
        postback: (input: {
            iid?: string;
            media_buy_id?: string;
            event: string;
            conversion_id: string;
            value?: number;
            currency?: string;
            occurred_at?: string;
        }, postbackKey: string) => Promise<Record<string, unknown>>;
        /** POST /v1/proof/outcomes/aggregate — a partner files an aggregate result with its own key (HMAC over "<timestamp>.<body>"). */
        partnerAggregate: (input: Record<string, unknown> & {
            media_buy_id: string;
        }, creds: {
            partner: string;
            secret: string;
        }) => Promise<Record<string, unknown>>;
        /** POST /v1/proof/skan/sign — sign an app impression for SKAdNetwork 4 (after Railu's Apple registration). */
        signSkan: (input: {
            source_identifier: number;
            itunes_item: string;
            source_app?: string;
            fidelity?: 0 | 1;
            nonce?: string;
        }) => Promise<Record<string, unknown>>;
        /** GET /v1/proof/outcomes/postback/{vendor} — a measurement partner's own format (the partner calls it; here for tests). */
        /** POST /v1/proof/outcomes/postback/{vendor} — the same as postbackVendor, as a POST body. */
        postbackVendorPost: (vendor: "appsflyer" | "adjust" | "branch" | "kochava" | "singular", body: Record<string, unknown>) => Promise<Record<string, unknown>>;
        postbackVendor: (vendor: "appsflyer" | "adjust" | "branch" | "kochava" | "singular", query: Record<string, string | number | undefined>) => Promise<Record<string, unknown>>;
        /** GET /v1/proof/outcomes/postback?key=&ts=&sig=… for URL-only systems; sign the canonical with the secret first. */
        postbackSigned: (query: Record<string, string | number | undefined>) => Promise<Record<string, unknown>>;
    };
    /** Walk any paged /v1 list: yields every item of `items` across pages. */
    paginate<T = Record<string, unknown>>(path: string, items: string, query?: Record<string, string | number | undefined>): AsyncGenerator<T>;
    readonly iterate: {
        /** Every product you can buy (GET /v1/products, paged). */
        products: (brief?: {
            formats?: string[];
            geo?: string[];
            seller?: string;
            limit?: number;
        }) => AsyncGenerator<{
            provenance?: {
                dataset_id?: string;
                hash?: string;
                tier?: string;
                verified?: boolean;
                kid?: string;
            };
            product_id: string;
            name: string;
            formats: string[];
            delivery_type: string;
            pricing: {
                model: string;
                cpm: number;
                currency: string;
                is_fixed_price?: boolean;
            };
            floor_cpm: number;
            geo: string[];
            availability: {
                [key: string]: unknown;
            } | null;
            description?: string;
            publisher_properties?: {
                [key: string]: unknown;
            }[];
            pricing_options?: {
                [key: string]: unknown;
            }[];
            reporting_capabilities?: {
                [key: string]: unknown;
            };
            format_ids?: {
                agent_url?: string;
                id?: string;
            }[];
            placement?: string;
            device_types?: string[];
            languages?: string[];
            attested?: boolean;
            trust_tier?: "attested" | "listed";
        }, any, any>;
        /** Every media buy you own (GET /v1/media-buys, paged). */
        mediaBuys: (opts?: {
            limit?: number;
        }) => AsyncGenerator<Record<string, unknown>, any, any>;
        /** Every confirmed-impression row (GET /v1/events, paged by buys; a page never skips a row). */
        events: (opts?: {
            since?: string | number;
            buys?: number;
        }) => AsyncGenerator<Record<string, unknown>, any, any>;
        /** Every seller in the directory (GET /v1/sellers, paged). */
        sellers: (opts?: {
            limit?: number;
        }) => AsyncGenerator<{
            principal?: string;
            handle: string | null;
            name: string;
            display_name?: string;
            publisher_domain: string;
            product_count: number;
            formats: string[];
            trust_tier?: "attested" | "listed";
            attested?: boolean;
            verified_properties?: number;
            key_verified?: boolean;
            accepts_research?: boolean;
        }, any, any>;
        /** Every settlement line in a period (GET /v1/settlements, paged; add the page totals for the whole book). */
        settlementLines: (opts?: {
            start?: string | number;
            end?: string | number;
            limit?: number;
        }) => AsyncGenerator<Record<string, unknown>, any, any>;
    };
    readonly proofDomains: {
        /** POST /v1/proof/domain/claim — start proving a domain; returns the token to publish. */
        claim: (domain: string) => Promise<Record<string, unknown>>;
        /** POST /v1/proof/domain/verify — check the published token. */
        verify: (domain: string) => Promise<Record<string, unknown>>;
        /** GET /v1/proof/domain/{domain} — can you read its receipts, and how. */
        get: (domain: string) => Promise<Record<string, unknown>>;
        /** GET /v1/proof/domain/{domain}/clears — one page of receipts on the domain. */
        clears: (domain: string, opts?: {
            from?: string;
            to?: string;
            page?: number;
        }) => Promise<Record<string, unknown>>;
    };
    readonly clearShares: {
        /** POST /v1/clears/{execution_id}/share — mint a read pass for a third party. */
        create: (executionId: string, opts?: {
            ttlS?: number;
            audience?: string;
        }) => Promise<Record<string, unknown>>;
        /** DELETE /v1/clears/{execution_id}/share/{jti} — revoke a pass. */
        revoke: (executionId: string, jti: string) => Promise<Record<string, unknown>>;
    };
    readonly sellerCredentials: {
        /** GET /v1/sellers/credentials — hosts you hold a token for (tokens are never returned). */
        list: () => Promise<{
            sellers: string[];
        }>;
        /** PUT /v1/sellers/credentials — store a token for another seller's MCP endpoint. */
        put: (url: string, token: string) => Promise<Record<string, unknown>>;
        /** POST /v1/sellers/credentials — the same as put. */
        add: (url: string, token: string) => Promise<Record<string, unknown>>;
        /** DELETE /v1/sellers/credentials?url= */
        remove: (url: string) => Promise<Record<string, unknown>>;
    };
    /** Deal invites (A2A). */
    readonly dealInvites: {
        /** GET /v1/deal-invites. */
        list: () => Promise<Record<string, unknown>>;
    };
    readonly mandate: {
        /** GET /v1/mandate/pending — changes that wait for the account owner (`{ data, next_cursor, has_more }`). */
        pending: () => Promise<Record<string, unknown> & {
            data: Array<Record<string, unknown>>;
        }>;
        /** GET /v1/mandate/history — the last 30 versions, newest first. */
        history: () => Promise<Record<string, unknown> & {
            data: Array<Record<string, unknown>>;
        }>;
    };
    readonly openBriefs: {
        /** GET /v1/seller/open-briefs — open briefs your inventory matches (`{ data, next_cursor, has_more }`; never the buyer's identity). */
        list: () => Promise<Record<string, unknown> & {
            data: Array<Record<string, unknown>>;
        }>;
    };
    readonly evals: {
        /** GET /v1/evals/scenarios — saved scenarios (`{ data, next_cursor, has_more }`). */
        scenarios: () => Promise<Record<string, unknown> & {
            data: Array<Record<string, unknown>>;
        }>;
        /** POST /v1/evals/scenarios — save a scenario (a brief and what should happen). */
        saveScenario: (input: {
            name: string;
            brief?: Record<string, unknown>;
            expect?: Record<string, unknown>;
        }) => Promise<Record<string, unknown>>;
        /** DELETE /v1/evals/scenarios/{scenario_id}. */
        removeScenario: (scenarioId: string) => Promise<Record<string, unknown>>;
        /** POST /v1/evals/run — run a saved (`scenarioId`) or inline scenario `k` times in the sandbox and grade it. */
        run: (input: {
            scenarioId?: string;
            scenario?: Record<string, unknown>;
            k?: number;
        }) => Promise<Record<string, unknown>>;
    };
    readonly brand: {
        /** GET /v1/seller/brand-report — what your brand rules held back and what sold (`days` 1 to 90). */
        report: (opts?: {
            days?: number;
        }) => Promise<Record<string, unknown>>;
        /** GET /v1/seller/advertisers — advertisers on your inventory, each blocked, reviewed or new. */
        advertisers: (opts?: {
            days?: number;
        }) => Promise<Record<string, unknown>>;
    };
    readonly connections: {
        /** GET /v1/connections. */
        list: () => Promise<Record<string, unknown> & {
            data: Array<Record<string, unknown>>;
        }>;
    };
    readonly outreach: {
        /** GET /v1/outreach/tasks. */
        tasks: () => Promise<Record<string, unknown> & {
            data: Array<Record<string, unknown>>;
        }>;
    };
    readonly obligations: {
        /** GET /v1/buyer/obligations. */
        list: () => Promise<Record<string, unknown> & {
            data: Array<Record<string, unknown>>;
        }>;
        /** GET /v1/buyer/obligations/invoices. */
        invoices: () => Promise<Record<string, unknown> & {
            data: Array<Record<string, unknown>>;
        }>;
        /** GET /v1/buyer/obligations/invoices/{invoice_id}. */
        invoice: (invoiceId: string) => Promise<Record<string, unknown>>;
    };
    private request;
    /** A GET whose body is text (CSV). Same auth and errors as request(); never retried. */
    private fetchRaw;
    private fetchWithTimeout;
    private parseJson;
    private toError;
}
export {};
//# sourceMappingURL=client.d.ts.map