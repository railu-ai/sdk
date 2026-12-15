export interface ReceiptVerification {
    verified: boolean;
    fresh: boolean;
    expired: boolean;
    alg: string;
    kid?: string;
    reason?: string;
    note?: string;
}
export interface Jwk {
    kty: string;
    crv: string;
    x: string;
    kid?: string;
    alg?: string;
    use?: string;
}
export interface Jwks {
    keys: Jwk[];
}
export interface VerifyReceiptOptions {
    /** Provide the JWKS to verify FULLY offline (no network). Fetch it once from {baseUrl}/.well-known/jwks.json and reuse. */
    jwks?: Jwks;
    /** Else the verifier fetches {baseUrl}/.well-known/jwks.json (cached per-process). Default https://api.railu.ai */
    baseUrl?: string;
    /** Custom fetch (tests / non-standard runtimes). Defaults to the global fetch. */
    fetchImpl?: typeof fetch;
    /** Override the clock (testing). Defaults to Date.now(). */
    now?: number;
}
/**
 * Verify a Railu receipt's Ed25519 signature offline against the exchange's JWKS.
 * @returns verified (authentic) / fresh (authentic AND unexpired) / a reason when it can't be verified.
 */
export declare function verifyReceipt(receipt: any, opts?: VerifyReceiptOptions): Promise<ReceiptVerification>;
//# sourceMappingURL=verify.d.ts.map