// client.ts — the ergonomic, hand-written Railu client over the /v1 REST surface.
//
// Every request/response type below is DERIVED from ./generated/schema.ts (which is
// generated from the /v1 OpenAPI contract), so a contract change surfaces as a compile
// error here, not a runtime surprise. Nothing is hand-retyped.

import type { components, operations } from './generated/schema.js';
import { RailuError } from './errors.js';
import { verifyReceipt as verifyReceiptOffline, type ReceiptVerification, type VerifyReceiptOptions } from './verify.js';

// --- Public domain types, derived from the generated component schemas. ---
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

// Response bodies for the endpoints whose 2xx body is inline (not a named component).
type HealthResponse =
  operations['getHealth']['responses'][200]['content']['application/json'];
type RegisterResponse =
  operations['connectRegister']['responses'][201]['content']['application/json'];
type CertifyResponse =
  operations['connectCertify']['responses'][200]['content']['application/json'];
type PromoteResponse =
  operations['connectPromote']['responses'][200]['content']['application/json'];

// Wire request bodies, derived so the client can never send a stale shape.
type CreateMediaBuyBody =
  operations['createMediaBuy']['requestBody']['content']['application/json'];
type CreateCampaignBody =
  operations['createCampaign']['requestBody']['content']['application/json'];
type RegisterBody =
  operations['connectRegister']['requestBody']['content']['application/json'];
type CertifyBody =
  operations['connectCertify']['requestBody']['content']['application/json'];
type ProductsQuery = NonNullable<operations['getProducts']['parameters']['query']>;

// --- Proof + Trust block types (Sprint 37). Kept as small hand-written shapes (the endpoints return inline,
//     un-named schemas) — the parity guard asserts the METHOD exists per the contract op; the runtime `validate`
//     hooks guard the response shape. ---
export interface ProofMeasure { iid: string; tags: Record<string, string>; price?: string }
export interface ProofStatus { iid: string; status: string; signal?: string | null; source_class?: string | null; confirmed_at?: number | null; events?: unknown[] }
export interface ProofReport { measured: number; confirmed: number; confirm_rate: number; by_signal_class: Record<string, number>; price_per_1k_usd: number; spend_usd: number }
export interface TrustSignals { ua?: string; ip?: string; ifa?: string; devicetype?: number; format?: string; coppa?: number; datacenter?: boolean }
export interface TrustVerdict { ok: boolean; reason?: string }
export interface TrustReport { assessed: number; blocked: number; block_rate: number; price_per_1m_usd: number; spend_usd: number }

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

interface RequestOptions {
  method: HttpMethod;
  path: string;
  query?: Record<string, string | undefined>;
  body?: unknown;
  /**
   * Runtime shape guard for a 2xx body. A compliant server always passes, but a
   * malformed/empty 2xx must surface as a typed RailuError('invalid_response')
   * rather than an untyped TypeError or a silent `as T` lie downstream.
   */
  validate?: (body: unknown) => boolean;
  /** Non-2xx statuses that are an answer, not an error (a property that did not verify answers 422 with its reason). */
  okStatuses?: number[];
  /** A raw body (a file upload) sent as is, with its own content type. */
  rawBody?: Blob | ArrayBuffer | Uint8Array;
  contentType?: string;
}

/** Epic 128 P3: an agent of the account, as an account key reads it. Money in integer micros. */
export interface AccountAgent {
  agent_id: string; name: string; display_name: string; role: 'buyer' | 'seller' | 'curator'; mode: 'sandbox' | 'live';
  hosted: boolean; level: 'light' | 'pro' | 'ultra' | null; curates: string | null; paused: boolean; scopes_limited: string[] | null;
  caps: { daily_micros: number | null; monthly_micros: number | null }; key_last4: string | null; created_at: string | null;
}

/** Epic 128 P1: inputs may be camelCase or snake_case; the wire is snake_case. Top-level keys only (nested objects such
 * as `ext` or a targeting overlay are passed through as given). A key already in snake_case wins over its camel twin. */
export const toSnakeKeys = (body: unknown): unknown => {
  if (!body || typeof body !== 'object' || Array.isArray(body)) return body;
  const out: Record<string, unknown> = {};
  const src = body as Record<string, unknown>;
  for (const [k, v] of Object.entries(src)) {
    const sk = k.replace(/[A-Z]/g, (c) => '_' + c.toLowerCase());
    if (sk !== k && Object.prototype.hasOwnProperty.call(src, sk)) continue;
    out[sk] = v;
  }
  return out;
};

/** True for a non-null, non-array object — the base shape every JSON response here must have. */
const isRecord = (b: unknown): b is Record<string, unknown> =>
  typeof b === 'object' && b !== null && !Array.isArray(b);

/** Build the optional query string for the glass-box log endpoints (section/actor/since). */
const logQuery = (f: { section?: string; actor?: string; since?: number }): string => {
  const q = new URLSearchParams();
  if (f.section) q.set('section', f.section);
  if (f.actor) q.set('actor', f.actor);
  if (f.since != null) q.set('since', String(f.since));
  const s = q.toString();
  return s ? '?' + s : '';
};

/**
 * Retry policy, keyed on method, kept as an obviously-correct pure helper so the
 * money-safety rule is testable in isolation: retry ONLY idempotent GETs. A POST
 * (create/certify/promote/register) is NEVER retried — a 429/timeout on a write
 * must surface to the caller so the SDK can never double-spend.
 */
export function isRetryable(method: HttpMethod, status: number): boolean {
  return method === 'GET' && status === 429;
}

const RETRY_BACKOFF_MS = 200;

export class Railu {
  private readonly baseUrl: string;
  private readonly token?: string;
  private readonly fetchImpl: typeof globalThis.fetch;
  private readonly timeoutMs: number;

  constructor(opts: RailuOptions = {}) {
    this.baseUrl = (opts.baseUrl ?? 'https://api.railu.ai').replace(/\/+$/, '');
    this.token = opts.token;
    this.fetchImpl = opts.fetch ?? globalThis.fetch;
    this.timeoutMs = opts.timeoutMs ?? 10000;
    if (typeof this.fetchImpl !== 'function') {
      throw new Error('No fetch implementation available; pass one via { fetch }.');
    }
  }

