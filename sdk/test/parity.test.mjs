// parity.test.mjs — the anti-drift guard.
//
// Enumerate every operation (path + method) in the vendored /v1 OpenAPI contract
// (openapi.json, generated from the worker's openApiDoc) and assert the SDK covers
// each one, and that every mapped SDK method actually exists. It must FAIL if an
// operation is added to the spec without an SDK method (or vice-versa).
import { test } from 'node:test';
import assert from 'node:assert/strict';
import { readFileSync } from 'node:fs';
import { fileURLToPath } from 'node:url';
import { Railu } from '../dist/index.js';

// Read the VENDORED contract (openapi.json, produced by `npm run gen:types`) so this test is self-contained and
// runs identically in the standalone @railu/sdk repo. Freshness of openapi.json vs the live `openApiDoc()` is
// guarded in the worker repo (test/openapi-fresh.test.mjs).
const doc = JSON.parse(readFileSync(fileURLToPath(new URL('../openapi.json', import.meta.url)), 'utf8'));

// Explicit map: operationId → the SDK method that implements it.
// (operationId is stable in the contract; keeps the mapping legible.)
const OP_TO_METHOD = {
  // Epic 128 P3: the account key
  getAccount: 'account.get',
  screenMatches: 'screenRules.matches', disputeImpression: 'screenRules.dispute', // Epic 161
  listDirectCampaigns: 'directCampaigns.list', createDirectCampaign: 'directCampaigns.create', getDirectCampaign: 'directCampaigns.get', updateDirectCampaign: 'directCampaigns.update', endDirectCampaign: 'directCampaigns.end', getStitcher: 'stitcher.get', updateStitcher: 'stitcher.update', getAgentSettingsSchema: 'agents.settingsSchema', // Epic 159, Epic 141
  getApp: 'app.get', listAccountEvents: 'app.events', redeliverWebhook: 'webhooks.redeliver', // Epic 143
  webhookSecret: 'webhooks.secret', rotateWebhookSecret: 'webhooks.rotateSecret', testWebhook: 'webhooks.test', accountWebhookSecret: 'app.webhooks.secret', rotateAccountWebhookSecret: 'app.webhooks.rotateSecret', testAccountWebhook: 'app.webhooks.test', // 23 Dec 2026
  // Epic 166: Discover and the deal insight
  listCounterparties: 'discover.counterparties', // contract 1.35.0
  listRecentTrades: 'discover.recentTrades', // 23 Dec 2026 (the contract bump at merge)
  discoverAgents: 'discover.list', discoverTotals: 'discover.totals', getDiscoverAgent: 'discover.get', getDiscoverSettings: 'discover.settings', setDiscoverSettings: 'discover.setSettings', listDiscoverInvitations: 'discover.invitations', inviteAgent: 'discover.invite', acceptDiscoverInvitation: 'discover.accept', declineDiscoverInvitation: 'discover.decline', getDealInsight: 'deals.insight',
  // Epic 111 P1: payment terms
  getPaymentTerms: 'paymentTerms.get', setPaymentTerms: 'paymentTerms.set', setBuyerPaymentTerms: 'paymentTerms.setBuyer', getPaymentTermsExposure: 'paymentTerms.exposure',
  listPaymentTermsInvoices: 'paymentTerms.invoices', cutPaymentTermsInvoice: 'paymentTerms.cutInvoice', getPaymentTermsInvoice: 'paymentTerms.invoice', objectToPaymentTermsInvoice: 'paymentTerms.object',
  listPaymentTermsPayments: 'paymentTerms.payments', recordPaymentTermsPayment: 'paymentTerms.pay', confirmPaymentTermsPayment: 'paymentTerms.confirmPayment', rejectPaymentTermsPayment: 'paymentTerms.rejectPayment',
  issuePaymentTermsCreditNote: 'paymentTerms.creditNote', listPaymentTermsEvents: 'paymentTerms.events', getPaymentTermsDue: 'paymentTerms.due', simulatePaymentTerms: 'paymentTerms.simulate',
  listMyApps: 'apps.list', createAppListing: 'apps.create', getAppListing: 'apps.get', updateAppListing: 'apps.update', unlistApp: 'apps.unlist', verifyAppListing: 'apps.verify', // Epic 162
getAppSandbox: 'apps.sandbox', triggerSandboxEvent: 'apps.trigger', listSandboxWorlds: 'apps.worlds', createSandboxWorld: 'apps.createWorld', getSandboxWorld: 'apps.world', advanceSandboxWorld: 'apps.advanceWorld', deleteSandboxWorld: 'apps.deleteWorld', getAppPrereview: 'apps.prereview', runAppPrereview: 'apps.runPrereview', readSandboxStream: 'apps.stream', replaySandboxStream: 'apps.replay', testAppWebhook: 'apps.webhookTest', getAppDomainProof: 'apps.domainProof', verifyWebhookSignature: 'webhooks.verifySignature', searchDocs: 'docs.search', startDeviceLogin: 'auth.startDevice', pollDeviceLogin: 'auth.pollDevice', // Epic 170
  listAppRequests: 'apps.requests', listAppDeliveries: 'apps.deliveries', resendAppDelivery: 'apps.resendDelivery', getAppVersions: 'apps.versions', getAppInstallLink: 'apps.installLink', readSandboxDemoEvents: 'apps.demoEvents', // Epic 170 P5, P6
    listAppDirectory: 'apps.directory', createSandboxGrant: 'apps.sandboxGrant', getSandboxGrant: 'apps.getSandboxGrant', deleteSandboxGrant: 'apps.dropSandboxGrant', createAccessRequest: 'apps.requestAccess', listAccessRequests: 'apps.accessRequests', claimAccessRequest: 'apps.claim', listAppGrants: 'apps.grants', getAppUsage: 'apps.usage', submitAppReview: 'apps.submitReview', rotateAppClientSecret: 'apps.rotateClientSecret', resumeWebhook: 'webhooks.resume', resumeAccountWebhook: 'app.webhooks.resume', // Epic 143
  listAccountWebhooks: 'app.webhooks.list', createAccountWebhook: 'app.webhooks.create', deleteAccountWebhook: 'app.webhooks.remove', accountWebhookDeliveries: 'app.webhooks.deliveries', redeliverAccountWebhook: 'app.webhooks.redeliver',
  listAgents: 'agents.list',
  createAgent: 'agents.create',
  getAgent: 'agents.get',
  renameAgent: 'agents.rename',
  revokeAgent: 'agents.revoke',
  rotateAgentKey: 'agents.rotate',
  setAgentLevel: 'agents.setLevel',
  getAgentDraft: 'agents.draft', saveAgentDraft: 'agents.saveDraft', discardAgentDraft: 'agents.discardDraft', publishAgentDraft: 'agents.publishDraft', listAgentVersions: 'agents.versions', restoreAgentVersion: 'agents.restoreVersion', getAgentCheckups: 'agents.checkups', setAgentCheckups: 'agents.setCheckups', runAgentCheckup: 'agents.runCheckup', draftAgentCheckup: 'agents.draftCheckup', dismissAgentCheckup: 'agents.dismissCheckup', getCampaignDraft: 'agents.campaignDraft', saveCampaignDraft: 'agents.saveCampaignDraft', discardCampaignDraft: 'agents.discardCampaignDraft', publishCampaignDraft: 'agents.publishCampaignDraft', getDraftsPolicy: 'agents.draftsPolicy', requireDrafts: 'agents.requireDrafts', dryRunAgentDraft: 'agents.dryRunDraft', getAgentDraftDryRun: 'agents.draftDryRun', // Epic 129 P6
  setAgentScopes: 'agents.setScopes',
  setAgentCaps: 'agents.setCaps',
  pauseAgent: 'agents.pause',
  resumeAgent: 'agents.resume',
  getStatement: 'statements.get',
  listInvoices: 'invoices.list',
  getUsage: 'usage.get',
  listDomains: 'domains.list',
  connectDomain: 'domains.connect',
  disconnectDomain: 'domains.disconnect',
  listTags: 'tags.list',
  createTag: 'tags.create',
  updateTag: 'tags.update',
  deleteTag: 'tags.remove',
  listBuckets: 'buckets.list',
  createBucket: 'buckets.create',
  listBucketCreatives: 'buckets.creatives',
  linkBucketCreative: 'buckets.link',
  uploadBucketCreative: 'buckets.upload',
  getFloor: 'floor.get',
  setFloor: 'floor.set',
  getFloorLog: 'floor.log',
  getCuratorPending: 'curator.pending',
  applyCuratorChange: 'curator.apply',
  keepCuratorPrice: 'curator.keep',
  getNegotiator: 'negotiator.get',
  setNegotiator: 'negotiator.set',
  getNegotiatorPlaybooks: 'negotiator.playbooks',
  changeNegotiatorPlaybooks: 'negotiator.changePlaybooks',
  answerNegotiatorDraft: 'negotiator.answerDraft',
  // Epic 128 P4: the console's reads on /v1
  getSupplyLive: 'supply.live', getSupplyReport: 'supply.report', getSupplyObserved: 'supply.observed', getSupplyAttention: 'supply.attention',
  getSupplyDemand: 'supply.demand', getSupplyHistory: 'supply.history', importSupplyHistory: 'supply.importHistory',
  deleteSupplyHistory: 'supply.removeHistory', previewSupplyHistory: 'supply.previewHistory', updateSupplyEvents: 'supply.events',
  getCampaignQuality: 'campaign.quality', getCampaignIntent: 'campaign.intent', getCampaignOutcomes: 'campaign.outcomes',
  listBuyerBriefs: 'buyer.briefs', createBuyerBrief: 'buyer.createBrief', closeBuyerBrief: 'buyer.closeBrief', listSellerOpenBriefs: 'openBriefs.list',
  pitchDeal: 'deals.pitch', inviteExternalDeal: 'deals.inviteExternal', listMandatePending: 'mandate.pending', listMandateHistory: 'mandate.history',
  getInventorySchema: 'inventory.schema', bulkFloorInventory: 'inventory.bulkFloor',
  listEvalScenarios: 'evals.scenarios', createEvalScenario: 'evals.saveScenario', deleteEvalScenario: 'evals.removeScenario', runEval: 'evals.run',
  listBuyerObligations: 'obligations.list', listBuyerObligationInvoices: 'obligations.invoices', getBuyerObligationInvoice: 'obligations.invoice',
  getSellerBrandReport: 'brand.report', listSellerAdvertisers: 'brand.advertisers', listConnections: 'connections.list', listOutreachTasks: 'outreach.tasks',
  // Epic 128 P1: operations the contract now describes
  getHelloSchema: 'hello.schema',
  getMediaBuyIntent: 'mediaBuys.intent',
  patchMediaBuy: 'mediaBuys.patch',
  listSellerCredentials: 'sellerCredentials.list',
  putSellerCredential: 'sellerCredentials.put',
  postSellerCredential: 'sellerCredentials.add',
  deleteSellerCredential: 'sellerCredentials.remove',
  getSellerSessions: 'seller.sessions',
  getBuyerQuality: 'buyer.quality',
  getBuyerVerifiedDomain: 'buyer.verifiedDomain',
  verifyBuyerDomain: 'buyer.verifyDomain',
  shareClear: 'clearShares.create',
  revokeClearShare: 'clearShares.revoke',
  claimProofDomain: 'proofDomains.claim',
  verifyProofDomain: 'proofDomains.verify',
  getProofDomain: 'proofDomains.get',
  listProofDomainClears: 'proofDomains.clears',
  postVendorOutcome: 'outcomes.postbackVendorPost',
  reconcileReceipt: 'clears.reconcile',
  requestIntegration: 'integrations.request',
  getCuratorCube: 'curator.cube',
  previewCuratorPackage: 'curator.package',
  closeClearMandate: 'clearing.closeMandate',
  getCounterpartyCard: 'reference.counterpartyCard',
  dealPause: 'deals.pause',
  dealResume: 'deals.resume',
  dealComplete: 'deals.complete',
  dealDecline: 'deals.decline',
  // 23 Nov 2026: the long tail, so the parity test is green and the client covers the whole contract
  getLedgerRoot: 'ledger.root',
  getLedgerProof: 'ledger.proof',
  getVerificationDefault: 'verification.get',
  setVerificationDefault: 'verification.set',
  setMediaBuyVerification: 'verification.setForMediaBuy',
  getAudienceTaxonomy: 'reference.audienceTaxonomy',
  getLegalVersions: 'reference.legal',
  getCapabilities: 'reference.capabilities',
  getCard: 'reference.card',
  getCardUsePolicy: 'reference.cardUsePolicy',
  getPackages: 'packages.list',
  getDealbook: 'dealbook.get',
  updateDealbook: 'dealbook.update',
  getSellerBrandPolicy: 'brandPolicy.get',
  listBriefs: 'briefs.list',
  getMarket: 'market.get',
  issueClearMandate: 'clearing.issueMandate',
  submitClears: 'clearing.submit',
  listLiveMandates: 'clearing.liveMandates',
  promoteMandate: 'clearing.promoteMandate',
  revokeDelegation: 'clearing.revokeDelegation',
  listPlans: 'plans.list',
  submitPlan: 'plans.submit',
  getPlan: 'plans.get',
  deletePlan: 'plans.remove',
  submitPlanLines: 'plans.submitLines',
  getPlanFeasibilityReport: 'plans.report',
  getPlanCoverage: 'plans.coverage',
  surveyPlan: 'plans.survey',
  approvePlanCandidates: 'plans.approve',
  sharePlanCoverage: 'plans.share',
  viewSharedPlanCoverage: 'plans.viewShared',
  listOpenProposals: 'openProposals.list',
  getOpenProposalForSeller: 'openProposals.forSeller',
  requestOpenProposal: 'openProposals.request', // Epic 150 P4
  getReputation: 'reputation.get',
  verifyReputation: 'reputation.verify',
  ortbBid: 'ortb.bid',
  getHello: 'hello.get',
  hello: 'hello.send',
  getBillingPeriod: 'billing.period',
  observe: 'observe.submit',
  submitAvails: 'avails.submit',
  getAvailsReport: 'avails.report',
  getAgentLog: 'agentLog.list',
  exportAgentLog: 'agentLog.export',
  getAgentLogHistory: 'agentLog.history',
  getDealInvites: 'dealInvites.list',
  checkInvite: 'invites.check',
  getMediaBuyOutcomes: 'mediaBuys.outcomes',
  setMediaBuyOutcomesLookback: 'mediaBuys.setOutcomesLookback',
  uploadAggregateOutcome: 'mediaBuys.uploadAggregateOutcome',
  partnerAggregateOutcome: 'outcomes.partnerAggregate',
  postOutcome: 'outcomes.postback',
  postOutcomeByUrl: 'outcomes.postbackSigned',
  postOutcomeVendor: 'outcomes.postbackVendor',
  signSkanImpression: 'outcomes.signSkan',

  getHealth: 'health',
  getOpenApi: 'openapi',
  getOpenApiCore: 'openapiCore', // Epic 138 P3
  getProducts: 'products.list',
  createMediaBuy: 'mediaBuys.create',
  getMediaBuyDelivery: 'mediaBuys.delivery',
  getMediaBuyPacing: 'mediaBuys.pacing',
  connectRegister: 'connect.register',
  connectStatus: 'connect.status',
  connectCertify: 'connect.certify',
  connectPromote: 'connect.promote',
  proofMeasure: 'proof.measure',
  proofStatus: 'proof.get',
  proofReport: 'proof.report',
  trustAssess: 'trust.assess',
  trustReport: 'trust.report',
  createCampaign: 'campaign.create',
  listCampaigns: 'campaign.list',
  getCampaign: 'campaign.get',
  runCampaign: 'campaign.run',
  pauseCampaign: 'campaign.pause',
  getCampaignDelivery: 'campaign.delivery',
  getCampaignPace: 'campaign.pace',
  getDealPace: 'deals.pace',
  getDealRecord: 'deals.record', // Epic 148 P1
  getDealOpenProposal: 'deals.openProposal', // Epic 150 P2
  getDealHistory: 'deals.history', // Epic 150 P3
  getSellerCommitments: 'commitments.get', // Epic 148 P3
  setDealExecutors: 'deals.setExecutors', // Epic 148 P4
  getAgentReport: 'report.get', // Epic 129 P2
  startDryRun: 'dryRuns.start', listDryRuns: 'dryRuns.list', getDryRun: 'dryRuns.get', // Epic 129 P5
  getShadowReport: 'shadow.report', // Epic 131 P1
  getOpenTo: 'openTo.list', setOpenTo: 'openTo.set', openToWaiting: 'openTo.toWaiting', // Epic 131 P2/P3
  listSlices: 'slices.list', planSlice: 'slices.plan', listSliceInterest: 'slices.interest', putSliceInterest: 'slices.ask', deleteSliceInterest: 'slices.withdraw', // Epic 131 P2/P3
  getOnRamp: 'onRamp.get', // Epic 131 P4
  getBrandRules: 'brandRules.get', setBrandRules: 'brandRules.set', // Epic 147 P6
  getAgentListing: 'listing.get', setAgentListing: 'listing.set', listListedAgents: 'listing.listed', // Epic 137
  getDealMakeGood: 'guaranteed.makeGood', // Epic 176
  getSupplyForecast: 'forecast.get', setSupplyForecastShare: 'forecast.share', getSharedForecast: 'forecast.shared', // Epic 174
  getCreativeVerdicts: 'creativeChecks.verdicts', getCreativeRules: 'creativeChecks.rules', setCreativeRules: 'creativeChecks.setRules', // Epic 173
  getReleases: 'releases', // one source of truth for releases
  getCompatMatrix: 'compat.matrix', getAgentProtocols: 'compat.card', setAgentProtocols: 'compat.setCard', checkCompat: 'compat.check', // Epic 172
  getAgentMcpRegistry: 'listing.mcpRegistry', setAgentMcpRegistryProof: 'listing.setMcpRegistryProof', // Epic 137 P4
  amendDeal: 'deals.amend', acceptDealAmendment: 'deals.acceptAmendment', declineDealAmendment: 'deals.declineAmendment', renewDeal: 'deals.renew', // Epic 148 P2
  verifyDealRecord: 'deals.verifyRecord', // Epic 148 P1: checked offline against the JWKS (the route does the same check)
  listSandboxCounterparties: 'sandbox.counterparties', // Epic 140
  listPracticeSessions: 'practice.list', startPracticeSession: 'practice.start', getPracticeSession: 'practice.get', practiceTurn: 'practice.turn', endPracticeSession: 'practice.end', // Epic 166
  getSupplyFill: 'supply.fill',
  getActivity: 'activity',
  getMonitoring: 'monitoring',
  negotiatorSuggest: 'negotiator.suggest',
  negotiatorCheck: 'negotiator.check',
  // Epic 82 — the one model (P1 writes, P2 sell side, P5 AA70, P6 SDK)
  getModel: 'model.get',
  updateCampaign: 'campaign.update',
  createAdSet: 'campaign.addAdSet',
  updateAdSet: 'campaign.updateAdSet',
  deleteAdSet: 'campaign.removeAdSet',
  createAd: 'campaign.addAd',
  updateAd: 'campaign.updateAd',
  deleteAd: 'campaign.removeAd',
  requestCampaignAgentChange: 'campaign.changeAgent',
  createCampaignFromPlanLine: 'campaign.fromPlanLine',
  listSupply: 'supply.list',
  createSupply: 'supply.create',
  verifySupply: 'supply.verify', getSupplyAttestation: 'supply.attestation', checkSupplyAttestation: 'supply.checkAttestation', // Epic 168, contract 1.37.0
  lookupSite: 'supply.lookupSite', // contract 1.39.0
  updateSupply: 'supply.update',
  deleteSupply: 'supply.remove',
  listOffers: 'offers.list',
  createOffer: 'offers.create',
  updateOffer: 'offers.update',
  deleteOffer: 'offers.remove',
  listHouseAds: 'houseAds.list',
  createHouseAd: 'houseAds.create',
  updateHouseAd: 'houseAds.update',
  deleteHouseAd: 'houseAds.remove',
  listDealGroups: 'dealGroups.list',
  getDealGroup: 'dealGroups.get',
  createDealGroup: 'dealGroups.create',
  closeDealGroup: 'dealGroups.close',
  listInventory: 'inventory.list',
  createInventory: 'inventory.create',
  deleteInventory: 'inventory.delete',
  importInventory: 'inventory.import',
  getSeller: 'seller.get',
  putSeller: 'seller.set',
  listSellers: 'seller.directory',
  listProperties: 'property.list',
  createProperty: 'property.create',
  deleteProperty: 'property.delete',
  verifyProperty: 'property.verify',
  getInventoryProduct: 'inventory.get',
  getMediaBuyImpressions: 'mediaBuys.impressions',
  getMediaBuyImpressionsCsv: 'mediaBuys.impressionsCsv',
  getImpressionProof: 'ledger.impressionProof',
  // Sprint 53 — webhooks
  createWebhook: 'webhooks.create',
  listWebhooks: 'webhooks.list',
  deleteWebhook: 'webhooks.delete',
  webhookDeliveries: 'webhooks.deliveries',
  // Sprint 54 — deals
  createDeal: 'deals.create',
  listDeals: 'deals.list',
  getDeal: 'deals.get',
  dealLifecycle: 'deals.lifecycle',
  dealCounter: 'deals.counter',
  dealDelivery: 'deals.delivery',
  // media-buys management + tasks + creative-formats + privacy (parity backfill)
  listMediaBuys: 'mediaBuys.list',
  batchMediaBuys: 'mediaBuys.batch',
  updateMediaBuy: 'mediaBuys.update',
  providePerformanceFeedback: 'mediaBuys.feedback',
  listCreativeFormats: 'creatives.formats',
  getTask: 'tasks.get',
  resolveTask: 'tasks.resolve',
  privacyRequest: 'privacy.request',
  // Radar + creatives + diagnostics
  getRadar: 'radar.get',
  setRadar: 'radar.set',
  syncCreatives: 'creatives.sync',
  listCreatives: 'creatives.list',
  deleteCreative: 'creatives.delete',
  getDiagnostics: 'diagnostics.get',
  // Sprint 44 — Supply Curator
  curatorCandidates: 'curator.candidates',
  curatorPublish: 'curator.publish',
  getCuratorAuto: 'curator.getAuto',
  setCuratorAuto: 'curator.setAuto',
  curatorReport: 'curator.report',
  // Managed control plane (developer parity with the console)
  getSellerMandate: 'seller.mandate',
  setSellerMandate: 'seller.setMandate',
  cancelSellerMandatePending: 'seller.cancelPendingMandate', // Epic 132
  getSellerLog: 'seller.log',
  sellerDealsRespond: 'seller.dealsRespond',
  getBuyerMandate: 'buyer.mandate',
  setBuyerMandate: 'buyer.setMandate',
  cancelBuyerMandatePending: 'buyer.cancelPendingMandate', // Epic 132
  getBuyerLog: 'buyer.log',
  // Managed Clearing (one-call bundle)
  managedClearing: 'execute',
  // Settlement v2 — settlements + non-custodial payouts/invoices
  getSettlements: 'settlements.list',
  getSettlement: 'settlements.get',
  createPayout: 'payouts.create',
  listPayouts: 'payouts.list',
  getPayout: 'payouts.get',
  markPayoutPaid: 'payouts.markPaid',
  // Incrementality (buyer holdout) + confirmation feed + supply reporting
  reportConversions: 'mediaBuys.reportConversions',
  getIncrementality: 'mediaBuys.incrementality',
  listEvents: 'events.list',
  getReports: 'reports.get',
  // Neutrality + notarized clears (public)
  getNeutrality: 'neutrality',
  getSpeed: 'speed',
  getAdcpCapabilities: 'adcpCapabilities',
  listProposals: 'deals.proposals',
  getClear: 'clears.get',
  getClearProof: 'clears.proof', // Epic 155 P3
  verifyReceipt: 'clears.verify',
  // Measurement & verification integrations
  listIntegrations: 'integrations.list',
  connectIntegration: 'integrations.connect',
  disconnectIntegration: 'integrations.disconnect',
  measuredNative: 'integrations.measured',
};

