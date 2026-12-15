// Type declarations for @railu/agent (the runtime is plain ESM; these are hand-authored to stay build-step-free).

export interface AgentKey { privateJwk: any; publicJwk: any; kid: string }
export interface Caps { max_per_clear_micro?: number; total_cap_micro?: number }
export interface Fences {
  sellers_allow?: string[]; sellers_block?: string[]; formats?: string[]; geo_countries?: string[]; floor_rule?: any;
}
export interface Opportunity {
  seller_principal: string; amount_micro: number; format?: string; geo?: string; floor_micro?: number;
}
export type EscalationAction = 'clear_local' | 'call_specialist' | 'call_authoritative' | 'hold';

// E5 — data-emit substrate. A consent-gated, signed-artifact-backed ground-truth record emitted at each decision point.
export type EmitType = 'clear' | 'escalation' | 'reconcile' | 'settlement';
export interface EmitRecord {
  v: 1; kind: 'railu.data.v1'; type: string; ts: string; principal: string | null; role: string | null; data: Record<string, any>;
}
export declare function emitRecord(type: string, fields?: { principal?: string | null; role?: string | null; data?: Record<string, any> }, nowMs?: number): EmitRecord;

export interface RailuAgentOptions {
  baseUrl?: string;
  apiKey: string;
  role?: 'buyer' | 'seller';
  signingKey?: AgentKey;
  minConfidence?: number;
  onEscalate?: (action: EscalationAction, opportunity: Opportunity, decision: { action: EscalationAction; reason: string }) => void | Promise<void>;
  // E5 data-emit: BOTH required to emit (consent-gated, default off). onData is best-effort — a throw never reaches the money path.
  emitConsent?: boolean;
  onData?: (record: EmitRecord) => void;
}

export declare class RailuAgent {
  constructor(opts: RailuAgentOptions);
  static buyer(opts: RailuAgentOptions): RailuAgent;
  static seller(opts: RailuAgentOptions): RailuAgent;
  static verify(signed: any, jwks: { keys: any[] }): Promise<boolean>;
  key: AgentKey | null;
  mandate: any;
  reserveId: string | null;
  connect(): Promise<{ kid: string }>;
  openMandate(args: { caps: Caps; fences?: Fences; context?: string; maxDepth?: number; ttlMs?: number }): Promise<{ reserveId: string; leasedMicro: number; mandate: any }>;
  decide(opportunity: Opportunity, opts?: { confidence?: number }): { action: EscalationAction; reason: string };
  clear(opportunity: Opportunity, opts?: { confidence?: number }): Promise<{ cleared: boolean; iid?: string; amount_micro?: number; escalated?: EscalationAction; reason?: string }>;
  flush(): Promise<{ results: Array<{ iid: string; ok: boolean; reason?: string; dedup?: boolean; allocated_micro?: number }>; spent_micro: number; remaining_micro?: number }>;
  close(): Promise<{ ok: boolean; spent_micro: number; unused_micro: number; fee_micro?: number; net_micro?: number; settlement?: any }>;
  reputation(): Promise<any>;
}
export default RailuAgent;
