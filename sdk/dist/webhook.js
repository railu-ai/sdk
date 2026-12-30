// verifyWebhook (Epic 143 G19): check a Railu webhook delivery before you trust it. The header
// `railu-signature: t=<unix>,v1=<hex>` is HMAC-SHA256 of `${t}.${rawBody}` keyed by the subscription's secret.
// Pass the RAW body (the exact bytes you received, before JSON.parse). The compare is constant time, and a timestamp
// outside the tolerance (default 300 s) is refused, so a captured delivery cannot be replayed later.
// Runtime: WebCrypto (Node >= 20, browsers, Cloudflare Workers, Deno, Bun).
const hexToBytes = (h) => {
    if (!/^[0-9a-f]+$/i.test(h) || h.length % 2)
        return null;
    const out = new Uint8Array(h.length / 2);
    for (let i = 0; i < out.length; i++)
        out[i] = parseInt(h.slice(i * 2, i * 2 + 2), 16);
    return out;
};
const sameBytes = (a, b) => {
    if (a.length !== b.length)
        return false;
    let d = 0;
    for (let i = 0; i < a.length; i++)
        d |= a[i] ^ b[i];
    return d === 0;
};
/** Verify one delivery. `rawBody` is the request body as received (a string or its bytes); `header` is railu-signature. */
export async function verifyWebhook(rawBody, header, secret, opts = {}) {
    const h = String(header || '');
    const tm = /(?:^|,)\s*t=(\d{1,12})(?:,|$)/.exec(h);
    const sigs = [...h.matchAll(/(?:^|,)\s*v1=([0-9a-f]{64})(?=,|$)/gi)].map((m) => String(m[1]));
    if (!tm || !sigs.length || !secret)
        return { verified: false, reason: 'bad_header' };
    const t = Number(tm[1]);
    const now = opts.nowS != null ? opts.nowS : Math.floor(Date.now() / 1000);
    const tol = opts.toleranceS != null ? opts.toleranceS : 300;
    if (Math.abs(now - t) > tol)
        return { verified: false, reason: 'too_old', t };
    const subtle = globalThis.crypto && globalThis.crypto.subtle;
    if (!subtle)
        return { verified: false, reason: 'no_webcrypto', t };
    const enc = new TextEncoder();
    const body = typeof rawBody === 'string' ? enc.encode(rawBody) : rawBody;
    const prefix = enc.encode(t + '.');
    const msg = new Uint8Array(prefix.length + body.length);
    msg.set(prefix, 0);
    msg.set(body, prefix.length);
    const key = await subtle.importKey('raw', enc.encode(secret), { name: 'HMAC', hash: 'SHA-256' }, false, ['sign']);
    const expected = new Uint8Array(await subtle.sign('HMAC', key, msg));
    let ok = false;
    for (const s of sigs) {
        const got = hexToBytes(s);
        if (got && sameBytes(got, expected))
            ok = true;
    } // every v1 is checked, so timing says nothing about which matched
    return ok ? { verified: true, t } : { verified: false, reason: 'bad_signature', t };
}
//# sourceMappingURL=webhook.js.map