  // --- Trading ---
  readonly products = {
    /** GET /v1/products — optionally mandate-scoped when a token is set. */
    list: async (brief?: ProductBrief): Promise<Product[]> => {
      const query: ProductsQuery = {};
      if (brief?.formats?.length) query.formats = brief.formats.join(',');
      if (brief?.geo?.length) query.geo = brief.geo.join(',');
      if (brief?.minDuration !== undefined) query.min_duration = brief.minDuration;
      if (brief?.maxDuration !== undefined) query.max_duration = brief.maxDuration;
      const res = await this.request<{ products: Product[] }>({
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

  readonly mediaBuys = {
    /**
     * POST /v1/media-buys — 201. NEVER auto-retried (money safety).
     * `flightStart`/`flightEnd`/`pacing` are optional; when omitted the wire body is
     * exactly `{product_ids, budget}` (the server applies its own defaults).
     */
    create: async (input: {
      productIds?: string[];
      budget: number;
      flightStart?: string | number;
      flightEnd?: string | number;
      pacing?: 'even' | 'asap' | 'front_loaded' | 'back_loaded';
      /** AdCP targeting overlay — enforced per-impression, fail-closed. */
      targetingOverlay?: Record<string, unknown>;
      /** Inline creatives so the buy can direct-fill (https + allow-listed or hosting:"courier"). */
      creatives?: Array<Record<string, unknown>>;
      /** Reference approved library creatives by id instead of inlining them. */
      creativeAssignments?: Array<{ creative_id: string }>;
      /** Buy against an ACTIVE deal you are the buyer of — inventory + price come from the deal. */
      dealId?: string;
      /** One stable key per logical buy: a repeat with the same key returns the first buy instead of buying twice. */
      idempotencyKey?: string;
    }): Promise<MediaBuy> => {
      const body: CreateMediaBuyBody = {
        product_ids: input.productIds ?? [],
        budget: input.budget,
      };
      if (input.flightStart !== undefined) body.flight_start = input.flightStart;
      if (input.flightEnd !== undefined) body.flight_end = input.flightEnd;
      if (input.pacing !== undefined) body.pacing = input.pacing;
      if (input.targetingOverlay !== undefined) body.targeting_overlay = input.targetingOverlay;
      if (input.creatives !== undefined) body.creatives = input.creatives;
      if (input.creativeAssignments !== undefined) body.creative_assignments = input.creativeAssignments;
      if (input.dealId !== undefined) body.deal_id = input.dealId;
      if (input.idempotencyKey !== undefined) body.idempotency_key = input.idempotencyKey;
      return this.request<MediaBuy>({
        method: 'POST',
        path: '/v1/media-buys',
        body,
        validate: (b) => isRecord(b) && typeof b.media_buy_id === 'string',
      });
    },

    /** GET /v1/media-buys/{id}/delivery — owner-only. */
    delivery: async (mediaBuyId: string): Promise<Delivery> => {
      return this.request<Delivery>({
        method: 'GET',
        path: `/v1/media-buys/${encodeURIComponent(mediaBuyId)}/delivery`,
        validate: (b) => isRecord(b) && typeof b.impressions === 'number',
      });
    },

    /** GET /v1/media-buys/{id}/impressions — one page of the whole per-impression ledger (owner-only, no row cap). Pass `next_cursor` back as `cursor` until it is null. */
    impressions: async (mediaBuyId: string, opts: { cursor?: string; limit?: number; outcome?: 'all' | 'billed' } = {}): Promise<Record<string, unknown>> => {
      return this.request<Record<string, unknown>>({
        method: 'GET',
        path: `/v1/media-buys/${encodeURIComponent(mediaBuyId)}/impressions`,
        query: { cursor: opts.cursor, limit: opts.limit != null ? String(opts.limit) : undefined, outcome: opts.outcome },
        validate: isRecord,
      });
    },
    /** GET /v1/media-buys/{id}/impressions.csv — the whole ledger as CSV text (every page). */
    impressionsCsv: async (mediaBuyId: string, opts: { outcome?: 'all' | 'billed' } = {}): Promise<string> =>
      this.fetchRaw(`/v1/media-buys/${encodeURIComponent(mediaBuyId)}/impressions.csv` + (opts.outcome ? '?outcome=' + opts.outcome : '')),

    /** POST /v1/media-buys/{id}/outcomes/aggregate — a model, clean-room or lift-study result for the buy, its own column. */
    uploadAggregateOutcome: async (mediaBuyId: string, input: { report_id: string; version?: number; source: 'cleanroom' | 'model' | 'buyer' | 'mmp'; model?: 'modelled' | 'incremental'; event?: string; conversions: number; value?: number; currency?: string; period: { start: string; end: string }; seller?: string; label?: string }): Promise<Record<string, unknown>> => this.request({ method: 'POST', path: `/v1/media-buys/${encodeURIComponent(mediaBuyId)}/outcomes/aggregate`, body: input, validate: isRecord }),
    /** PATCH /v1/media-buys/{id}/outcomes — the buy's attribution windows (click_days, view_days). */
    setOutcomesLookback: async (mediaBuyId: string, input: { click_days?: number; view_days?: number }): Promise<Record<string, unknown>> => this.request({ method: 'PATCH', path: `/v1/media-buys/${encodeURIComponent(mediaBuyId)}/outcomes`, body: input, validate: isRecord }),
    /** GET /v1/media-buys/{id}/outcomes — Prove: outcomes, one column per source and model, CPA and ROAS against signed spend. */
    outcomes: async (mediaBuyId: string): Promise<Record<string, unknown>> => this.request({ method: 'GET', path: `/v1/media-buys/${encodeURIComponent(mediaBuyId)}/outcomes`, validate: (b) => isRecord(b) && Array.isArray(b.columns) }),
    /** GET /v1/media-buys/{id}/pacing — owner-only pacing state. */
    pacing: async (mediaBuyId: string): Promise<Pacing> => {
      return this.request<Pacing>({
        method: 'GET',
        path: `/v1/media-buys/${encodeURIComponent(mediaBuyId)}/pacing`,
        validate: (b) => isRecord(b) && typeof b.strategy === 'string',
      });
    },

    /** GET /v1/media-buys — your media buys. */
    list: async (): Promise<Record<string, unknown>[]> => {
      const res = await this.request<{ media_buys: Record<string, unknown>[] }>({ method: 'GET', path: '/v1/media-buys', validate: (b) => isRecord(b) && Array.isArray(b.media_buys) });
      return res.media_buys;
    },

    /** POST /v1/media-buys/batch — create several media buys in one call (never auto-retried). */
    batch: async (input: Record<string, unknown>): Promise<Record<string, unknown>> =>
      this.request<Record<string, unknown>>({ method: 'POST', path: '/v1/media-buys/batch', body: input, validate: isRecord }),

    /** POST /v1/media-buys/{id} — update a media buy (pause/resume/cancel, budget, pacing, flight). */
    update: async (mediaBuyId: string, input: Record<string, unknown>): Promise<MediaBuy> =>
      this.request<MediaBuy>({ method: 'POST', path: `/v1/media-buys/${encodeURIComponent(mediaBuyId)}`, body: input, validate: (b) => isRecord(b) && typeof b.media_buy_id === 'string' }),

    /** POST /v1/performance-feedback — report how a media buy performed (performance_index; 1.0 = expected). */
    feedback: async (input: Record<string, unknown>): Promise<Record<string, unknown>> =>
      this.request<Record<string, unknown>>({ method: 'POST', path: '/v1/performance-feedback', body: input, validate: isRecord }),

    /** POST /v1/media-buys/{id}/conversions — report your own first-party conversions for an incrementality holdout. A write; NOT auto-retried. */
    reportConversions: async (mediaBuyId: string, input: Record<string, unknown>): Promise<Record<string, unknown>> =>
      this.request<Record<string, unknown>>({ method: 'POST', path: `/v1/media-buys/${encodeURIComponent(mediaBuyId)}/conversions`, body: input, validate: isRecord }),

    /** GET /v1/media-buys/{id}/incrementality — test-vs-control CVR and lift readout (owner-only). */
    /** GET /v1/media-buys/{id}/intent — how delivery compares with the buy's brief (advisory). */
    intent: async (mediaBuyId: string): Promise<Record<string, unknown>> => this.request({ method: 'GET', path: `/v1/media-buys/${encodeURIComponent(mediaBuyId)}/intent`, validate: isRecord }),
    /** PATCH /v1/media-buys/{id} — the same update as `update` (POST). */
    patch: async (mediaBuyId: string, input: Record<string, unknown>): Promise<MediaBuy> => this.request<MediaBuy>({ method: 'PATCH', path: `/v1/media-buys/${encodeURIComponent(mediaBuyId)}`, body: input, validate: isRecord }),
    incrementality: async (mediaBuyId: string): Promise<Record<string, unknown>> =>
      this.request<Record<string, unknown>>({ method: 'GET', path: `/v1/media-buys/${encodeURIComponent(mediaBuyId)}/incrementality`, validate: isRecord }),
  };

  // --- Tasks (AdCP human-in-the-loop: get + resolve input-required tasks) ---
  readonly tasks = {
    /** GET /v1/tasks/{context_id} — a task's state (e.g. input_required for over-mandate approvals). */
    get: async (contextId: string): Promise<Record<string, unknown>> =>
      this.request<Record<string, unknown>>({ method: 'GET', path: `/v1/tasks/${encodeURIComponent(contextId)}`, validate: isRecord }),
    /** POST /v1/tasks/{context_id} — resolve a task (e.g. approve | reject). */
    resolve: async (contextId: string, input: Record<string, unknown>): Promise<Record<string, unknown>> =>
      this.request<Record<string, unknown>>({ method: 'POST', path: `/v1/tasks/${encodeURIComponent(contextId)}`, body: input, validate: isRecord }),
  };

  // --- Privacy (data-subject requests) ---
  readonly privacy = {
    /** POST /v1/privacy/request — submit a privacy / data-subject request. */
    request: async (input: Record<string, unknown>): Promise<Record<string, unknown>> =>
      this.request<Record<string, unknown>>({ method: 'POST', path: '/v1/privacy/request', body: input, validate: isRecord }),
  };

  // --- Connect (self-serve credential lifecycle) ---
  readonly connect = {
    /** POST /v1/connect/register — mints a sandbox credential. */
    register: async (input?: {
      name?: string;
      role?: 'buyer' | 'seller';
      advertiserDomains?: string[];
      /** Beta invite code (rl_inv_). Required when onboarding is invite-only. */
      inviteCode?: string;
      /** Your email — required when redeeming an email-bound invite (must match the invited address). */
      email?: string;
    }): Promise<RegisterResponse> => {
      const body: RegisterBody = {};
      if (input?.name !== undefined) body.name = input.name;
      if (input?.role !== undefined) body.role = input.role;
      if (input?.advertiserDomains !== undefined) {
        body.advertiser_domains = input.advertiserDomains;
      }
      if (input?.inviteCode !== undefined) body.invite_code = input.inviteCode;
      if (input?.email !== undefined) body.email = input.email;
      return this.request<RegisterResponse>({
        method: 'POST',
        path: '/v1/connect/register',
        body,
        validate: (b) => isRecord(b) && typeof b.token === 'string',
      });
    },

    /** GET /v1/connect/status — masked view of the calling credential. */
    status: async (): Promise<AgentView> => {
      return this.request<AgentView>({ method: 'GET', path: '/v1/connect/status', validate: isRecord });
    },

    /** POST /v1/connect/certify — certify from a real sandbox delivery. */
    certify: async (input: { mediaBuyId: string }): Promise<CertifyResponse> => {
      const body: CertifyBody = { media_buy_id: input.mediaBuyId };
      return this.request<CertifyResponse>({
        method: 'POST',
        path: '/v1/connect/certify',
        body,
        validate: (b) => isRecord(b) && typeof b.ok === 'boolean',
      });
    },

    /** POST /v1/connect/promote — promote a certified sandbox credential to live. */
    promote: async (): Promise<PromoteResponse> => {
      return this.request<PromoteResponse>({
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
    onboard: async (input?: {
      name?: string;
      role?: 'buyer' | 'seller';
      advertiserDomains?: string[];
      /** Beta invite code (rl_inv_): every key needs one during the beta. */
      inviteCode?: string;
      /** The address the invite was sent to. */
      email?: string;
    }): Promise<Railu> => {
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
  readonly proof = {
    /** POST /v1/proof/measure — mint an iid + /track tags for delivery served anywhere. A write; NOT auto-retried. */
    measure: async (): Promise<ProofMeasure> =>
      this.request<ProofMeasure>({ method: 'POST', path: '/v1/proof/measure', validate: (b) => isRecord(b) && typeof b.iid === 'string' }),
    /** GET /v1/proof/{iid} — redacted confirmation status (never buy/principal/creative/pricing). */
    get: async (iid: string): Promise<ProofStatus> =>
      this.request<ProofStatus>({ method: 'GET', path: `/v1/proof/${encodeURIComponent(iid)}`, validate: (b) => isRecord(b) && typeof b.status === 'string' }),
    /** GET /v1/proof/report — owner-scoped Proof usage. */
    report: async (): Promise<ProofReport> =>
      this.request<ProofReport>({ method: 'GET', path: '/v1/proof/report', validate: (b) => isRecord(b) && typeof b.measured === 'number' }),
  };

  // --- Trust block (invalid-traffic assessment) ---
  readonly trust = {
    /** POST /v1/trust/assess — allow/block verdict for a request from your own stack. A write; NOT auto-retried. */
    assess: async (signals: TrustSignals = {}): Promise<TrustVerdict> =>
      this.request<TrustVerdict>({ method: 'POST', path: '/v1/trust/assess', body: signals, validate: (b) => isRecord(b) && typeof b.ok === 'boolean' }),
    /** GET /v1/trust/report — owner-scoped Trust usage. */
    report: async (): Promise<TrustReport> =>
      this.request<TrustReport>({ method: 'GET', path: '/v1/trust/report', validate: (b) => isRecord(b) && typeof b.assessed === 'number' }),
  };

  // --- Campaign server (managed buying, Phase 1). Owner-scoped by the bearer principal. ---
  readonly campaign = {
    /** POST /v1/campaigns — create a managed buying campaign (status "draft"). A write; NOT auto-retried. */
    create: async (input: CreateCampaignBody): Promise<Campaign> =>
      this.request<Campaign>({ method: 'POST', path: '/v1/campaigns', body: input, validate: (b) => isRecord(b) && typeof b.campaign_id === 'string' }),
    /** GET /v1/campaigns — list the caller's campaigns. */
    list: async (): Promise<Campaign[]> => {
      const res = await this.request<{ campaigns: Campaign[] }>({ method: 'GET', path: '/v1/campaigns', validate: (b) => isRecord(b) && Array.isArray(b.campaigns) });
      return res.campaigns;
    },
    /** GET /v1/campaigns/{id}. */
    get: async (campaignId: string): Promise<Campaign> =>
      this.request<Campaign>({ method: 'GET', path: `/v1/campaigns/${encodeURIComponent(campaignId)}`, validate: (b) => isRecord(b) && typeof b.campaign_id === 'string' }),
    /** POST /v1/campaigns/{id}/run — status → running. */
    run: async (campaignId: string): Promise<Campaign> =>
      this.request<Campaign>({ method: 'POST', path: `/v1/campaigns/${encodeURIComponent(campaignId)}/run`, validate: (b) => isRecord(b) && typeof b.status === 'string' }),
    // Epic 128 P4: the console's campaign reads
    /** GET /v1/campaigns/{id}/quality — how the impressions you paid for were confirmed, and whether every buy reconciles. */
    quality: async (campaignId: string): Promise<Record<string, unknown>> =>
      this.request({ method: 'GET', path: `/v1/campaigns/${encodeURIComponent(campaignId)}/quality`, validate: (b) => isRecord(b) && typeof b.campaign_id === 'string' }),
    /** GET /v1/campaigns/{id}/intent — delivery against the brief (advisory). */
    intent: async (campaignId: string): Promise<Record<string, unknown>> =>
      this.request({ method: 'GET', path: `/v1/campaigns/${encodeURIComponent(campaignId)}/intent`, validate: (b) => isRecord(b) && typeof b.campaign_id === 'string' }),
    /** GET /v1/campaigns/{id}/outcomes — the buys' outcome reports, column by column. */
    outcomes: async (campaignId: string): Promise<Record<string, unknown>> =>
      this.request({ method: 'GET', path: `/v1/campaigns/${encodeURIComponent(campaignId)}/outcomes`, validate: (b) => isRecord(b) && Array.isArray(b.columns) }),
    /** POST /v1/campaigns/{id}/pause — status → paused. */
    pause: async (campaignId: string): Promise<Campaign> =>
      this.request<Campaign>({ method: 'POST', path: `/v1/campaigns/${encodeURIComponent(campaignId)}/pause`, validate: (b) => isRecord(b) && typeof b.status === 'string' }),
    /** GET /v1/campaigns/{id}/pace — is it on pace? Campaign and ad set pace (money in integer micros). */
    pace: async (campaignId: string): Promise<CampaignPace> =>
      this.request<CampaignPace>({ method: 'GET', path: `/v1/campaigns/${encodeURIComponent(campaignId)}/pace`, validate: (b) => isRecord(b) && typeof b.state === 'string' }),
    /** GET /v1/campaigns/{id}/delivery — aggregate delivery. */
    delivery: async (campaignId: string): Promise<CampaignDelivery> =>
      this.request<CampaignDelivery>({ method: 'GET', path: `/v1/campaigns/${encodeURIComponent(campaignId)}/delivery`, validate: (b) => isRecord(b) && typeof b.campaign_id === 'string' }),
    // Epic 82: the model's writes (P1). Every edit is fenced by the buyer mandate; the response is the whole campaign.
    /** PATCH /v1/campaigns/{id} — name, objective, budget_total, flight dates. */
    update: async (campaignId: string, input: Record<string, unknown>): Promise<Campaign> =>
      this.request<Campaign>({ method: 'PATCH', path: `/v1/campaigns/${encodeURIComponent(campaignId)}`, body: input, validate: (b) => isRecord(b) && typeof b.campaign_id === 'string' }),
    /** POST /v1/campaigns/{id}/ad-sets. */
    addAdSet: async (campaignId: string, input: Partial<AdSet>): Promise<Campaign> =>
      this.request<Campaign>({ method: 'POST', path: `/v1/campaigns/${encodeURIComponent(campaignId)}/ad-sets`, body: input, validate: (b) => isRecord(b) && typeof b.campaign_id === 'string' }),
    /** PATCH /v1/campaigns/{id}/ad-sets/{ad_set_id}. */
    updateAdSet: async (campaignId: string, adSetId: string, input: Partial<AdSet>): Promise<Campaign> =>
      this.request<Campaign>({ method: 'PATCH', path: `/v1/campaigns/${encodeURIComponent(campaignId)}/ad-sets/${encodeURIComponent(adSetId)}`, body: input, validate: (b) => isRecord(b) && typeof b.campaign_id === 'string' }),
    /** DELETE /v1/campaigns/{id}/ad-sets/{ad_set_id} — an ad set that never spent. */
    removeAdSet: async (campaignId: string, adSetId: string): Promise<Campaign> =>
      this.request<Campaign>({ method: 'DELETE', path: `/v1/campaigns/${encodeURIComponent(campaignId)}/ad-sets/${encodeURIComponent(adSetId)}`, validate: (b) => isRecord(b) && typeof b.campaign_id === 'string' }),
    /** POST /v1/campaigns/{id}/ads. */
    addAd: async (campaignId: string, input: Partial<Ad> & { creative: string }): Promise<Campaign> =>
      this.request<Campaign>({ method: 'POST', path: `/v1/campaigns/${encodeURIComponent(campaignId)}/ads`, body: input, validate: (b) => isRecord(b) && typeof b.campaign_id === 'string' }),
    /** PATCH /v1/campaigns/{id}/ads/{ad_id}. */
    updateAd: async (campaignId: string, adId: string, input: Partial<Ad>): Promise<Campaign> =>
      this.request<Campaign>({ method: 'PATCH', path: `/v1/campaigns/${encodeURIComponent(campaignId)}/ads/${encodeURIComponent(adId)}`, body: input, validate: (b) => isRecord(b) && typeof b.campaign_id === 'string' }),
    /** DELETE /v1/campaigns/{id}/ads/{ad_id}. */
    removeAd: async (campaignId: string, adId: string): Promise<Campaign> =>
      this.request<Campaign>({ method: 'DELETE', path: `/v1/campaigns/${encodeURIComponent(campaignId)}/ads/${encodeURIComponent(adId)}`, validate: (b) => isRecord(b) && typeof b.campaign_id === 'string' }),
    /** POST /v1/campaigns/{id}/agent — ask to move the campaign to another of the owner's buying agents (202: waits for the owner). */
    changeAgent: async (campaignId: string, principal: string): Promise<Record<string, unknown>> =>
      this.request({ method: 'POST', path: `/v1/campaigns/${encodeURIComponent(campaignId)}/agent`, body: { principal }, validate: (b) => isRecord(b) }),
    /** POST /v1/campaigns/from-plan-line — a draft campaign from a plan line's live mandate. */
    fromPlanLine: async (input: Record<string, unknown>): Promise<Campaign> =>
      this.request<Campaign>({ method: 'POST', path: '/v1/campaigns/from-plan-line', body: input, validate: (b) => isRecord(b) && typeof b.campaign_id === 'string' }),
  };

  // --- Epic 82: the one model. ---
  readonly model = {
    /** GET /v1/model — every field of the model: type, default, who sets it, what the simple view asks. */
    get: async (): Promise<Record<string, unknown>> =>
      this.request({ method: 'GET', path: '/v1/model', validate: (b) => isRecord(b) && isRecord(b.objects) }),
  };

  // --- Epic 82: the one model, sell side. Supply (the places you sell), offers, house ads, deal groups. Seller-role
  // bearer (deal groups: either side); writes NOT auto-retried. Field reference: GET /v1/model.
  readonly supply = {
    /** GET /v1/supply — the places you sell, with formats, Serve tag and whether the domain is proved. */
    list: async (): Promise<Supply[]> => {
      const res = await this.request<{ supply: Supply[] }>({ method: 'GET', path: '/v1/supply', validate: (b) => isRecord(b) && Array.isArray(b.supply) });
      return res.supply;
    },
    /** POST /v1/supply — add a place; with `floor`, one offer per format at your lowest CPM. */
    create: async (input: { kind: string; name: string; domain: string; formats?: string[]; floor?: number }): Promise<{ supply: Supply; offers: Offer[]; next?: string }> =>
      this.request({ method: 'POST', path: '/v1/supply', body: input, validate: (b) => isRecord(b) && isRecord(b.supply) }),
    /** PATCH /v1/supply/{id} — name, kind, domain (a new domain is unproved again). */
    update: async (supplyId: string, input: { name?: string; kind?: string; domain?: string }): Promise<{ supply: Supply; note?: string }> =>
      this.request({ method: 'PATCH', path: `/v1/supply/${encodeURIComponent(supplyId)}`, body: input, validate: (b) => isRecord(b) && isRecord(b.supply) }),
    /** DELETE /v1/supply/{id} — the place and its offers. */
    remove: async (supplyId: string): Promise<{ ok: boolean; deleted: string; offers_removed: number }> =>
      this.request({ method: 'DELETE', path: `/v1/supply/${encodeURIComponent(supplyId)}`, validate: (b) => isRecord(b) && b.ok === true }),
    /** GET /v1/supply/fill — why your deals and lines did not fill (no buyer bid, buyer side, below floor, another line); aggregate only. */
    fill: async (opts: { range?: '1h' | 'today' | '7d'; dealId?: string } = {}): Promise<Record<string, unknown>> => {
      const qs = new URLSearchParams(); if (opts.range) qs.set('range', opts.range); if (opts.dealId) qs.set('deal_id', opts.dealId);
      return this.request<Record<string, unknown>>({ method: 'GET', path: '/v1/supply/fill' + (qs.toString() ? '?' + qs.toString() : ''), validate: (b) => isRecord(b) && Array.isArray(b.deals) && Array.isArray(b.lines) });
    },
    // Epic 128 P4: the console's Supply reads (seller key). Amounts also come as integer `_micros`, times as `_at`.
    /** GET /v1/supply/live — exact counts for the last hour and day, alerts, and 7 days per site and format (`history: false` skips the 7 days). */
    live: async (opts: { history?: boolean } = {}): Promise<Record<string, unknown>> =>
      this.request({ method: 'GET', path: '/v1/supply/live' + (opts.history === false ? '?history=0' : ''), validate: (b) => isRecord(b) && isRecord(b.live) }),
    /** GET /v1/supply/report — what sold and at what price, price suggestions, packages and seasons (`days` 7 to 90). */
    report: async (opts: { days?: number } = {}): Promise<Record<string, unknown>> =>
      this.request({ method: 'GET', path: '/v1/supply/report' + (opts.days ? '?days=' + encodeURIComponent(String(opts.days)) : ''), validate: (b) => isRecord(b) && Array.isArray(b.lines) }),
    /** GET /v1/supply/observed — what the Railu analytics adapter saw, by site and format, and the bidders that win. */
    observed: async (opts: { days?: number } = {}): Promise<Record<string, unknown>> =>
      this.request({ method: 'GET', path: '/v1/supply/observed' + (opts.days ? '?days=' + encodeURIComponent(String(opts.days)) : ''), validate: isRecord }),
    /** GET /v1/supply/attention — time in view per placement, last 7 days. */
    attention: async (): Promise<Record<string, unknown>> => this.request({ method: 'GET', path: '/v1/supply/attention', validate: isRecord }),
    /** GET /v1/supply/demand — what buyers want, per format and country, in bands. */
    demand: async (): Promise<Record<string, unknown>> => this.request({ method: 'GET', path: '/v1/supply/demand', validate: (b) => isRecord(b) && Array.isArray(b.cells) }),
    /** GET /v1/supply/history — the summary of the sales reports you imported (declared figures). */
    history: async (): Promise<Record<string, unknown>> => this.request({ method: 'GET', path: '/v1/supply/history', validate: (b) => isRecord(b) && isRecord(b.summary) }),
    /** POST /v1/supply/history/preview — read a sales report (CSV) without importing it. */
    previewHistory: async (input: { csv: string; source?: string; mapping?: Record<string, unknown> }): Promise<Record<string, unknown>> =>
      this.request({ method: 'POST', path: '/v1/supply/history/preview', body: input, validate: isRecord }),
    /** POST /v1/supply/history — import a sales report (CSV, up to 20 MB). A write; NOT auto-retried. */
    importHistory: async (input: { csv: string; source?: string; mapping?: Record<string, unknown> }): Promise<Record<string, unknown>> =>
      this.request({ method: 'POST', path: '/v1/supply/history', body: input, validate: (b) => isRecord(b) && b.ok === true }),
    /** DELETE /v1/supply/history?source= — remove one source's imported rows. */
    removeHistory: async (source: string): Promise<Record<string, unknown>> =>
      this.request({ method: 'DELETE', path: '/v1/supply/history?source=' + encodeURIComponent(source), validate: (b) => isRecord(b) && b.ok === true }),
    /** POST /v1/supply/events — add or remove your own events; switch the earnings-season preset. */
    events: async (input: { add?: { name: string; from: string; to?: string; yearly?: boolean }; remove?: string; earnings?: boolean }): Promise<Record<string, unknown>> =>
      this.request({ method: 'POST', path: '/v1/supply/events', body: input, validate: (b) => isRecord(b) && Array.isArray(b.events) }),
  };
  readonly offers = {
    /** GET /v1/offers — your offers on the model. */
    list: async (): Promise<Offer[]> => {
      const res = await this.request<{ offers: Offer[] }>({ method: 'GET', path: '/v1/offers', validate: (b) => isRecord(b) && Array.isArray(b.offers) });
      return res.offers;
    },
    /** POST /v1/offers — add an offer to one of your places (supply, format, floor and the rest). */
    create: async (input: Partial<Offer> & { supply: string; floor: number }): Promise<Offer> =>
      this.request<Offer>({ method: 'POST', path: '/v1/offers', body: input, validate: (b) => isRecord(b) && typeof b.id === 'string' }),
    /** PATCH /v1/offers/{id}. */
    update: async (offerId: string, input: Partial<Offer>): Promise<Offer> =>
      this.request<Offer>({ method: 'PATCH', path: `/v1/offers/${encodeURIComponent(offerId)}`, body: input, validate: (b) => isRecord(b) && typeof b.id === 'string' }),
    /** DELETE /v1/offers/{id}. */
    remove: async (offerId: string): Promise<{ ok: boolean; deleted: string }> =>
      this.request({ method: 'DELETE', path: `/v1/offers/${encodeURIComponent(offerId)}`, validate: (b) => isRecord(b) && b.ok === true }),
  };
  readonly houseAds = {
    /** GET /v1/house-ads — with what each did in the last 30 days. */
    list: async (): Promise<HouseAd[]> => {
      const res = await this.request<{ house_ads: HouseAd[] }>({ method: 'GET', path: '/v1/house-ads', validate: (b) => isRecord(b) && Array.isArray(b.house_ads) });
      return res.house_ads;
    },
    /** POST /v1/house-ads — a house ad from a creative in your library. */
    create: async (input: Partial<HouseAd> & { creative: string }): Promise<{ house_ads: HouseAd[]; house_ad: HouseAd }> =>
      this.request({ method: 'POST', path: '/v1/house-ads', body: input, validate: (b) => isRecord(b) && Array.isArray(b.house_ads) }),
    /** PATCH /v1/house-ads/{id}. */
    update: async (houseAdId: string, input: Partial<HouseAd>): Promise<{ house_ads: HouseAd[]; house_ad: HouseAd }> =>
      this.request({ method: 'PATCH', path: `/v1/house-ads/${encodeURIComponent(houseAdId)}`, body: input, validate: (b) => isRecord(b) && Array.isArray(b.house_ads) }),
    /** DELETE /v1/house-ads/{id}. */
    remove: async (houseAdId: string): Promise<{ house_ads: HouseAd[] }> =>
      this.request({ method: 'DELETE', path: `/v1/house-ads/${encodeURIComponent(houseAdId)}`, validate: (b) => isRecord(b) && Array.isArray(b.house_ads) }),
  };
  readonly dealGroups = {
    /** GET /v1/deal-groups — each with its counterparties' deals and statuses. */
    list: async (): Promise<DealGroup[]> => {
      const res = await this.request<{ deal_groups: DealGroup[] }>({ method: 'GET', path: '/v1/deal-groups', validate: (b) => isRecord(b) && Array.isArray(b.deal_groups) });
      return res.deal_groups;
    },
    /** GET /v1/deal-groups/{id}. */
    get: async (dealGroupId: string): Promise<DealGroup> =>
      this.request<DealGroup>({ method: 'GET', path: `/v1/deal-groups/${encodeURIComponent(dealGroupId)}`, validate: (b) => isRecord(b) && typeof b.id === 'string' }),
    /** POST /v1/deal-groups — one set of terms to several counterparties, each its own deal. */
    create: async (input: { name?: string; counterparties: string[]; offers: string[]; cpm: number; price_model?: string; flight_start?: string; flight_end?: string }): Promise<DealGroup> =>
      this.request<DealGroup>({ method: 'POST', path: '/v1/deal-groups', body: input, validate: (b) => isRecord(b) && typeof b.id === 'string' }),
    /** POST /v1/deal-groups/{id}/close — withdraws every proposal still open; accepted deals run on. */
    close: async (dealGroupId: string): Promise<DealGroup & { withdrawn: number }> =>
      this.request({ method: 'POST', path: `/v1/deal-groups/${encodeURIComponent(dealGroupId)}/close`, body: {}, validate: (b) => isRecord(b) && b.status === 'closed' }),
  };

  // --- Seller (sell-side): your inventory + public identity. Seller-role bearer; writes NOT auto-retried. ---
  readonly inventory = {
    /** GET /v1/inventory — your own products. */
    list: async (): Promise<InventoryProduct[]> => {
      const res = await this.request<{ products: InventoryProduct[] }>({ method: 'GET', path: '/v1/inventory', validate: (b) => isRecord(b) && Array.isArray(b.products) });
      return res.products;
    },
    /** POST /v1/inventory — add or replace a product. */
    create: async (input: InventoryProduct): Promise<InventoryProduct> =>
      this.request<InventoryProduct>({ method: 'POST', path: '/v1/inventory', body: input, validate: (b) => isRecord(b) && typeof b.product_id === 'string' }),
    /** GET /v1/inventory/{product_id} — one of your own products. */
    get: async (productId: string): Promise<InventoryProduct> =>
      this.request<InventoryProduct>({ method: 'GET', path: `/v1/inventory/${encodeURIComponent(productId)}`, validate: (b) => isRecord(b) && typeof b.product_id === 'string' }),
    /** DELETE /v1/inventory/{product_id}. */
    delete: async (productId: string): Promise<{ ok: boolean; deleted: string }> =>
      this.request({ method: 'DELETE', path: `/v1/inventory/${encodeURIComponent(productId)}`, validate: (b) => isRecord(b) && b.ok === true }),
    /** POST /v1/inventory/import — bulk-import a product feed (partial success; bad rows in errors[]). */
    import: async (products: InventoryProduct[]): Promise<ImportResult> =>
      this.request<ImportResult>({ method: 'POST', path: '/v1/inventory/import', body: { products }, validate: (b) => isRecord(b) && typeof b.created === 'number' }),
    // Epic 128 P4
    /** GET /v1/inventory/schema — the fields a product can carry, with their allowed values. */
    schema: async (): Promise<Record<string, unknown>> => this.request({ method: 'GET', path: '/v1/inventory/schema', validate: isRecord }),
    /** POST /v1/inventory/bulk-floor — raise (`pct` 10) or lower (`pct` -5) every product floor, optionally one `format`. */
    bulkFloor: async (input: { pct: number; format?: string }): Promise<{ ok: boolean; changed: number; total: number }> =>
      this.request({ method: 'POST', path: '/v1/inventory/bulk-floor', body: input, validate: (b) => isRecord(b) && b.ok === true }),
  };
  readonly seller = {
    /** GET /v1/seller/sessions — gross, fee and net per session. */
    sessions: async (): Promise<Record<string, unknown>> => this.request({ method: 'GET', path: '/v1/seller/sessions', validate: isRecord }),
    /** GET /v1/seller — your seller profile. */
    get: async (): Promise<Seller> =>
      this.request<Seller>({ method: 'GET', path: '/v1/seller', validate: isRecord }),
    /** PUT /v1/seller — set your profile (handle + publisher domain). */
    set: async (input: Seller): Promise<Seller> =>
      this.request<Seller>({ method: 'PUT', path: '/v1/seller', body: input, validate: isRecord }),
    /** GET /v1/sellers — the public seller directory. */
    directory: async (): Promise<SellerSummary[]> => {
      const res = await this.request<{ sellers: SellerSummary[] }>({ method: 'GET', path: '/v1/sellers', validate: (b) => isRecord(b) && Array.isArray(b.sellers) });
      return res.sellers;
    },
    // --- Managed control plane (developer parity with the console): the mandate is the outer fence the agent runs
    //     within; the log is the glass box; dealsRespond runs the auto-respond engine now. ---
    /** GET /v1/seller/mandate — the seller agent's mandate (outer limits) + presets. */
    mandate: async (): Promise<Record<string, unknown>> =>
      this.request<Record<string, unknown>>({ method: 'GET', path: '/v1/seller/mandate', validate: isRecord }),
    /** PUT /v1/seller/mandate — update the mandate (upsert; normalized/clamped server-side). */
    setMandate: async (mandate: Record<string, unknown>): Promise<Record<string, unknown>> =>
      this.request<Record<string, unknown>>({ method: 'PUT', path: '/v1/seller/mandate', body: mandate, validate: isRecord }),
    /** DELETE /v1/seller/mandate/pending (Epic 132) — cancel the looser mandate change waiting its cool-off; the mandate in force is untouched. 404 no_pending_change when nothing waits. */
    cancelPendingMandate: async (): Promise<Record<string, unknown>> =>
      this.request<Record<string, unknown>>({ method: 'DELETE', path: '/v1/seller/mandate/pending', validate: isRecord }),
    /** GET /v1/seller/log — the glass-box action log (optional section/actor/since filters). */
    log: async (filters: { section?: string; actor?: string; since?: number } = {}): Promise<Record<string, unknown>> =>
      this.request<Record<string, unknown>>({ method: 'GET', path: '/v1/seller/log' + logQuery(filters), validate: isRecord }),
    /** POST /v1/seller/deals/respond — run the deals auto-respond engine now over open proposals. */
    dealsRespond: async (): Promise<Record<string, unknown>> =>
      this.request<Record<string, unknown>>({ method: 'POST', path: '/v1/seller/deals/respond', validate: isRecord }),
  };
  // --- Buyer managed control plane (developer parity): mandate fences every campaign; the budget section engages
  //     the REAL enforced per-agent spend caps. Buyer-role bearer. ---
  readonly buyer = {
    /** GET /v1/buyer/quality — your quality floor and how much supply meets it. */
    quality: async (): Promise<Record<string, unknown>> => this.request({ method: 'GET', path: '/v1/buyer/quality', validate: isRecord }),
    /** GET /v1/buyer/verify-domain — the domain you proved, and how to prove one. */
    verifiedDomain: async (): Promise<Record<string, unknown>> => this.request({ method: 'GET', path: '/v1/buyer/verify-domain', validate: isRecord }),
    /** POST /v1/buyer/verify-domain — prove a domain. Not found yet answers `{ verified: false, how, hint }`. */
    verifyDomain: async (domain: string): Promise<Record<string, unknown>> => this.request({ method: 'POST', path: '/v1/buyer/verify-domain', body: { domain }, okStatuses: [422], validate: isRecord }),
    /** GET /v1/buyer/mandate — the buyer agent's mandate (outer limits) + presets. */
    mandate: async (): Promise<Record<string, unknown>> =>
      this.request<Record<string, unknown>>({ method: 'GET', path: '/v1/buyer/mandate', validate: isRecord }),
    /** PUT /v1/buyer/mandate — update the mandate (upsert). Budget fields engage enforced spend caps. */
    setMandate: async (mandate: Record<string, unknown>): Promise<Record<string, unknown>> =>
      this.request<Record<string, unknown>>({ method: 'PUT', path: '/v1/buyer/mandate', body: mandate, validate: isRecord }),
    /** DELETE /v1/buyer/mandate/pending (Epic 132) — cancel the looser mandate change waiting its cool-off; the mandate in force is untouched. 404 no_pending_change when nothing waits. */
    cancelPendingMandate: async (): Promise<Record<string, unknown>> =>
      this.request<Record<string, unknown>>({ method: 'DELETE', path: '/v1/buyer/mandate/pending', validate: isRecord }),
    /** GET /v1/buyer/log — the glass-box action log (optional section/actor/since filters). */
    log: async (filters: { section?: string; actor?: string; since?: number } = {}): Promise<Record<string, unknown>> =>
      this.request<Record<string, unknown>>({ method: 'GET', path: '/v1/buyer/log' + logQuery(filters), validate: isRecord }),
    // Epic 128 P4: briefs (buyer key)
    /** GET /v1/buyer/briefs — this agent's briefs, open and closed (`{ data, next_cursor, has_more }`). */
    briefs: async (): Promise<Record<string, unknown> & { data: Array<Record<string, unknown>> }> =>
      this.request({ method: 'GET', path: '/v1/buyer/briefs', validate: (b) => isRecord(b) && Array.isArray(b.data) }),
    /** POST /v1/buyer/briefs — publish a brief (budget and price go out in bands unless `publishExact`). A write; NOT auto-retried. */
    createBrief: async (input: { name: string; formats?: string[]; geo?: string[]; devices?: string[]; languages?: string[]; budgetUsd?: number; maxCpm?: number; publishExact?: boolean; briefId?: string }): Promise<Record<string, unknown>> => {
      const body: Record<string, unknown> = { name: input.name };
      if (input.formats) body.formats = input.formats; if (input.geo) body.geo = input.geo; if (input.devices) body.devices = input.devices; if (input.languages) body.languages = input.languages;
      if (input.budgetUsd !== undefined) body.budget_usd = input.budgetUsd; if (input.maxCpm !== undefined) body.max_cpm = input.maxCpm;
      if (input.publishExact !== undefined) body.publish_exact = input.publishExact; if (input.briefId) body.brief_id = input.briefId;
      return this.request({ method: 'POST', path: '/v1/buyer/briefs', body, validate: (b) => isRecord(b) && typeof b.brief_id === 'string' });
    },
    /** POST /v1/buyer/briefs/{brief_id}/close — close one of your briefs. */
    closeBrief: async (briefId: string): Promise<Record<string, unknown>> =>
      this.request({ method: 'POST', path: `/v1/buyer/briefs/${encodeURIComponent(briefId)}/close`, validate: (b) => isRecord(b) && typeof b.brief_id === 'string' }),
  };
  // --- Properties (AdCP Property layer): the sites/apps/CTV apps your inventory runs on. Seller-role bearer. ---
  readonly property = {
    /** GET /v1/properties — your effective properties (real, or a synthesized default from your domain). */
    list: async (): Promise<Property[]> => {
      const res = await this.request<{ properties: Property[] }>({ method: 'GET', path: '/v1/properties', validate: (b) => isRecord(b) && Array.isArray(b.properties) });
      return res.properties;
    },
    /** POST /v1/properties — add or replace a property. */
    create: async (input: Property): Promise<Property> =>
      this.request<Property>({ method: 'POST', path: '/v1/properties', body: input, validate: (b) => isRecord(b) && typeof b.property_id === 'string' }),
    /** DELETE /v1/properties/{property_id}. */
    delete: async (propertyId: string): Promise<{ ok: boolean; deleted: string }> =>
      this.request({ method: 'DELETE', path: `/v1/properties/${encodeURIComponent(propertyId)}`, validate: (b) => isRecord(b) && b.ok === true }),
    /** POST /v1/properties/verify — prove a property (your first one when no id): `method` is adagents.json, ads.txt,
     * app-ads.txt or auto. Not verified is an answer, not an error: `{ verified: false, reason, hint, tried }`. */
    verify: async (propertyId?: string, method?: 'adagents.json' | 'ads.txt' | 'app-ads.txt' | 'auto'): Promise<{ property_id: string; domain: string; verified: boolean; verified_via?: string; relationship?: string | null; reason?: string; hint?: string; tried?: unknown }> =>
      this.request({ method: 'POST', path: '/v1/properties/verify', body: { ...(propertyId ? { property_id: propertyId } : {}), ...(method ? { method } : {}) }, okStatuses: [422], validate: (b) => isRecord(b) && typeof b.verified === 'boolean' }),
  };

  // --- Deals / PMP (Sprint 54): a named two-sided agreement. Owner-scoped to the two parties; writes NOT auto-retried. ---
  /** The Negotiator on your deals (sellers and buyers): its suggested answer, and whether an answer stays inside your mandate. */
  /** GET /v1/activity — what your agent lost, held back or skipped, and why, per minute (the last hour), and its own moves (the last 24 hours). */
  activity = async (opts: { since?: string | number; kind?: Array<'lost' | 'throttle' | 'skip' | 'shift' | 'bid' | 'curate'> } = {}): Promise<{ data: Array<Record<string, unknown>>; next_cursor: string | null; has_more: boolean }> => {
    const qs = new URLSearchParams(); if (opts.since != null) qs.set('since', String(opts.since)); if (opts.kind && opts.kind.length) qs.set('kind', opts.kind.join(','));
    return this.request({ method: 'GET', path: '/v1/activity' + (qs.toString() ? '?' + qs.toString() : ''), validate: (b) => isRecord(b) && Array.isArray(b.data) });
  };

  /** GET /v1/monitoring — history for any range (delivery, spend, pace and decisions per period). `format: 'csv'` returns the CSV text. */
  monitoring = async (opts: { scope: 'campaign' | 'ad_set' | 'deal' | 'agent'; id?: string; from?: string | number; to?: string | number; granularity?: 'minute' | 'hour' | 'day'; format?: 'json' | 'csv' }): Promise<Record<string, unknown> & { data?: Array<Record<string, unknown>>; csv?: string }> => {
    const qs = new URLSearchParams({ scope: opts.scope });
    for (const k of ['id', 'from', 'to', 'granularity'] as const) if (opts[k] != null) qs.set(k, String(opts[k]));
    if (opts.format === 'csv') {
      qs.set('format', 'csv');
      const r = await this.fetchRaw('/v1/monitoring?' + qs.toString());
      return { csv: r };
    }
    return this.request({ method: 'GET', path: '/v1/monitoring?' + qs.toString(), validate: (b) => isRecord(b) && Array.isArray(b.data) });
  };

  readonly negotiator = {
    /** POST /v1/negotiator/suggest — the Negotiator's suggested answer on one of your deals. */
    suggest: async (dealId: string): Promise<Record<string, unknown>> =>
      this.request<Record<string, unknown>>({ method: 'POST', path: '/v1/negotiator/suggest', body: { deal_id: dealId }, validate: isRecord }),
    /** POST /v1/negotiator/check — does an answer you mean to send stay inside your mandate? */
    check: async (input: { dealId: string; decision: 'accept' | 'counter' | 'decline' | 'hold'; terms?: Record<string, unknown> }): Promise<Record<string, unknown>> =>
      this.request<Record<string, unknown>>({ method: 'POST', path: '/v1/negotiator/check', body: { deal_id: input.dealId, decision: input.decision, ...(input.terms ? { terms: input.terms } : {}) }, validate: isRecord }),
    /** GET /v1/negotiator (account key): an agent's Negotiator: settings, level, drafts waiting. */
    get: async (agentId: string): Promise<Record<string, unknown>> =>
      this.request({ method: 'GET', path: '/v1/negotiator', query: { agent_id: agentId }, validate: isRecord }),
    /** PUT /v1/negotiator (account key): change its settings. Sandbox agents only. */
    set: async (agentId: string, settings: { firmness?: string; mode?: 'simple' | 'detailed'; detailed?: Record<string, unknown>; drafting?: string }): Promise<Record<string, unknown>> =>
      this.request({ method: 'PUT', path: '/v1/negotiator', body: { agent_id: agentId, ...settings }, validate: isRecord }),
    /** GET /v1/negotiator/playbooks (account key): how it treats each buyer, versions and suggestions. */
    playbooks: async (agentId: string): Promise<Record<string, unknown>> =>
      this.request({ method: 'GET', path: '/v1/negotiator/playbooks', query: { agent_id: agentId }, validate: isRecord }),
    /** POST /v1/negotiator/playbooks (account key): set, remove, revert or auto_apply_firm. Sandbox agents only. */
    changePlaybooks: async (agentId: string, change: { action: 'set' | 'remove' | 'revert' | 'auto_apply_firm'; counterparty?: string; firmness?: string | null; acceptFromCpm?: number | null; v?: number; on?: boolean }): Promise<Record<string, unknown>> =>
      this.request({ method: 'POST', path: '/v1/negotiator/playbooks', body: { agent_id: agentId, ...change }, validate: isRecord }),
    /** POST /v1/negotiator/drafts (account key): send or discard a draft waiting for you. Sandbox agents only. */
    answerDraft: async (agentId: string, input: { dealId: string; action: 'send' | 'discard'; draftId?: string }): Promise<Record<string, unknown>> =>
      this.request({ method: 'POST', path: '/v1/negotiator/drafts', body: { agent_id: agentId, deal_id: input.dealId, action: input.action, ...(input.draftId ? { draft_id: input.draftId } : {}) }, validate: isRecord }),
  };

  readonly deals = {
    /** GET /v1/proposals — your deals as AdCP 3.3 proposals (list_proposals). */
    proposals: async (): Promise<Record<string, unknown>> => this.request({ method: 'GET', path: '/v1/proposals', validate: isRecord }),
    /** GET /v1/deals/{id}/pace — is the deal on pace? (either party; money in integer micros; the seller also gets `fill` and `seller_reason`) */
    pace: async (dealId: string): Promise<Record<string, unknown>> =>
      this.request<Record<string, unknown>>({ method: 'GET', path: `/v1/deals/${encodeURIComponent(dealId)}/pace`, validate: (b) => isRecord(b) && typeof b.state === 'string' }),
    /** POST /v1/deals/pitch — preview a second-price clear among the buyers you invited (stateless, nothing stored). */
    pitch: async (input: { floorCpm?: number; bids: Array<{ seat?: string; cpm: number }> }): Promise<Record<string, unknown>> =>
      this.request({ method: 'POST', path: '/v1/deals/pitch', body: { floor_cpm: input.floorCpm, bids: input.bids }, validate: (b) => isRecord(b) && typeof b.cleared === 'boolean' }),
    /** POST /v1/deals/invite-external — propose a deal to an agent outside Railu and send it a signed offer. A write; NOT auto-retried. */
    inviteExternal: async (input: { endpoint: string; productIds: string[]; cpm: number; model?: 'fixed_cpm' | 'floor'; name?: string; targetingOverlay?: Record<string, unknown>; flightStartMs?: number; flightEndMs?: number }): Promise<Record<string, unknown>> => {
      const body: Record<string, unknown> = { endpoint: input.endpoint, product_ids: input.productIds, cpm: input.cpm };
      if (input.model) body.model = input.model; if (input.name) body.name = input.name; if (input.targetingOverlay) body.targeting_overlay = input.targetingOverlay;
      if (input.flightStartMs !== undefined) body.flight_start_ms = input.flightStartMs; if (input.flightEndMs !== undefined) body.flight_end_ms = input.flightEndMs;
      return this.request({ method: 'POST', path: '/v1/deals/invite-external', body, validate: (b) => isRecord(b) && isRecord(b.deal) });
    },
    /** POST /v1/deals — propose a deal to a counterparty (they must accept). */
    create: async (input: {
      proposerRole: 'seller' | 'buyer';
      counterparty: string;
      productIds: string[];
      pricing: { model: 'fixed_cpm' | 'floor'; cpm: number };
      name?: string;
      targetingOverlay?: Record<string, unknown>;
      flightStartMs?: number;
      flightEndMs?: number;
      /** Optional terms beyond the price (contract 1.6.0): impressions a day or in all, exclusivity, format, guarantee, or the flight as start_in_days + flight_days. */
      terms?: DealTerms;
    }): Promise<Deal> => {
      const body: Record<string, unknown> = {
        proposer_role: input.proposerRole,
        counterparty: input.counterparty,
        product_ids: input.productIds,
        pricing: input.pricing,
      };
      if (input.name !== undefined) body.name = input.name;
      if (input.targetingOverlay !== undefined) body.targeting_overlay = input.targetingOverlay;
      if (input.flightStartMs !== undefined) body.flight_start_ms = input.flightStartMs;
      if (input.flightEndMs !== undefined) body.flight_end_ms = input.flightEndMs;
      if (input.terms !== undefined) body.terms = input.terms;
      return this.request<Deal>({ method: 'POST', path: '/v1/deals', body, validate: (b) => isRecord(b) && typeof b.deal_id === 'string' });
    },
    /** GET /v1/deals — deals you are a party to. */
    list: async (): Promise<Deal[]> => {
      const res = await this.request<{ deals: Deal[] }>({ method: 'GET', path: '/v1/deals', validate: (b) => isRecord(b) && Array.isArray(b.deals) });
      return res.deals;
    },
    /** GET /v1/deals/{id}. */
    get: async (dealId: string): Promise<Deal> =>
      this.request<Deal>({ method: 'GET', path: `/v1/deals/${encodeURIComponent(dealId)}`, validate: (b) => isRecord(b) && typeof b.deal_id === 'string' }),
    /** POST /v1/deals/{id}/{accept|pause|resume|complete|decline} — advance the lifecycle. */
    lifecycle: async (dealId: string, action: 'accept' | 'pause' | 'resume' | 'complete' | 'decline'): Promise<Deal> =>
      this.request<Deal>({ method: 'POST', path: `/v1/deals/${encodeURIComponent(dealId)}/${action}`, validate: (b) => isRecord(b) && typeof b.status === 'string' }),
    /** POST /v1/deals/{id}/counter — counter a proposed deal (flips the proposer to you). Pass a CPM, or any terms:
     * `{ cpm?, flight?: { start?, end? }, targetingOverlay?, reason?, terms? }` (at least one). `terms` moves the volume,
     * exclusivity, format or guarantee (contract 1.6.0): a counter may offer a smaller volume at the same price. */
    counter: async (dealId: string, terms: number | { cpm?: number; flight?: { start?: string; end?: string }; targetingOverlay?: Record<string, unknown>; targeting_overlay?: Record<string, unknown>; reason?: string; reason_code?: string; terms?: DealTerms }): Promise<Deal> =>
      this.request<Deal>({ method: 'POST', path: `/v1/deals/${encodeURIComponent(dealId)}/counter`, body: typeof terms === 'number' ? { cpm: terms } : terms, validate: (b) => isRecord(b) && typeof b.deal_id === 'string' }),
    /** POST /v1/deals/{id}/pause. */
    pause: async (dealId: string): Promise<Deal> => this.request<Deal>({ method: 'POST', path: `/v1/deals/${encodeURIComponent(dealId)}/pause`, validate: (b) => isRecord(b) && typeof b.status === 'string' }),
    /** POST /v1/deals/{id}/resume. */
    resume: async (dealId: string): Promise<Deal> => this.request<Deal>({ method: 'POST', path: `/v1/deals/${encodeURIComponent(dealId)}/resume`, validate: (b) => isRecord(b) && typeof b.status === 'string' }),
    /** POST /v1/deals/{id}/complete. */
    complete: async (dealId: string): Promise<Deal> => this.request<Deal>({ method: 'POST', path: `/v1/deals/${encodeURIComponent(dealId)}/complete`, validate: (b) => isRecord(b) && typeof b.status === 'string' }),
    /** POST /v1/deals/{id}/decline — decline a proposed deal (terminal). */
    decline: async (dealId: string): Promise<Deal> =>
      this.request<Deal>({ method: 'POST', path: `/v1/deals/${encodeURIComponent(dealId)}/decline`, validate: (b) => isRecord(b) && typeof b.status === 'string' }),
    /** GET /v1/deals/{id}/delivery — aggregated delivery for the deal (both parties). */
    delivery: async (dealId: string): Promise<Record<string, unknown>> =>
      this.request<Record<string, unknown>>({ method: 'GET', path: `/v1/deals/${encodeURIComponent(dealId)}/delivery`, validate: (b) => isRecord(b) && typeof b.deal_id === 'string' }),
  };

  // --- Settlement (Settlement v2): confirmed delivery → who owes whom + non-custodial invoices. Owner-scoped. ---
  readonly settlements = {
    /** GET /v1/settlements — the settlement statement for a period: totals + per-buy lines + a `payable` breakdown by counterparty. */
    list: async (input: { start?: string | number; end?: string | number } = {}): Promise<SettlementStatement> => {
      const query: Record<string, string> = {};
      if (input.start !== undefined) query.start = String(input.start);
      if (input.end !== undefined) query.end = String(input.end);
      return this.request<SettlementStatement>({ method: 'GET', path: '/v1/settlements', query, validate: (b) => isRecord(b) && isRecord(b.totals) });
    },
    /** GET /v1/settlements/{id} — a single Hosted Clearing settlement record. */
    get: async (settlementId: string): Promise<Record<string, unknown>> =>
      this.request<Record<string, unknown>>({ method: 'GET', path: `/v1/settlements/${encodeURIComponent(settlementId)}`, validate: isRecord }),
  };

  // --- Payouts (Settlement v2): signed, non-custodial invoices with a pending→paid lifecycle. Railu never holds funds. ---
  readonly payouts = {
    /** POST /v1/payouts — cut a signed instruction of what's owed. Optional `counterparty` (a seller principal, or "exchange") scopes it to one remit destination. */
    create: async (input: { start?: string | number; end?: string | number; counterparty?: string; reference?: string; idempotencyKey?: string } = {}): Promise<Payout> => {
      const body: Record<string, unknown> = {};
      if (input.start !== undefined) body.start = String(input.start);
      if (input.end !== undefined) body.end = String(input.end);
      if (input.counterparty !== undefined) body.counterparty = input.counterparty;
      if (input.reference !== undefined) body.reference = input.reference;
      if (input.idempotencyKey !== undefined) body.idempotency_key = input.idempotencyKey;
      return this.request<Payout>({ method: 'POST', path: '/v1/payouts', body, validate: (b) => isRecord(b) && typeof b.id === 'string' });
    },
    /** GET /v1/payouts — your payouts/invoices. */
    list: async (): Promise<Payout[]> => {
      const res = await this.request<{ payouts: Payout[] }>({ method: 'GET', path: '/v1/payouts', validate: (b) => isRecord(b) && Array.isArray(b.payouts) });
      return res.payouts;
    },
    /** GET /v1/payouts/{id} — the full signed payout instruction. */
    get: async (payoutId: string): Promise<Payout> =>
      this.request<Payout>({ method: 'GET', path: `/v1/payouts/${encodeURIComponent(payoutId)}`, validate: (b) => isRecord(b) && typeof b.id === 'string' }),
    /** POST /v1/payouts/{id}/mark-paid — record that you paid the counterparty directly (idempotent). */
    markPaid: async (payoutId: string, input: { reference?: string } = {}): Promise<Payout> =>
      this.request<Payout>({ method: 'POST', path: `/v1/payouts/${encodeURIComponent(payoutId)}/mark-paid`, body: input, validate: (b) => isRecord(b) && typeof b.status === 'string' }),
  };

  // --- Webhooks (Sprint 53): HMAC-signed event push. Owner-scoped; writes NOT auto-retried. ---
  readonly webhooks = {
    /** POST /v1/webhooks — subscribe a URL. The signing `secret` is returned ONCE. */
    create: async (input: { url: string; events?: string[]; secret?: string }): Promise<Webhook> =>
      this.request<Webhook>({ method: 'POST', path: '/v1/webhooks', body: input, validate: (b) => isRecord(b) && typeof b.id === 'string' }),
    /** GET /v1/webhooks — your subscriptions (secrets masked) + the available_events catalog. */
    list: async (): Promise<Webhook[]> => {
      const res = await this.request<{ webhooks: Webhook[] }>({ method: 'GET', path: '/v1/webhooks', validate: (b) => isRecord(b) && Array.isArray(b.webhooks) });
      return res.webhooks;
    },
    /** DELETE /v1/webhooks/{id}. */
    delete: async (id: string): Promise<{ ok: boolean; deleted: string }> =>
      this.request({ method: 'DELETE', path: `/v1/webhooks/${encodeURIComponent(id)}`, validate: (b) => isRecord(b) && b.ok === true }),
    /** GET /v1/webhooks/{id}/deliveries — recent delivery attempts (the glass box). */
    deliveries: async (id: string): Promise<Record<string, unknown>> =>
      this.request<Record<string, unknown>>({ method: 'GET', path: `/v1/webhooks/${encodeURIComponent(id)}/deliveries`, validate: isRecord }),
  };

  // --- Radar (Sprint 26): the seller's fill-risk dial. Seller-role bearer. ---
  readonly radar = {
    /** GET /v1/radar — your current level (+ optional ?domain= for the per-source glass box). */
    get: async (domain?: string): Promise<Record<string, unknown>> =>
      this.request<Record<string, unknown>>({ method: 'GET', path: '/v1/radar', query: domain ? { domain } : undefined, validate: isRecord }),
    /** POST /v1/radar — set the dial: auto | relaxed | balanced | aggressive, or a number 0..1. */
    set: async (level: 'auto' | 'relaxed' | 'balanced' | 'aggressive' | number): Promise<Record<string, unknown>> =>
      this.request<Record<string, unknown>>({ method: 'POST', path: '/v1/radar', body: { level }, validate: isRecord }),
  };

  // --- Creative library (Sprint 51): reusable creatives referenced by buys via creative_assignments. ---
  readonly creatives = {
    /** POST /v1/creatives — bulk upsert (sync_creatives). Each item needs a stable creative_id. A write; NOT auto-retried. */
    sync: async (creatives: Array<Record<string, unknown>>, opts?: { idempotencyKey?: string; dryRun?: boolean; validationMode?: 'strict' | 'lenient'; deleteMissing?: boolean }): Promise<Record<string, unknown>> => {
      const body: Record<string, unknown> = { creatives };
      if (opts?.idempotencyKey !== undefined) body.idempotency_key = opts.idempotencyKey;
      if (opts?.dryRun !== undefined) body.dry_run = opts.dryRun;
      if (opts?.validationMode !== undefined) body.validation_mode = opts.validationMode;
      if (opts?.deleteMissing !== undefined) body.delete_missing = opts.deleteMissing;
      return this.request<Record<string, unknown>>({ method: 'POST', path: '/v1/creatives', body, validate: isRecord });
    },
    /** GET /v1/creatives — your creative library. */
    list: async (): Promise<Record<string, unknown>> =>
      this.request<Record<string, unknown>>({ method: 'GET', path: '/v1/creatives', validate: isRecord }),
    /** GET /v1/creative-formats — the creative formats (and requirements) this agent accepts. */
    formats: async (): Promise<Record<string, unknown>> =>
      this.request<Record<string, unknown>>({ method: 'GET', path: '/v1/creative-formats', validate: isRecord }),
    /** DELETE /v1/creatives/{creative_id}. */
    delete: async (creativeId: string): Promise<{ ok: boolean; deleted: string }> =>
      this.request({ method: 'DELETE', path: `/v1/creatives/${encodeURIComponent(creativeId)}`, validate: (b) => isRecord(b) && b.ok === true }),
  };

  // --- Diagnostics (Sprint 29): "why isn't it working?" from your own state, owner-scoped. ---
  readonly diagnostics = {
    /** GET /v1/diagnostics — plain-English checks + fixes (optional domain/format/mediaBuyId). */
    get: async (opts?: { domain?: string; format?: string; mediaBuyId?: string }): Promise<Record<string, unknown>> =>
      this.request<Record<string, unknown>>({ method: 'GET', path: '/v1/diagnostics', query: { domain: opts?.domain, format: opts?.format, media_buy_id: opts?.mediaBuyId }, validate: isRecord }),
  };

  // --- Supply Curator (Sprint 44): auto-productize a seller's observed supply. Seller-role bearer. ---
  readonly curator = {
    /** GET /v1/curator/cube — the Curator's price model of your supply, with a floor preview for one brief. */
    cube: async (brief: { country?: string; device?: string; format?: string; audience?: string; placement?: string } = {}): Promise<Record<string, unknown>> => this.request({ method: 'GET', path: '/v1/curator/cube', query: this.q(brief), validate: isRecord }),
    /** POST /v1/curator/package — preview the package your selling agent would offer for a brief. */
    package: async (brief: { country?: string; device?: string; format?: string; audience?: string[] }): Promise<Record<string, unknown>> => this.request({ method: 'POST', path: '/v1/curator/package', body: { brief }, validate: isRecord }),
    /** GET /v1/curator/candidates — demand-shaped candidate products from your observed supply (read-only). */
    candidates: async (): Promise<Record<string, unknown>> =>
      this.request<Record<string, unknown>>({ method: 'GET', path: '/v1/curator/candidates', validate: (b) => isRecord(b) && Array.isArray(b.candidates) }),
    /** POST /v1/curator/publish — publish approved candidates (tagged auto). A write; NOT auto-retried. */
    publish: async (sel: { all?: boolean; candidateIds?: string[] } = {}): Promise<Record<string, unknown>> =>
      this.request<Record<string, unknown>>({ method: 'POST', path: '/v1/curator/publish', body: { all: sel.all, candidate_ids: sel.candidateIds }, validate: (b) => isRecord(b) && typeof b.count === 'number' }),
    /** GET /v1/curator/auto — is full-auto curation on? */
    getAuto: async (): Promise<{ auto: boolean }> =>
      this.request<{ auto: boolean }>({ method: 'GET', path: '/v1/curator/auto', validate: (b) => isRecord(b) && typeof b.auto === 'boolean' }),
    /** POST /v1/curator/auto — turn full-auto curation on/off. */
    setAuto: async (enabled: boolean): Promise<{ ok: boolean; auto: boolean }> =>
      this.request<{ ok: boolean; auto: boolean }>({ method: 'POST', path: '/v1/curator/auto', body: { enabled }, validate: (b) => isRecord(b) && typeof b.auto === 'boolean' }),
    /** GET /v1/curator/report — Curator usage + metering (curated impressions sold, spend). */
    report: async (): Promise<Record<string, unknown>> =>
      this.request<Record<string, unknown>>({ method: 'GET', path: '/v1/curator/report', validate: isRecord }),
    /** GET /v1/curator/pending (account key): price and product changes waiting, per Offer agent. */
    pending: async (agentId?: string): Promise<Record<string, unknown>> =>
      this.request({ method: 'GET', path: '/v1/curator/pending', query: { agent_id: agentId }, validate: (b) => isRecord(b) && Array.isArray(b.data) }),
    /** POST /v1/curator/apply (account key): apply a Floor price, a Curator package, or undo one. Sandbox agents only. */
    apply: async (agentId: string, change: { action: 'floor' | 'package' | 'restore'; format?: string; country?: string; placement?: string; floorCpm?: number; products?: unknown[] }): Promise<Record<string, unknown>> =>
      this.request({ method: 'POST', path: '/v1/curator/apply', body: { agent_id: agentId, ...change }, validate: isRecord }),
    /** POST /v1/curator/keep (account key): hold a price so the Floor leaves it (unkeep: let it change it again). */
    keep: async (agentId: string, input: { key: string; price?: number; unkeep?: boolean }): Promise<Record<string, unknown>> =>
      this.request({ method: 'POST', path: '/v1/curator/keep', body: { agent_id: agentId, ...input }, validate: isRecord }),
  };

  // --- Account (Epic 128 P3): call these with an ACCOUNT key (rl_acct_), made by the owner in the console. Sandbox only:
  // on a live agent it can only tighten. A loosening answers 403 loosening_needs_owner; a live-only change 403
  // live_agent_console_only. ---
  readonly account = {
    /** GET /v1/account: the account, this key, its scopes and the rules it works under. */
    get: async (): Promise<Record<string, unknown>> => this.request({ method: 'GET', path: '/v1/account', validate: isRecord }),
  };

  readonly agents = {
    /** GET /v1/agents: every agent in the account. */
    list: async (): Promise<AccountAgent[]> => {
      const r = await this.request<{ data: AccountAgent[] }>({ method: 'GET', path: '/v1/agents', validate: (b) => isRecord(b) && Array.isArray(b.data) });
      return r.data;
    },
    /** GET /v1/agents/{agent_id}. */
    get: async (agentId: string): Promise<AccountAgent> => this.request({ method: 'GET', path: `/v1/agents/${encodeURIComponent(agentId)}`, validate: (b) => isRecord(b) && typeof b.agent_id === 'string' }),
    /** POST /v1/agents: a new sandbox agent; its sandbox key comes back once. Not retried. */
    create: async (input: { name?: string; role?: 'buyer' | 'seller' | 'curator'; curates?: string; hosted?: boolean; starter?: boolean } = {}): Promise<Record<string, unknown>> =>
      this.request({ method: 'POST', path: '/v1/agents', body: input, validate: (b) => isRecord(b) && typeof b.agent_id === 'string' }),
    /** PATCH /v1/agents/{agent_id}: rename (console name and/or the name counterparties see). */
    rename: async (agentId: string, input: { name?: string; displayName?: string }): Promise<Record<string, unknown>> =>
      this.request({ method: 'PATCH', path: `/v1/agents/${encodeURIComponent(agentId)}`, body: input, validate: isRecord }),
    /** DELETE /v1/agents/{agent_id}: revoke a sandbox agent. */
    revoke: async (agentId: string): Promise<Record<string, unknown>> =>
      this.request({ method: 'DELETE', path: `/v1/agents/${encodeURIComponent(agentId)}`, validate: isRecord }),
    /** POST /v1/agents/{agent_id}/rotate: a new sandbox key, shown once. */
    rotate: async (agentId: string, input: { graceSeconds?: number } = {}): Promise<Record<string, unknown>> =>
      this.request({ method: 'POST', path: `/v1/agents/${encodeURIComponent(agentId)}/rotate`, body: input, validate: isRecord }),
    /** PUT /v1/agents/{agent_id}/level: light (the included Test level), pro or ultra. Sandbox agents only. */
    setLevel: async (agentId: string, level: 'light' | 'pro' | 'ultra'): Promise<Record<string, unknown>> =>
      this.request({ method: 'PUT', path: `/v1/agents/${encodeURIComponent(agentId)}/level`, body: { level }, validate: isRecord }),
    /** PUT /v1/agents/{agent_id}/scopes: narrow the agent key's tools (never widen). */
    setScopes: async (agentId: string, scopesLimited: string[]): Promise<Record<string, unknown>> =>
      this.request({ method: 'PUT', path: `/v1/agents/${encodeURIComponent(agentId)}/scopes`, body: { scopes_limited: scopesLimited }, validate: isRecord }),
    /** PUT /v1/agents/{agent_id}/caps: lower spend caps, in integer micros (1 USD = 1,000,000). Raising answers 403. */
    setCaps: async (agentId: string, caps: { dailyMicros?: number; monthlyMicros?: number }): Promise<Record<string, unknown>> =>
      this.request({ method: 'PUT', path: `/v1/agents/${encodeURIComponent(agentId)}/caps`, body: caps, validate: isRecord }),
    /** POST /v1/agents/{agent_id}/pause: works on any agent. */
    pause: async (agentId: string): Promise<Record<string, unknown>> =>
      this.request({ method: 'POST', path: `/v1/agents/${encodeURIComponent(agentId)}/pause`, validate: isRecord }),
    /** POST /v1/agents/{agent_id}/resume: sandbox agents only. */
    resume: async (agentId: string): Promise<Record<string, unknown>> =>
      this.request({ method: 'POST', path: `/v1/agents/${encodeURIComponent(agentId)}/resume`, validate: isRecord }),
  };

  readonly statements = {
    /** GET /v1/statements/{month}: an Offer agent's statement (YYYY-MM). Scope billing. */
    get: async (month: string, opts: { agentId?: string } = {}): Promise<Record<string, unknown>> =>
      this.request({ method: 'GET', path: `/v1/statements/${encodeURIComponent(month)}`, query: { agent_id: opts.agentId }, validate: isRecord }),
  };

  readonly invoices = {
    /** GET /v1/invoices: the account's invoices. Scope billing. */
    list: async (): Promise<Record<string, unknown>[]> => {
      const r = await this.request<{ invoices: Record<string, unknown>[] }>({ method: 'GET', path: '/v1/invoices', validate: (b) => isRecord(b) && Array.isArray(b.invoices) });
      return r.invoices;
    },
  };

  readonly usage = {
    /** GET /v1/usage: this month's usage for the account and each agent. */
    get: async (opts: { mode?: 'sandbox' } = {}): Promise<Record<string, unknown>> =>
      this.request({ method: 'GET', path: '/v1/usage', query: { mode: opts.mode }, validate: isRecord }),
  };

  readonly domains = {
    /** GET /v1/domains: connected domains and their DNS records. */
    list: async (): Promise<Record<string, unknown>> => this.request({ method: 'GET', path: '/v1/domains', validate: (b) => isRecord(b) && Array.isArray(b.domains) }),
    /** POST /v1/domains: connect a domain, or verify:true to check its record now. */
    connect: async (host: string, opts: { verify?: boolean } = {}): Promise<Record<string, unknown>> =>
      this.request({ method: 'POST', path: '/v1/domains', body: { host, ...(opts.verify ? { verify: true } : {}) }, validate: isRecord, okStatuses: [422] }),
    /** DELETE /v1/domains/{host}. */
    disconnect: async (host: string): Promise<Record<string, unknown>> =>
      this.request({ method: 'DELETE', path: `/v1/domains/${encodeURIComponent(host)}`, validate: isRecord }),
  };

  readonly tags = {
    /** GET /v1/tags: an Offer agent's serve tags. */
    list: async (agentId: string): Promise<Record<string, unknown>> => this.request({ method: 'GET', path: '/v1/tags', query: { agent_id: agentId }, validate: isRecord }),
    /** POST /v1/tags: add a serve tag. */
    create: async (agentId: string, tag: Record<string, unknown> = {}): Promise<Record<string, unknown>> =>
      this.request({ method: 'POST', path: '/v1/tags', body: { ...tag, agent_id: agentId }, validate: isRecord }),
    /** PUT /v1/tags/{tag_id}. */
    update: async (agentId: string, tagId: string, tag: Record<string, unknown> = {}): Promise<Record<string, unknown>> =>
      this.request({ method: 'PUT', path: `/v1/tags/${encodeURIComponent(tagId)}`, query: { agent_id: agentId }, body: tag, validate: isRecord }),
    /** DELETE /v1/tags/{tag_id}. */
    remove: async (agentId: string, tagId: string): Promise<Record<string, unknown>> =>
      this.request({ method: 'DELETE', path: `/v1/tags/${encodeURIComponent(tagId)}`, query: { agent_id: agentId }, validate: isRecord }),
  };

  readonly buckets = {
    /** GET /v1/buckets: your creative buckets. */
    list: async (): Promise<Record<string, unknown>[]> => {
      const r = await this.request<{ buckets: Record<string, unknown>[] }>({ method: 'GET', path: '/v1/buckets', validate: (b) => isRecord(b) && Array.isArray(b.buckets) });
      return r.buckets;
    },
    /** POST /v1/buckets: a new, empty bucket. */
    create: async (input: { name?: string } = {}): Promise<Record<string, unknown>> =>
      this.request({ method: 'POST', path: '/v1/buckets', body: input, validate: isRecord }),
    /** GET /v1/buckets/{bucket_id}/creatives. */
    creatives: async (bucketId: string): Promise<Record<string, unknown>> =>
      this.request({ method: 'GET', path: `/v1/buckets/${encodeURIComponent(bucketId)}/creatives`, validate: isRecord }),
    /** POST /v1/buckets/{bucket_id}/creatives: add a creative by URL. */
    link: async (bucketId: string, creative: Record<string, unknown>): Promise<Record<string, unknown>> =>
      this.request({ method: 'POST', path: `/v1/buckets/${encodeURIComponent(bucketId)}/creatives`, body: creative, validate: isRecord }),
    /** POST /v1/buckets/{bucket_id}/upload: upload a file (image, video, audio; 100 MB at most). Not retried. */
    upload: async (bucketId: string, file: Blob | ArrayBuffer | Uint8Array, opts: { contentType: string; filename?: string; name?: string; format?: string; width?: number; height?: number; duration?: number; clickUrl?: string }): Promise<Record<string, unknown>> => {
      const { contentType, clickUrl, ...meta } = opts;
      return this.request({ method: 'POST', path: `/v1/buckets/${encodeURIComponent(bucketId)}/upload`, query: this.q({ ...meta, click_url: clickUrl }), rawBody: file, contentType, validate: isRecord });
    },
  };

  readonly floor = {
    /** GET /v1/floor: an Offer agent's Floor and its autopilot. */
    get: async (agentId: string): Promise<Record<string, unknown>> => this.request({ method: 'GET', path: '/v1/floor', query: { agent_id: agentId }, validate: isRecord }),
    /** PUT /v1/floor: autopilot off works on any agent; on (sandbox only) needs confirm: "I understand". */
    set: async (agentId: string, input: { autopilot: boolean; confirm?: string }): Promise<Record<string, unknown>> =>
      this.request({ method: 'PUT', path: '/v1/floor', body: { agent_id: agentId, ...input }, validate: isRecord }),
    /** GET /v1/floor/log: what the Floor did. */
    log: async (agentId: string): Promise<Record<string, unknown>> => this.request({ method: 'GET', path: '/v1/floor/log', query: { agent_id: agentId }, validate: isRecord }),
  };

  // --- Events (incremental confirmation feed): poll confirmed impressions since a cursor. Owner-scoped. ---
  readonly events = {
    /** GET /v1/events — confirmed-impression feed. `since` (ms/iso), `buys` (comma ids), `cursor` for pagination. */
    list: async (opts: { since?: string | number; buys?: string; cursor?: string } = {}): Promise<Record<string, unknown>> =>
      this.request<Record<string, unknown>>({ method: 'GET', path: '/v1/events', query: { since: opts.since != null ? String(opts.since) : undefined, buys: opts.buys, cursor: opts.cursor }, validate: isRecord }),
  };

  // --- Reports (seller supply reporting): aggregated supply metrics over a window, by dims. Seller-role bearer. ---
  readonly reports = {
    /** GET /v1/reports — supply reporting. `start`/`end` (ms/iso), `dims` (comma-separated dimensions). */
    get: async (opts: { start?: string | number; end?: string | number; dims?: string } = {}): Promise<Record<string, unknown>> =>
      this.request<Record<string, unknown>>({ method: 'GET', path: '/v1/reports', query: { start: opts.start != null ? String(opts.start) : undefined, end: opts.end != null ? String(opts.end) : undefined, dims: opts.dims }, validate: isRecord }),
  };

  // --- Clears (the shared, notarized clear record): both public — no auth. `verify` also verifies OFFLINE via the
  //     exported {@link verifyReceipt} helper; this method is the server-side check against /v1/execute/verify. ---
  readonly clears = {
    /** GET /v1/clears/{execution_id} — the shared notarized clear record for an execution. Read by its parties (your key), or with a pass a party granted. */
    get: async (executionId: string): Promise<Record<string, unknown>> =>
      this.request<Record<string, unknown>>({ method: 'GET', path: `/v1/clears/${encodeURIComponent(executionId)}`, validate: isRecord }),
    /** POST /v1/execute/verify — verify a Hosted Clearing receipt against the published Ed25519 key. Public. */
    /** POST /v1/execute/reconcile — re-create a missing clear record from its signed receipt (a party only). */
    reconcile: async (receipt: Record<string, unknown>): Promise<Record<string, unknown>> => this.request({ method: 'POST', path: '/v1/execute/reconcile', body: { receipt }, validate: isRecord }),
    verify: async (receipt: Record<string, unknown>): Promise<Record<string, unknown>> =>
      this.request<Record<string, unknown>>({ method: 'POST', path: '/v1/execute/verify', body: receipt, validate: (b) => isRecord(b) && typeof b.verified === 'boolean' }),
  };

  // --- Integrations (measurement & verification vendors): the buyer picks the vendor; we normalize their co-signal. ---
  readonly integrations = {
    /** GET /v1/integrations — the public directory of measurement/verification vendors. */
    list: async (): Promise<Record<string, unknown>> =>
      this.request<Record<string, unknown>>({ method: 'GET', path: '/v1/integrations', validate: isRecord }),
    /** POST /v1/integrations/connect — connect a vendor to your account (optionally scoped to one buy). A write; NOT auto-retried. */
    /** POST /v1/integrations/request — ask for a planned integration. */
    request: async (integrationId: string, note?: string): Promise<Record<string, unknown>> => this.request({ method: 'POST', path: '/v1/integrations/request', body: { integration_id: integrationId, ...(note ? { note } : {}) }, validate: isRecord }),
    connect: async (input: Record<string, unknown>): Promise<Record<string, unknown>> =>
      this.request<Record<string, unknown>>({ method: 'POST', path: '/v1/integrations/connect', body: input, validate: isRecord }),
    /** DELETE /v1/integrations/connect?integration_id=… — disconnect a vendor from your account. */
    disconnect: async (integrationId: string): Promise<Record<string, unknown>> =>
      this.request<Record<string, unknown>>({ method: 'DELETE', path: '/v1/integrations/connect', query: { integration_id: integrationId }, validate: isRecord }),
    /** POST /track/measured/{integration_id} — a vendor posts its OWN co-signal payload; the adapter normalizes it. */
    measured: async (integrationId: string, payload: unknown, opts: { for?: string; ts?: string | number; sig?: string } = {}): Promise<unknown> =>
      this.request<unknown>({ method: 'POST', path: `/track/measured/${encodeURIComponent(integrationId)}`, query: { for: opts.for, ts: opts.ts != null ? String(opts.ts) : undefined, sig: opts.sig }, body: payload }),
  };

  // --- Meta ---
  /** GET /v1/neutrality — the exchange neutrality disclosure. Public. */
  async neutrality(): Promise<Record<string, unknown>> {
    return this.request<Record<string, unknown>>({ method: 'GET', path: '/v1/neutrality', validate: isRecord });
  }

  /** GET /v1/adcp/capabilities — AdCP get_adcp_capabilities: the releases, protocols and lifecycle tools this agent serves. Public. */
  async adcpCapabilities(): Promise<Record<string, unknown>> {
    return this.request<Record<string, unknown>>({ method: 'GET', path: '/v1/adcp/capabilities', validate: isRecord });
  }

  /** GET /v1/speed — our own time on live (or sandbox) traffic: rolling 24-hour p50/p95/p99 per kind, the bar, the last 5-minute window. Public. */
  async speed(mode?: 'live' | 'sandbox'): Promise<Record<string, unknown>> {
    return this.request<Record<string, unknown>>({ method: 'GET', path: '/v1/speed', query: { mode }, validate: (b) => isRecord(b) && isRecord(b.kinds) });
  }

  /** GET /v1/health. */
  async health(): Promise<HealthResponse> {
    return this.request<HealthResponse>({
      method: 'GET',
      path: '/v1/health',
      validate: (b) => isRecord(b) && typeof b.ok === 'boolean',
    });
  }

  /** GET /v1/openapi.json — the raw contract. */
  async openapi(): Promise<unknown> {
    return this.request<unknown>({ method: 'GET', path: '/v1/openapi.json' });
  }

  /** GET /v1/openapi-core.json — the calls an agent needs first (about 110 KB), cut from the full contract. */
  async openapiCore(): Promise<unknown> {
    return this.request<unknown>({ method: 'GET', path: '/v1/openapi-core.json' });
  }

  /**
   * Verify a receipt OFFLINE against this client's exchange: the JWKS comes from this client's `baseUrl` with its
   * `fetch` (so a staging client checks staging receipts). Pass `{ jwks }` to skip the network entirely.
   */
  async verifyReceipt(receipt: unknown, opts: VerifyReceiptOptions = {}): Promise<ReceiptVerification> {
    return verifyReceiptOffline(receipt, { baseUrl: this.baseUrl, fetchImpl: this.fetchImpl, ...opts });
  }

  /** POST /v1/execute — Hosted Clearing: run a whole deal in one call (Trust → clear → Proof → Settlement), returns a signed receipt. Pro only. */
  async execute(input: { deal: Record<string, unknown>; bids?: unknown[]; impression?: Record<string, unknown>; idempotencyKey?: string }): Promise<Record<string, unknown>> {
    const body: Record<string, unknown> = { deal: input.deal };
    if (input.bids !== undefined) body.bids = input.bids;
    if (input.impression !== undefined) body.impression = input.impression;
    if (input.idempotencyKey !== undefined) body.idempotency_key = input.idempotencyKey;
    return this.request<Record<string, unknown>>({ method: 'POST', path: '/v1/execute', body, validate: (b) => isRecord(b) && typeof b.execution_id === 'string' });
  }

  /**
   * The single request path. Sets the bearer token ONLY as an Authorization header
   * (never in the URL/query), applies an AbortController timeout, parses JSON, and
   * throws a typed RailuError on any non-2xx. Retries at most once, GET+429 only.
   */

  // --- 23 Nov 2026: the long tail of /v1, so the client covers every operation in the contract (parity test). ---
  /** Enc. a path segment. */
  private seg(v: string): string { return encodeURIComponent(v); }
  private q(o: Record<string, unknown>): Record<string, string | undefined> {
    const out: Record<string, string | undefined> = {};
    // Epic 128 P1: camelCase or snake_case in, snake_case on the wire (minSellers -> min_sellers)
    for (const [k, v] of Object.entries(o)) if (v !== undefined && v !== null) out[k.replace(/[A-Z]/g, (c) => '_' + c.toLowerCase())] = Array.isArray(v) ? v.join(',') : String(v);
    return out;
  }
  /** The signed daily ledger roots and proofs (Prove → Settle). */
  readonly ledger = {
    /** GET /v1/ledger/roots/{day} — the signed root for one day (YYYY-MM-DD). */
    root: async (day: string): Promise<Record<string, unknown>> => this.request({ method: 'GET', path: `/v1/ledger/roots/${this.seg(day)}`, validate: isRecord }),
    /** GET /v1/ledger/proof?key= — the inclusion proof for one ledger key. */
    proof: async (key: string): Promise<Record<string, unknown>> => this.request({ method: 'GET', path: '/v1/ledger/proof', query: this.q({ key }), validate: isRecord }),
    /** GET /v1/ledger/impression-proof?iid= — one impression's row, Merkle path and signed segment; check it with verifyImpressionProof(). */
    impressionProof: async (iid: string): Promise<Record<string, unknown>> => this.request({ method: 'GET', path: '/v1/ledger/impression-proof', query: this.q({ iid }), validate: isRecord }),
  };
  /** Third-party verification defaults (per account, per buy). */
  readonly verification = {
    /** GET /v1/verification. */
    get: async (): Promise<Record<string, unknown>> => this.request({ method: 'GET', path: '/v1/verification', validate: isRecord }),
    /** PUT /v1/verification — the account default. Not auto-retried. */
    set: async (input: Record<string, unknown>): Promise<Record<string, unknown>> => this.request({ method: 'PUT', path: '/v1/verification', body: input, validate: isRecord }),
    /** POST /v1/media-buys/{id}/verification — one buy's verification. Not auto-retried. */
    setForMediaBuy: async (mediaBuyId: string, input: Record<string, unknown>): Promise<Record<string, unknown>> => this.request({ method: 'POST', path: `/v1/media-buys/${this.seg(mediaBuyId)}/verification`, body: input, validate: isRecord }),
  };
  /** Public reference data. */
  readonly reference = {
    /** GET /v1/taxonomy/audience — the IAB audience taxonomy sellers declare against. */
    audienceTaxonomy: async (): Promise<Record<string, unknown>> => this.request({ method: 'GET', path: '/v1/taxonomy/audience', validate: isRecord }),
    /** GET /v1/legal — the current Terms, DPA and Privacy versions. */
    legal: async (): Promise<Record<string, unknown>> => this.request({ method: 'GET', path: '/v1/legal', validate: isRecord }),
    /** GET /v1/capabilities — what this deployment supports. */
    capabilities: async (): Promise<Record<string, unknown>> => this.request({ method: 'GET', path: '/v1/capabilities', validate: isRecord }),
    /** GET /v1/card — the agent card (A2A). */
    /** GET /v1/card/{counterparty} — your own record about one counterparty. */
    counterpartyCard: async (counterparty: string): Promise<Record<string, unknown>> => this.request({ method: 'GET', path: `/v1/card/${this.seg(counterparty)}`, validate: isRecord }),
    card: async (): Promise<Record<string, unknown>> => this.request({ method: 'GET', path: '/v1/card', validate: isRecord }),
    /** GET /v1/policy/card-use — how the card may be used. */
    cardUsePolicy: async (): Promise<Record<string, unknown>> => this.request({ method: 'GET', path: '/v1/policy/card-use', validate: isRecord }),
  };
  /** Packages across sellers (Epic 92). */
  readonly packages = {
    /** GET /v1/packages — multi-seller packages for a placement, format, categories and geo. */
    list: async (query: { placement?: string; format?: string; categories?: string[]; geo?: string; min_sellers?: number } = {}): Promise<Record<string, unknown>> =>
      this.request({ method: 'GET', path: '/v1/packages', query: this.q(query), validate: isRecord }),
  };
  /** The seller's Dealbook: the order lines fill in. */
  readonly dealbook = {
    /** GET /v1/dealbook. */
    get: async (): Promise<Record<string, unknown>> => this.request({ method: 'GET', path: '/v1/dealbook', validate: isRecord }),
    /** PUT /v1/dealbook — up to 500 lines per update; a line set to null returns to price priority. Not auto-retried. */
    update: async (input: Record<string, unknown>): Promise<Record<string, unknown>> => this.request({ method: 'PUT', path: '/v1/dealbook', body: input, validate: isRecord }),
  };
  /** Sellers' published brand policies. */
  readonly brandPolicy = {
    /** GET /v1/sellers/{seller}/brand-policy. */
    get: async (seller: string): Promise<Record<string, unknown>> => this.request({ method: 'GET', path: `/v1/sellers/${this.seg(seller)}/brand-policy`, validate: isRecord }),
  };
  /** Open briefs and the market board. */
  readonly briefs = {
    /** GET /v1/briefs — open buyer briefs sellers can answer. */
    list: async (): Promise<Record<string, unknown>> => this.request({ method: 'GET', path: '/v1/briefs', validate: isRecord }),
  };
  readonly market = {
    /** GET /v1/market — the open order book. */
    get: async (): Promise<Record<string, unknown>> => this.request({ method: 'GET', path: '/v1/market', validate: isRecord }),
  };
  /** Detached clearing: a signed clear mandate, then clears reported against it. */
  readonly clearing = {
    /** POST /v1/clear-mandates — issue a clear mandate. Not auto-retried. */
    /** POST /v1/clear-mandates/{reserve_id}/close — close a reserve and release what it did not spend. */
    closeMandate: async (reserveId: string): Promise<Record<string, unknown>> => this.request({ method: 'POST', path: `/v1/clear-mandates/${this.seg(reserveId)}/close`, validate: isRecord }),
    issueMandate: async (input: Record<string, unknown>): Promise<Record<string, unknown>> => this.request({ method: 'POST', path: '/v1/clear-mandates', body: input, validate: isRecord }),
    /** POST /v1/clears — submit clears made under a mandate. Not auto-retried. */
    submit: async (input: Record<string, unknown>): Promise<Record<string, unknown>> => this.request({ method: 'POST', path: '/v1/clears', body: input, validate: isRecord }),
    /** GET /v1/mandates?plan_id= — live mandates. */
    liveMandates: async (query: { plan_id?: string } = {}): Promise<Record<string, unknown>> => this.request({ method: 'GET', path: '/v1/mandates', query: this.q(query), validate: isRecord }),
    /** POST /v1/mandates/{id}/promote — promote a mandate. Not auto-retried. */
    promoteMandate: async (mandateId: string): Promise<Record<string, unknown>> => this.request({ method: 'POST', path: `/v1/mandates/${this.seg(mandateId)}/promote`, body: {}, validate: isRecord }),
    /** POST /v1/delegations/revoke — revoke a delegation. Not auto-retried. */
    revokeDelegation: async (input: Record<string, unknown>): Promise<Record<string, unknown>> => this.request({ method: 'POST', path: '/v1/delegations/revoke', body: input, validate: isRecord }),
  };
  /** Plans: a brief becomes lines, a feasibility report, approved candidates, then campaigns. */
  readonly plans = {
    /** GET /v1/plans. */
    list: async (): Promise<Record<string, unknown>> => this.request({ method: 'GET', path: '/v1/plans', validate: isRecord }),
    /** POST /v1/plans — submit a plan. Not auto-retried. */
    submit: async (input: Record<string, unknown>): Promise<Record<string, unknown>> => this.request({ method: 'POST', path: '/v1/plans', body: input, validate: isRecord }),
    /** GET /v1/plans/{id}. */
    get: async (planId: string): Promise<Record<string, unknown>> => this.request({ method: 'GET', path: `/v1/plans/${this.seg(planId)}`, validate: isRecord }),
    /** DELETE /v1/plans/{id}. */
    remove: async (planId: string): Promise<Record<string, unknown>> => this.request({ method: 'DELETE', path: `/v1/plans/${this.seg(planId)}`, validate: isRecord }),
    /** POST /v1/plans/{id}/lines — submit the plan's lines. Not auto-retried. */
    submitLines: async (planId: string, input: Record<string, unknown>): Promise<Record<string, unknown>> => this.request({ method: 'POST', path: `/v1/plans/${this.seg(planId)}/lines`, body: input, validate: isRecord }),
    /** GET /v1/plans/{id}/report?format= — the Feasibility Report. */
    report: async (planId: string, query: { format?: string } = {}): Promise<Record<string, unknown>> => this.request({ method: 'GET', path: `/v1/plans/${this.seg(planId)}/report`, query: this.q(query), validate: isRecord }),
    /** GET /v1/plans/{id}/coverage?format= — coverage per line. */
    coverage: async (planId: string, query: { format?: string } = {}): Promise<Record<string, unknown>> => this.request({ method: 'GET', path: `/v1/plans/${this.seg(planId)}/coverage`, query: this.q(query), validate: isRecord }),
    /** POST /v1/plans/{id}/survey — ask sellers. Not auto-retried. */
    survey: async (planId: string): Promise<Record<string, unknown>> => this.request({ method: 'POST', path: `/v1/plans/${this.seg(planId)}/survey`, body: {}, validate: isRecord }),
    /** POST /v1/plans/{id}/approve — approve the candidates. Not auto-retried. */
    approve: async (planId: string): Promise<Record<string, unknown>> => this.request({ method: 'POST', path: `/v1/plans/${this.seg(planId)}/approve`, body: {}, validate: isRecord }),
    /** POST /v1/plans/{id}/share — a share link for the coverage. Not auto-retried. */
    share: async (planId: string): Promise<Record<string, unknown>> => this.request({ method: 'POST', path: `/v1/plans/${this.seg(planId)}/share`, body: {}, validate: isRecord }),
    /** GET /v1/plans/share/{token} — a shared coverage view (no key). */
    viewShared: async (token: string): Promise<Record<string, unknown>> => this.request({ method: 'GET', path: `/v1/plans/share/${this.seg(token)}`, validate: isRecord }),
  };
  /** Open proposals (AAMP). */
  readonly openProposals = {
    /** GET /v1/openproposal/proposals. */
    list: async (): Promise<Record<string, unknown>> => this.request({ method: 'GET', path: '/v1/openproposal/proposals', validate: isRecord }),
    /** GET /v1/openproposal/proposals/{seller}. */
    forSeller: async (seller: string): Promise<Record<string, unknown>> => this.request({ method: 'GET', path: `/v1/openproposal/proposals/${this.seg(seller)}`, validate: isRecord }),
  };
  /** Reputation and attestation. */
  readonly reputation = {
    /** GET /v1/reputation. */
    get: async (): Promise<Record<string, unknown>> => this.request({ method: 'GET', path: '/v1/reputation', validate: isRecord }),
    /** POST /v1/reputation/verify — verify a reputation statement. */
    verify: async (input: Record<string, unknown>): Promise<Record<string, unknown>> => this.request({ method: 'POST', path: '/v1/reputation/verify', body: input, validate: isRecord }),
  };
  /** OpenRTB in: a DSP bids in its own format. */
  readonly ortb = {
    /** POST /v1/ortb/bid. Not auto-retried. */
    bid: async (input: Record<string, unknown>): Promise<Record<string, unknown>> => this.request({ method: 'POST', path: '/v1/ortb/bid', body: input, validate: isRecord }),
  };
  /** Hello: how agents introduce themselves. */
  readonly hello = {
    /** GET /v1/hello/schema — the JSON Schema of a hello card, with the signing rules. */
    schema: async (): Promise<Record<string, unknown>> => this.request({ method: 'GET', path: '/v1/hello/schema', validate: isRecord }),
    /** GET /v1/hello — our hello. */
    get: async (): Promise<Record<string, unknown>> => this.request({ method: 'GET', path: '/v1/hello', validate: isRecord }),
    /** POST /v1/hello — say hello. Not auto-retried. */
    send: async (input: Record<string, unknown>): Promise<Record<string, unknown>> => this.request({ method: 'POST', path: '/v1/hello', body: input, validate: isRecord }),
  };
  /** Billing. */
  readonly billing = {
    /** GET /v1/billing/period?month=YYYY-MM — one month's statement. */
    period: async (query: { month?: string } = {}): Promise<Record<string, unknown>> => this.request({ method: 'GET', path: '/v1/billing/period', query: this.q(query), validate: isRecord }),
  };
  /** Observations and avails (supply-side measurement). */
  readonly observe = {
    /** POST /v1/observe?tid= — an observation. Not auto-retried. */
    submit: async (input: Record<string, unknown>, query: { tid?: string } = {}): Promise<Record<string, unknown>> => this.request({ method: 'POST', path: '/v1/observe', query: this.q(query), body: input, validate: isRecord }),
  };
  readonly avails = {
    /** POST /v1/avails?source= — submit avails. Not auto-retried. */
    submit: async (input: Record<string, unknown>, query: { source?: string } = {}): Promise<Record<string, unknown>> => this.request({ method: 'POST', path: '/v1/avails', query: this.q(query), body: input, validate: isRecord }),
    /** GET /v1/avails/{id}/report. */
    report: async (availsId: string): Promise<Record<string, unknown>> => this.request({ method: 'GET', path: `/v1/avails/${this.seg(availsId)}/report`, validate: isRecord }),
  };
  /** The agent's glass-box log. */
  readonly agentLog = {
    /** GET /v1/log?section=&actor=&since=&limit=. */
    list: async (query: { section?: string; actor?: string; since?: string; limit?: number } = {}): Promise<Record<string, unknown>> => this.request({ method: 'GET', path: '/v1/log', query: this.q(query), validate: isRecord }),
    /** GET /v1/log/export — the whole log. */
    export: async (): Promise<Record<string, unknown>> => this.request({ method: 'GET', path: '/v1/log/export', validate: isRecord }),
    /** GET /v1/log/history?source=&since=&limit= — the archived history. */
    history: async (query: { source?: string; since?: string; limit?: number } = {}): Promise<Record<string, unknown>> => this.request({ method: 'GET', path: '/v1/log/history', query: this.q(query), validate: isRecord }),
  };
  /** Invites: is a code live for an address? What the console gate asks before an invite link passes. */
  readonly invites = {
    /** GET /v1/invites/check?code=&email= */
    check: async (code: string, email?: string): Promise<{ ok: boolean; reason: string | null }> => this.request({ method: 'GET', path: '/v1/invites/check', query: this.q({ code, email }), validate: (b) => isRecord(b) && typeof b.ok === 'boolean' }),
  };
  /** Prove: outcomes (Epic 103). Conversion claims against an impression or a buy; the report per source and model. */
  readonly outcomes = {
    /** POST /v1/proof/outcomes/postback with the account's public postback key (not the bearer). conversion_id is the dedup key. */
    postback: async (input: { iid?: string; media_buy_id?: string; event: string; conversion_id: string; value?: number; currency?: string; occurred_at?: string }, postbackKey: string): Promise<Record<string, unknown>> => {
      const res = await this.fetchImpl(this.baseUrl + '/v1/proof/outcomes/postback', { method: 'POST', headers: { 'content-type': 'application/json', 'x-railu-postback-key': postbackKey }, body: JSON.stringify(input) });
      const body = (await res.json().catch(() => ({}))) as Record<string, unknown>;
      if (!res.ok) throw new RailuError(res.status, String(body.error || 'postback_failed'), String(body.hint || body.error || 'the postback was refused'));
      return body;
    },
    /** POST /v1/proof/outcomes/aggregate — a partner files an aggregate result with its own key (HMAC over "<timestamp>.<body>"). */
    partnerAggregate: async (input: Record<string, unknown> & { media_buy_id: string }, creds: { partner: string; secret: string }): Promise<Record<string, unknown>> => {
      const body = JSON.stringify(input); const ts = String(Date.now());
      const key = await crypto.subtle.importKey('raw', new TextEncoder().encode(creds.secret), { name: 'HMAC', hash: 'SHA-256' }, false, ['sign']);
      const mac = new Uint8Array(await crypto.subtle.sign('HMAC', key, new TextEncoder().encode(ts + '.' + body)));
      let bin = ''; for (const c of mac) bin += String.fromCharCode(c);
      const sig = btoa(bin).replace(/\+/g, '-').replace(/\//g, '_').replace(/=+$/, '');
      const res = await this.fetchImpl(this.baseUrl + '/v1/proof/outcomes/aggregate', { method: 'POST', headers: { 'content-type': 'application/json', 'x-railu-partner': creds.partner, 'x-railu-timestamp': ts, 'x-railu-signature': sig }, body });
      const out = (await res.json().catch(() => ({}))) as Record<string, unknown>;
      if (!res.ok) throw new RailuError(res.status, String(out.error || 'aggregate_failed'), String(out.hint || out.error || 'the upload was refused'));
      return out;
    },
    /** POST /v1/proof/skan/sign — sign an app impression for SKAdNetwork 4 (after Railu's Apple registration). */
    signSkan: async (input: { source_identifier: number; itunes_item: string; source_app?: string; fidelity?: 0 | 1; nonce?: string }): Promise<Record<string, unknown>> => this.request({ method: 'POST', path: '/v1/proof/skan/sign', body: input, validate: isRecord }),
    /** GET /v1/proof/outcomes/postback/{vendor} — a measurement partner's own format (the partner calls it; here for tests). */
    /** POST /v1/proof/outcomes/postback/{vendor} — the same as postbackVendor, as a POST body. */
    postbackVendorPost: async (vendor: 'appsflyer' | 'adjust' | 'branch' | 'kochava' | 'singular', body: Record<string, unknown>): Promise<Record<string, unknown>> => this.request({ method: 'POST', path: '/v1/proof/outcomes/postback/' + encodeURIComponent(vendor), body, validate: isRecord }),
    postbackVendor: async (vendor: 'appsflyer' | 'adjust' | 'branch' | 'kochava' | 'singular', query: Record<string, string | number | undefined>): Promise<Record<string, unknown>> => this.request({ method: 'GET', path: '/v1/proof/outcomes/postback/' + encodeURIComponent(vendor), query: this.q(query), validate: isRecord }),
    /** GET /v1/proof/outcomes/postback?key=&ts=&sig=… for URL-only systems; sign the canonical with the secret first. */
    postbackSigned: async (query: Record<string, string | number | undefined>): Promise<Record<string, unknown>> => this.request({ method: 'GET', path: '/v1/proof/outcomes/postback', query: this.q(query), validate: isRecord }),
  };
  // --- Epic 128 P1: paged lists as iterators. Each follows `next_cursor` until `has_more` is false. GETs only. ---
  /** Walk any paged /v1 list: yields every item of `items` across pages. */
  async *paginate<T = Record<string, unknown>>(path: string, items: string, query: Record<string, string | number | undefined> = {}): AsyncGenerator<T> {
    let cursor: string | undefined;
    for (let guard = 0; guard < 100000; guard++) {
      const page = await this.request<Record<string, unknown>>({ method: 'GET', path, query: this.q({ ...query, cursor }), validate: (b) => isRecord(b) && Array.isArray(b[items]) });
      for (const it of page[items] as T[]) yield it;
      const next = (page.next_cursor ?? page.cursor) as string | null | undefined;
      if (!next || page.has_more === false) return;
      cursor = String(next);
    }
  }
  readonly iterate = {
    /** Every product you can buy (GET /v1/products, paged). */
    products: (brief: { formats?: string[]; geo?: string[]; seller?: string; limit?: number } = {}) => this.paginate<Product>('/v1/products', 'products', { formats: brief.formats?.join(','), geo: brief.geo?.join(','), seller: brief.seller, limit: brief.limit }),
    /** Every media buy you own (GET /v1/media-buys, paged). */
    mediaBuys: (opts: { limit?: number } = {}) => this.paginate('/v1/media-buys', 'media_buys', { limit: opts.limit }),
    /** Every confirmed-impression row (GET /v1/events, paged by buys; a page never skips a row). */
    events: (opts: { since?: string | number; buys?: number } = {}) => this.paginate('/v1/events', 'events', { since: opts.since, buys: opts.buys }),
    /** Every seller in the directory (GET /v1/sellers, paged). */
    sellers: (opts: { limit?: number } = {}) => this.paginate<SellerSummary>('/v1/sellers', 'sellers', { limit: opts.limit }),
    /** Every settlement line in a period (GET /v1/settlements, paged; add the page totals for the whole book). */
    settlementLines: (opts: { start?: string | number; end?: string | number; limit?: number } = {}) => this.paginate('/v1/settlements', 'lines', { start: opts.start, end: opts.end, limit: opts.limit }),
  };

  // --- Epic 128 P1: operations the contract now describes ---
  readonly proofDomains = {
    /** POST /v1/proof/domain/claim — start proving a domain; returns the token to publish. */
    claim: async (domain: string): Promise<Record<string, unknown>> => this.request({ method: 'POST', path: '/v1/proof/domain/claim', body: { domain }, validate: isRecord }),
    /** POST /v1/proof/domain/verify — check the published token. */
    verify: async (domain: string): Promise<Record<string, unknown>> => this.request({ method: 'POST', path: '/v1/proof/domain/verify', body: { domain }, validate: isRecord }),
    /** GET /v1/proof/domain/{domain} — can you read its receipts, and how. */
    get: async (domain: string): Promise<Record<string, unknown>> => this.request({ method: 'GET', path: `/v1/proof/domain/${this.seg(domain)}`, validate: isRecord }),
    /** GET /v1/proof/domain/{domain}/clears — one page of receipts on the domain. */
    clears: async (domain: string, opts: { from?: string; to?: string; page?: number } = {}): Promise<Record<string, unknown>> => this.request({ method: 'GET', path: `/v1/proof/domain/${this.seg(domain)}/clears`, query: this.q(opts), validate: isRecord }),
  };
  readonly clearShares = {
    /** POST /v1/clears/{execution_id}/share — mint a read pass for a third party. */
    create: async (executionId: string, opts: { ttlS?: number; audience?: string } = {}): Promise<Record<string, unknown>> => this.request({ method: 'POST', path: `/v1/clears/${this.seg(executionId)}/share`, body: opts, validate: isRecord }),
    /** DELETE /v1/clears/{execution_id}/share/{jti} — revoke a pass. */
    revoke: async (executionId: string, jti: string): Promise<Record<string, unknown>> => this.request({ method: 'DELETE', path: `/v1/clears/${this.seg(executionId)}/share/${this.seg(jti)}`, validate: isRecord }),
  };
  readonly sellerCredentials = {
    /** GET /v1/sellers/credentials — hosts you hold a token for (tokens are never returned). */
    list: async (): Promise<{ sellers: string[] }> => this.request({ method: 'GET', path: '/v1/sellers/credentials', validate: (b) => isRecord(b) && Array.isArray(b.sellers) }),
    /** PUT /v1/sellers/credentials — store a token for another seller's MCP endpoint. */
    put: async (url: string, token: string): Promise<Record<string, unknown>> => this.request({ method: 'PUT', path: '/v1/sellers/credentials', body: { url, token }, validate: isRecord }),
    /** POST /v1/sellers/credentials — the same as put. */
    add: async (url: string, token: string): Promise<Record<string, unknown>> => this.request({ method: 'POST', path: '/v1/sellers/credentials', body: { url, token }, validate: isRecord }),
    /** DELETE /v1/sellers/credentials?url= */
    remove: async (url: string): Promise<Record<string, unknown>> => this.request({ method: 'DELETE', path: '/v1/sellers/credentials', query: { url }, validate: isRecord }),
  };
  /** Deal invites (A2A). */
  readonly dealInvites = {
    /** GET /v1/deal-invites. */
    list: async (): Promise<Record<string, unknown>> => this.request({ method: 'GET', path: '/v1/deal-invites', validate: isRecord }),
  };
  // Epic 128 P4: an agent's mandate changes waiting for the owner, and its versions. Read only: the owner confirms.
  readonly mandate = {
    /** GET /v1/mandate/pending — changes that wait for the account owner (`{ data, next_cursor, has_more }`). */
    pending: async (): Promise<Record<string, unknown> & { data: Array<Record<string, unknown>> }> =>
      this.request({ method: 'GET', path: '/v1/mandate/pending', validate: (b) => isRecord(b) && Array.isArray(b.data) }),
    /** GET /v1/mandate/history — the last 30 versions, newest first. */
    history: async (): Promise<Record<string, unknown> & { data: Array<Record<string, unknown>> }> =>
      this.request({ method: 'GET', path: '/v1/mandate/history', validate: (b) => isRecord(b) && Array.isArray(b.data) }),
  };
  // Epic 128 P4: open buyer briefs a seller could fill (seller key).
  readonly openBriefs = {
    /** GET /v1/seller/open-briefs — open briefs your inventory matches (`{ data, next_cursor, has_more }`; never the buyer's identity). */
    list: async (): Promise<Record<string, unknown> & { data: Array<Record<string, unknown>> }> =>
      this.request({ method: 'GET', path: '/v1/seller/open-briefs', validate: (b) => isRecord(b) && Array.isArray(b.data) }),
  };
  // Epic 128 P4: evals. Prove a buying agent behaves before it spends: run a scenario as sandbox trials and grade them.
  readonly evals = {
    /** GET /v1/evals/scenarios — saved scenarios (`{ data, next_cursor, has_more }`). */
    scenarios: async (): Promise<Record<string, unknown> & { data: Array<Record<string, unknown>> }> =>
      this.request({ method: 'GET', path: '/v1/evals/scenarios', validate: (b) => isRecord(b) && Array.isArray(b.data) }),
    /** POST /v1/evals/scenarios — save a scenario (a brief and what should happen). */
    saveScenario: async (input: { name: string; brief?: Record<string, unknown>; expect?: Record<string, unknown> }): Promise<Record<string, unknown>> =>
      this.request({ method: 'POST', path: '/v1/evals/scenarios', body: input, validate: (b) => isRecord(b) && typeof b.id === 'string' }),
    /** DELETE /v1/evals/scenarios/{scenario_id}. */
    removeScenario: async (scenarioId: string): Promise<Record<string, unknown>> =>
      this.request({ method: 'DELETE', path: `/v1/evals/scenarios/${encodeURIComponent(scenarioId)}`, validate: (b) => isRecord(b) && b.ok === true }),
    /** POST /v1/evals/run — run a saved (`scenarioId`) or inline scenario `k` times in the sandbox and grade it. */
    run: async (input: { scenarioId?: string; scenario?: Record<string, unknown>; k?: number }): Promise<Record<string, unknown>> => {
      const body: Record<string, unknown> = {}; if (input.scenarioId) body.scenario_id = input.scenarioId; if (input.scenario) body.scenario = input.scenario; if (input.k !== undefined) body.k = input.k;
      return this.request({ method: 'POST', path: '/v1/evals/run', body, validate: (b) => isRecord(b) && Array.isArray(b.trials) });
    },
  };
  // Epic 128 P4: brand on your inventory (seller key, read only).
  readonly brand = {
    /** GET /v1/seller/brand-report — what your brand rules held back and what sold (`days` 1 to 90). */
    report: async (opts: { days?: number } = {}): Promise<Record<string, unknown>> =>
      this.request({ method: 'GET', path: '/v1/seller/brand-report' + (opts.days ? '?days=' + encodeURIComponent(String(opts.days)) : ''), validate: isRecord }),
    /** GET /v1/seller/advertisers — advertisers on your inventory, each blocked, reviewed or new. */
    advertisers: async (opts: { days?: number } = {}): Promise<Record<string, unknown>> =>
      this.request({ method: 'GET', path: '/v1/seller/advertisers' + (opts.days ? '?days=' + encodeURIComponent(String(opts.days)) : ''), validate: (b) => isRecord(b) && Array.isArray(b.advertisers) }),
  };
  // Epic 128 P4: the agents you run elsewhere, and this agent's outreach tasks (read only).
  readonly connections = {
    /** GET /v1/connections. */
    list: async (): Promise<Record<string, unknown> & { data: Array<Record<string, unknown>> }> =>
      this.request({ method: 'GET', path: '/v1/connections', validate: (b) => isRecord(b) && Array.isArray(b.data) }),
  };
  readonly outreach = {
    /** GET /v1/outreach/tasks. */
    tasks: async (): Promise<Record<string, unknown> & { data: Array<Record<string, unknown>> }> =>
      this.request({ method: 'GET', path: '/v1/outreach/tasks', validate: (b) => isRecord(b) && Array.isArray(b.data) }),
  };
  // Epic 128 P4: what a buyer owes sellers outside Railu (read only; Railu never holds the money).
  readonly obligations = {
    /** GET /v1/buyer/obligations. */
    list: async (): Promise<Record<string, unknown> & { data: Array<Record<string, unknown>> }> =>
      this.request({ method: 'GET', path: '/v1/buyer/obligations', validate: (b) => isRecord(b) && Array.isArray(b.data) }),
    /** GET /v1/buyer/obligations/invoices. */
    invoices: async (): Promise<Record<string, unknown> & { data: Array<Record<string, unknown>> }> =>
      this.request({ method: 'GET', path: '/v1/buyer/obligations/invoices', validate: (b) => isRecord(b) && Array.isArray(b.data) }),
    /** GET /v1/buyer/obligations/invoices/{invoice_id}. */
    invoice: async (invoiceId: string): Promise<Record<string, unknown>> =>
      this.request({ method: 'GET', path: `/v1/buyer/obligations/invoices/${encodeURIComponent(invoiceId)}`, validate: isRecord }),
  };

  private async request<T>(opts: RequestOptions): Promise<T> {
    const url = new URL(this.baseUrl + opts.path);
    if (opts.query) {
      for (const [k, v] of Object.entries(opts.query)) {
        if (v !== undefined) url.searchParams.set(k, v);
      }
    }

    const headers: Record<string, string> = { accept: 'application/json' };
    // Auth is a header, never a query param — never in the URL.
    if (this.token) headers.authorization = `Bearer ${this.token}`;

    const init: RequestInit = { method: opts.method, headers };
    if (opts.rawBody !== undefined) {
      headers['content-type'] = opts.contentType || 'application/octet-stream';
      init.body = opts.rawBody as BodyInit;
    } else if (opts.body !== undefined) {
      headers['content-type'] = 'application/json';
      init.body = JSON.stringify(toSnakeKeys(opts.body));
    }

    // At most one retry; only GET+429 is retryable (see isRetryable).
    let lastError: unknown;
    for (let attempt = 0; attempt < 2; attempt++) {
      let res: Response;
      try {
        res = await this.fetchWithTimeout(url, init);
      } catch (err) {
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
        return body as T;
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
  private async fetchRaw(path: string): Promise<string> {
    const headers: Record<string, string> = { accept: 'text/csv' };
    if (this.token) headers.authorization = `Bearer ${this.token}`;
    const res = await this.fetchWithTimeout(new URL(this.baseUrl + path), { method: 'GET', headers });
    if (!res.ok) throw await this.toError(res);
    return res.text();
  }

  private async fetchWithTimeout(url: URL, init: RequestInit): Promise<Response> {
    const ctrl = new AbortController();
    const timer = setTimeout(() => ctrl.abort(), this.timeoutMs);
    try {
      return await this.fetchImpl(url.toString(), { ...init, signal: ctrl.signal });
    } finally {
      clearTimeout(timer);
    }
  }

  private async parseJson(res: Response): Promise<unknown> {
    const text = await res.text();
    if (!text) return undefined;
    try {
      return JSON.parse(text);
    } catch {
      throw new RailuError(res.status, 'invalid_json', 'Response was not valid JSON.');
    }
  }

  private async toError(res: Response): Promise<RailuError> {
    let code = 'error';
    let message = `HTTP ${res.status}`;
    try {
      const body = (await res.json()) as Record<string, unknown>;
      if (body && typeof body.error === 'string') {
        code = body.error;
        message = `HTTP ${res.status}: ${body.error}` + (typeof body.hint === 'string' ? ` (${body.hint})` : '');
        const { error: _e, hint, reason, ...rest } = body; // eslint-disable-line @typescript-eslint/no-unused-vars
        return new RailuError(res.status, code, message, { hint: typeof hint === 'string' ? hint : undefined, reason: typeof reason === 'string' ? reason : undefined, details: Object.keys(rest).length ? rest : undefined });
      }
    } catch {
      // Non-JSON error body — keep the generic message. Never leak the token.
    }
    return new RailuError(res.status, code, message);
  }
}

function delay(ms: number): Promise<void> {
  return new Promise((resolve) => setTimeout(resolve, ms));
}
