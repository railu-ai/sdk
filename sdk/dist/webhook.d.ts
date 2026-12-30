export interface VerifyWebhookOptions {
    /** Seconds a delivery may be old (or ahead) and still count. Default 300. */
    toleranceS?: number;
    /** The current time in unix seconds (tests). Default now. */
    nowS?: number;
}
export interface WebhookVerification {
    verified: boolean;
    reason?: 'bad_header' | 'too_old' | 'bad_signature' | 'no_webcrypto';
    /** The delivery's timestamp, when the header had one. */
    t?: number;
}
/** Verify one delivery. `rawBody` is the request body as received (a string or its bytes); `header` is railu-signature. */
export declare function verifyWebhook(rawBody: string | Uint8Array, header: string | null | undefined, secret: string, opts?: VerifyWebhookOptions): Promise<WebhookVerification>;
//# sourceMappingURL=webhook.d.ts.map