// Enumerate operations from the spec: { operationId, path, method }.
function specOperations() {
  const ops = [];
  for (const [path, item] of Object.entries(doc.paths)) {
    for (const method of ['get', 'post', 'put', 'patch', 'delete']) {
      const op = item[method];
      if (op) ops.push({ operationId: op.operationId, path, method });
    }
  }
  return ops;
}

// Resolve a dotted method path (e.g. "mediaBuys.create") against a Railu instance.
function resolveMethod(railu, dotted) {
  return dotted.split('.').reduce((acc, k) => (acc == null ? undefined : acc[k]), railu);
}

test('every operationId in the contract has a mapping entry', () => {
  for (const op of specOperations()) {
    assert.ok(op.operationId, `operation ${op.method.toUpperCase()} ${op.path} lacks an operationId`);
    assert.ok(
      OP_TO_METHOD[op.operationId],
      `spec operation ${op.operationId} (${op.method.toUpperCase()} ${op.path}) has NO SDK method mapped`,
    );
  }
});

test('every mapped SDK method exists and is callable', () => {
  const railu = new Railu({ fetch: async () => new Response('{}', { status: 200 }) });
  for (const [opId, dotted] of Object.entries(OP_TO_METHOD)) {
    const fn = resolveMethod(railu, dotted);
    assert.equal(typeof fn, 'function', `SDK method ${dotted} (for ${opId}) is missing`);
  }
});

