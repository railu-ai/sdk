// @railu/sdk — public entrypoint.
export { Railu } from './client.js';
export { RailuError } from './errors.js';
export { verifyReceipt, verifyImpressionProof, verifyDealRecord } from './verify.js';
export { RECEIPT_ENVELOPE_FIELDS, signedPart } from './receipt-envelope.js';
export type { ReceiptVerification, Jwk, Jwks, VerifyReceiptOptions } from './verify.js';
export { verifyWebhook } from './webhook.js'; // Epic 143 G19
export type { VerifyWebhookOptions, WebhookVerification } from './webhook.js';
export type {
  RailuOptions,
  ProductBrief,
  Product,
  MediaBuy,
  Delivery,
  Pacing,
  AgentView,
  Campaign,
  CampaignDelivery,
  InventoryProduct,
  Seller,
  SellerSummary,
  ProofMeasure,
  ProofStatus,
  ProofReport,
  TrustSignals,
  TrustVerdict,
  TrustReport,
  WebhookSecret,
  WebhookTestResult,
} from './client.js';
