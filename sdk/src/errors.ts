/**
 * RailuError — the single typed error every non-2xx response becomes.
 *
 * `status` is the HTTP status; `code` is the API's own stable machine code (the
 * `error` field of the JSON body, e.g. `unauthorized`, `budget_exceeds_mandate`,
 * `qps_exceeded`); `message` is human-readable. The bearer token is NEVER included
 * in an error — not in `message`, not on the instance.
 */
export class RailuError extends Error {
  readonly status: number;
  readonly code: string;
  /** What to do next, in plain words, when the API said (Epic 128 P1). */
  readonly hint?: string;
  /** Why, when the API gave a reason (for example a property that did not verify). */
  readonly reason?: string;
  /** The rest of the error body: named fields such as `remaining_usd`, `scope`, `details`. Never the token. */
  readonly details?: Record<string, unknown>;
  /**
   * The canonical code (the body's `code`, Epic 128 P2): one name per kind of answer, such as `media_buy_not_found` or
   * `insufficient_scope`. `code` above stays the API's historical `error` value. Falls back to `code` when absent.
   */
  readonly canonical: string;
  /** With `insufficient_scope`: the scope the call needs. */
  readonly requiredScope?: string;

  constructor(status: number, code: string, message: string, extra: { hint?: string; reason?: string; details?: Record<string, unknown> } = {}) {
    super(message);
    this.name = 'RailuError';
    this.status = status;
    this.code = code;
    if (extra.hint !== undefined) this.hint = extra.hint;
    if (extra.reason !== undefined) this.reason = extra.reason;
    if (extra.details !== undefined) this.details = extra.details;
    const d = extra.details || {};
    this.canonical = typeof d.code === 'string' ? d.code : code;
    if (typeof d.required_scope === 'string') this.requiredScope = d.required_scope;
    // Restore prototype chain for instanceof across transpile targets.
    Object.setPrototypeOf(this, RailuError.prototype);
  }
}
