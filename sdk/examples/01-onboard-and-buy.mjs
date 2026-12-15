// 01 — Onboard a sandbox buyer and run a managed campaign (the Delegate one-click).
// Run: npm i @railu/sdk && node 01-onboard-and-buy.mjs
import { Railu } from '@railu/sdk';

const buyer = await new Railu().connect.onboard({ role: 'buyer', inviteCode: process.env.RAILU_INVITE, email: process.env.RAILU_INVITE_EMAIL }); // invite-only during the beta
console.log('onboarded:', (await buyer.connect.status()).principal);

const campaign = await buyer.campaign.create({
  name: 'example-ctv',
  budget: { total: 5000, currency: 'USD', pacing: 'even' },
  targeting: { formats: ['video'], geo: ['US'], max_cpm: 40 },
});
await buyer.campaign.run(campaign.campaign_id);

const d = await buyer.campaign.delivery(campaign.campaign_id);
// `committed` moves as the engine transacts; `spend`/`impressions` accrue once buys serve.
console.log('committed:', d.committed, '· spend:', d.spend, '· impressions:', d.impressions);
