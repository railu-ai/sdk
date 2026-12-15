// 02 — Prove an impression neutrally with the Proof block: mint → fire the tag → read the truth.
// Run: npm i @railu/sdk && node 02-serve-and-prove.mjs
import { Railu } from '@railu/sdk';

const railu = await new Railu().connect.onboard({ role: 'seller', inviteCode: process.env.RAILU_INVITE, email: process.env.RAILU_INVITE_EMAIL }); // invite-only during the beta

const { iid, tags } = await railu.proof.measure();      // mint → iid + ready-to-fire /track tags
await fetch(tags.impression);                        // fire from where the ad actually rendered

const truth = await railu.proof.get(iid);               // neutral, exactly-once confirmation
console.log('status:', truth.status, '· signal:', truth.signal);
console.log('report:', await railu.proof.report());