// Field-set anti-drift for the RESPONSE component schemas: the generated types are derived from the
// contract, but a STALE committed generated/schema.ts would silently drift. Assert every field of each
// named response schema is present in the generated types (catches e.g. a dropped `reserved_spend`).
test('generated types cover every field of each response schema', () => {
  const schemaTs = readFileSync(fileURLToPath(new URL('../src/generated/schema.ts', import.meta.url)), 'utf8');
  // (Campaign omitted: it has optional/$ref fields rendered as `field?:`, which this all-required-schema
  //  `field:` substring heuristic can't match — the types are still generated + type-checked at build.)
  for (const name of ['Product', 'MediaBuy', 'Delivery', 'AgentView', 'Pacing', 'CampaignDelivery', 'SellerSummary']) {
    const schema = doc.components.schemas[name];
    assert.ok(schema, `contract missing schema ${name}`);
    // openapi-typescript emits `        ${name}: { ...fields... };` under components.schemas.
    const at = schemaTs.indexOf(`        ${name}: {`);
    assert.ok(at >= 0, `generated types missing schema ${name} — run npm run gen:types`);
    const block = schemaTs.slice(at, at + 4000);
    for (const field of Object.keys(schema.properties || {})) {
      // openapi-typescript renders a REQUIRED field as `field:` and an OPTIONAL one (not in required[]) as
      // `field?:` — accept either so the guard works for schemas that mix required + optional (e.g. MediaBuy's
      // Sprint-57 enforced_targeting/creatives/can_direct_fill, which are optional).
      assert.ok(block.includes(`${field}:`) || block.includes(`${field}?:`), `generated ${name} type missing field "${field}" — run npm run gen:types`);
    }
  }
});

