export interface ReceiptVerification {
    verified: boolean;
    fresh: boolean;
    expired: boolean;
    alg: string;
    kid?: string;
    reason?: string;
    note?: string;
    /** Epic 155: whether Railu's post-quantum signature (ML-DSA-65) was present and verified. */
    post_quantum?: boolean;
    pq?: PqCheck;
}
/** The ML-DSA-65 half of a signature: verified true or false, or null when this runtime could not check it. */
export interface PqCheck {
    verified: boolean | null;
    alg: 'ML-DSA-65';
    kid?: string;
    reason?: string;
    note?: string;
}
/** Ed25519 keys are OKP (crv, x); ML-DSA-65 keys are AKP (alg, pub), the JOSE key type from the IETF draft. */
export interface Jwk {
    kty: string;
    crv?: string;
    x?: string;
    pub?: string;
    kid?: string;
    alg?: string;
    use?: string;
    status?: string;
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
    /**
     * Epic 155: an ML-DSA-65 verify function for runtimes whose WebCrypto has none (Node <= 22, most browsers today), e.g.
     * `(sig, msg, pub) => ml_dsa65.verify(sig, msg, pub)` from @noble/post-quantum. Without one, the post-quantum half
     * reads `verified: null` and the verdict rests on Ed25519.
     */
    mlDsa?: (signature: Uint8Array, message: Uint8Array, publicKey: Uint8Array) => boolean | Promise<boolean>;
    /** Check only the post-quantum half (what still holds once Ed25519 can be forged). */
    only?: 'ml-dsa-65';
    /** Count a signature as verified only when its post-quantum half verified too. */
    requirePostQuantum?: boolean;
}
/**
 * Verify a Railu receipt's Ed25519 signature offline against the exchange's JWKS.
 * @returns verified (authentic) / fresh (authentic AND unexpired) / a reason when it can't be verified.
 */
export declare function verifyReceipt(receipt: any, opts?: VerifyReceiptOptions): Promise<ReceiptVerification>;
export interface ImpressionProofVerification {
    verified: boolean;
    leaf_ok: boolean;
    path_ok: boolean;
    signature_ok: boolean;
    kid?: string;
    reason?: string;
    post_quantum?: boolean;
    pq?: PqCheck;
}
/**
 * Check a proof from `GET /v1/ledger/impression-proof`: sha256(row) is the leaf, the path folds to the segment's root,
 * and the root's head is signed by a key in the exchange's JWKS. Pass `opts.jwks` to check fully offline.
 */
export declare function verifyImpressionProof(proof: any, opts?: VerifyReceiptOptions): Promise<ImpressionProofVerification>;
export interface DealRecordVerification {
    valid: boolean;
    deal_id?: string;
    version?: number;
    hash?: string;
    kid?: string;
    reason?: string;
    issues?: string[];
    note?: string;
    post_quantum?: boolean;
    pq?: PqCheck;
}
/**
 * Check a record from `GET /v1/deals/{id}/record`: its shape, then Railu's Ed25519 signature over the record's canonical
 * JSON with a key in the exchange's JWKS (current or retired). Returns the record's hash: the value trades bought under
 * this version carry (`deal_record.hash`). Pass `opts.jwks` to check fully offline.
 */
export declare function verifyDealRecord(input: {
    record?: any;
    signature?: any;
} | any, opts?: VerifyReceiptOptions): Promise<DealRecordVerification>;
//# sourceMappingURL=verify.d.ts.map