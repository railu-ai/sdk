// The ONE list of receipt envelope fields: what /v1/execute adds to a receipt AFTER signing it, so they are never part
// of the signed bytes. A verifier removes them before checking the signature. The worker (src/index.js) imports the
// built copy of this file (sdk/dist/receipt-envelope.js), so the server and the SDK can never drift apart again
// (Epic 128 P0: the SDK's offline check used to keep `trace` and `declared_winner_seat*` and rejected every real receipt).
//
// Add a field here, rebuild the SDK (`cd sdk && npm run build`), and both sides follow.
export const RECEIPT_ENVELOPE_FIELDS: readonly string[] = Object.freeze([
  'signature',
  'tracking',
  'verify',
  'trace',
  'declared_winner_seat',
  'declared_winner_seat_note',
  'data_reveal', // Epic 162: the provider amounts, to the paying party only, checked against data[].fee.sealed
  'data_reveal_note',
]);

/** A copy of the receipt without its envelope fields: the exact object the signature covers. */
export function signedPart(receipt: Record<string, unknown>): Record<string, unknown> {
  const rest: Record<string, unknown> = { ...receipt };
  for (const f of RECEIPT_ENVELOPE_FIELDS) delete rest[f];
  return rest;
}