test('the mapping is exhaustive both ways (no extra, no missing)', () => {
  const specOpIds = new Set(specOperations().map((o) => o.operationId));
  const mappedOpIds = new Set(Object.keys(OP_TO_METHOD));

  const missing = [...specOpIds].filter((id) => !mappedOpIds.has(id));
  const extra = [...mappedOpIds].filter((id) => !specOpIds.has(id));

  assert.deepEqual(missing, [], `spec operations with no SDK method: ${missing.join(', ')}`);
  assert.deepEqual(extra, [], `mapped methods for operations not in the spec: ${extra.join(', ')}`);
  assert.equal(specOpIds.size, mappedOpIds.size);
});

// Epic 128 P1: method -> path wiring. Call every mapped SDK method with a fetch that records the request, and check it
// hits exactly the operation it is mapped to (HTTP method + path template). A method wired to the wrong path, or one
// that bypasses the client's fetch, fails here.
const ARGS = {
  // methods whose first argument is not a plain id or an object
  'outcomes.postback': [{ event: 'purchase', conversion_id: 'c1' }, 'pbk'],
  'outcomes.partnerAggregate': [{ media_buy_id: 'mb1' }, { partner: 'pt_1', secret: 's' }],
  'outcomes.postbackVendor': ['appsflyer', { partner: 'pt_1', token: 't' }],
  'outcomes.postbackVendorPost': ['appsflyer', { partner: 'pt_1', token: 't' }],
  'deals.counter': ['d1', 20],
  'deals.lifecycle': ['d1', 'accept'],
  'radar.set': ['balanced'],
  'curator.setAuto': [true],
  'monitoring': [{ scope: 'campaign', id: 'c1' }],
  'invites.check': ['code1', 'a@b.example'],
  'negotiator.check': [{ dealId: 'd1', decision: 'accept' }],
  'sellerCredentials.put': ['https://x.example/mcp', 'tok12345'],
  'sellerCredentials.add': ['https://x.example/mcp', 'tok12345'],
  'sellerCredentials.remove': ['https://x.example/mcp'],
  'clearShares.revoke': ['exe1', 'jti1'],
  'campaign.updateAdSet': ['c1', 'as1', {}],
  'campaign.removeAdSet': ['c1', 'as1'],
  'campaign.updateAd': ['c1', 'ad1', {}],
  'campaign.removeAd': ['c1', 'ad1'],
  'campaign.changeAgent': ['c1', 'p1'],
  'integrations.measured': ['int1', {}],
  'ledger.proof': ['accounting/x.json'],
  'buckets.upload': ['b1', new Uint8Array([1, 2, 3]), { contentType: 'image/png', filename: 'a.png' }],
  'agents.setScopes': ['a1', ['get_products']],
  'agents.setLevel': ['a1', 'pro'],
};
const tmpl = (p) => new RegExp('^' + p.replace(/[.*+?^$()|[\]\\]/g, '\\$&').replace(/\\\{[^}]+\\\}|\{[^}]+\}/g, '[^/]+') + '$');

