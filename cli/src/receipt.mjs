// railu receipt verify (Epic 177): checks a signed receipt against Railu's published keys, offline once the keys are read.
// The SDK's verifyReceipt does the cryptography; this only names the result in plain words.
import { verifyReceipt } from './sdk.mjs';

export async function verifyReceiptOffline(receipt, { base = 'https://api.railu.ai', fetchImpl } = {}) {
  const r = await verifyReceipt(receipt, { baseUrl: base, ...(fetchImpl ? { fetchImpl } : {}) });
  return { verified: !!r.verified, kid: (receipt && receipt.signature && receipt.signature.kid) || r.kid || null, alg: r.alg, why: r.verified ? null : (r.note || r.reason || 'the signature does not match'), result: r };
}