test('every SDK method calls the method + path of the operation it is mapped to', async () => {
  const opById = new Map(specOperations().map((o) => [o.operationId, o]));
  const wrong = [];
  for (const [opId, dotted] of Object.entries(OP_TO_METHOD)) {
    const op = opById.get(opId);
    if (!op) continue;
    let seen = null;
    const railu = new Railu({ token: 'rl_test_x', fetch: async (url, init) => { seen = { url: new URL(String(url)), method: (init && init.method) || 'GET' }; return new Response('{"ok":true,"verified":true,"deal_id":"d1","status":"active","products":[],"media_buys":[],"sellers":[],"properties":[],"deals":[],"webhooks":[],"payouts":[],"supply":[],"offers":[],"house_ads":[],"groups":[],"deal_groups":[],"campaigns":[],"candidates":[],"auto":true,"data":[],"token":"t","impressions":0,"strategy":"even","media_buy_id":"m","property_id":"p","product_id":"p","id":"w","webhook_id":"w","payout_id":"p","campaign_id":"c","columns":[],"events":[],"lines":[]}', { status: 200, headers: { 'content-type': 'application/json' } }); } });
    const parts = dotted.split('.'); const owner = parts.slice(0, -1).reduce((a, k) => (a == null ? undefined : a[k]), railu); const fn = owner[parts[parts.length - 1]];
    const args = ARGS[dotted] || (fn.length === 0 ? [] : Array.from({ length: fn.length }, (_, i) => (i === fn.length - 1 && fn.length > 1 ? {} : 'id' + (i + 1))));
    try { await fn.apply(owner, args); } catch { /* a shape check on the fake body may throw after the call; the request is what counts */ }
    if (!seen) { wrong.push(`${dotted} (${opId}) made no request through the client's fetch`); continue; }
    if (seen.method !== op.method.toUpperCase() || !tmpl(op.path).test(seen.url.pathname)) wrong.push(`${dotted} (${opId}): called ${seen.method} ${seen.url.pathname}, contract says ${op.method.toUpperCase()} ${op.path}`);
  }
  assert.deepEqual(wrong, []);
});

test('errors keep hint, reason and the named fields; camelCase inputs go out as snake_case', async () => {
  const { RailuError } = await import('../dist/index.js');
  const railu = new Railu({ token: 'rl_test_x', fetch: async () => new Response(JSON.stringify({ error: 'mandate_budget_exhausted', hint: 'ask for at most what is left', remaining_usd: 12.5 }), { status: 403 }) });
  const e = await railu.mediaBuys.create({ product_ids: ['p'], budget: 50 }).catch((x) => x);
  assert.ok(e instanceof RailuError);
  assert.equal(e.code, 'mandate_budget_exhausted');
  assert.equal(e.hint, 'ask for at most what is left');
  assert.equal(e.details.remaining_usd, 12.5);
  assert.equal(e.canonical, 'mandate_budget_exhausted', 'no code in the body: canonical falls back to error');
  // Epic 128 P2: the canonical code and the missing scope ride beside the historical code
  const ys = new Railu({ token: 'rl_test_x', fetch: async () => new Response(JSON.stringify({ error: 'scope_denied', code: 'insufficient_scope', required_scope: 'plan_read', scope: 'plan_read' }), { status: 403 }) });
  const es = await ys.mediaBuys.create({ product_ids: ['p'], budget: 50 }).catch((x) => x);
  assert.equal(es.code, 'scope_denied'); assert.equal(es.canonical, 'insufficient_scope'); assert.equal(es.requiredScope, 'plan_read');
  let body = null;
  const yp2 = new Railu({ token: 'rl_test_x', fetch: async (_u, init) => { body = JSON.parse(init.body); return new Response('{"deal_id":"d1"}', { status: 200 }); } });
  await yp2.deals.counter('d1', { targetingOverlay: { geo: ['US'] }, reason: 'narrower' });
  assert.deepEqual(body, { targeting_overlay: { geo: ['US'] }, reason: 'narrower' });
  let pv = null;
  const yp3 = new Railu({ token: 'rl_test_x', fetch: async (_u, init) => { pv = JSON.parse(init.body); return new Response(JSON.stringify({ property_id: 'p1', domain: 'x.example', verified: false, reason: 'not_authorized', hint: 'add Railu to adagents.json' }), { status: 422 }); } });
  const r = await yp3.property.verify('p1', 'ads.txt');
  assert.deepEqual(pv, { property_id: 'p1', method: 'ads.txt' });
  assert.equal(r.verified, false);
  assert.equal(r.reason, 'not_authorized');
  assert.equal(r.hint, 'add Railu to adagents.json');
});

test('iterators follow next_cursor across pages and stop when has_more is false', async () => {
  const pages = { '': { products: [{ product_id: 'a' }, { product_id: 'b' }], next_cursor: '2', has_more: true }, '2': { products: [{ product_id: 'c' }], next_cursor: null, has_more: false } };
  const railu = new Railu({ fetch: async (url) => new Response(JSON.stringify(pages[new URL(String(url)).searchParams.get('cursor') || '']), { status: 200 }) });
  const got = [];
  for await (const p of railu.iterate.products()) got.push(p.product_id);
  assert.deepEqual(got, ['a', 'b', 'c']);
});
