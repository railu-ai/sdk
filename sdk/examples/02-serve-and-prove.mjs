// 02 — Prove an impression neutrally with the Proof block: mint → fire the tag → read the truth.
// Run: npm i @railu/sdk && node 02-serve-and-prove.mjs
import { Railu } from '@railu/sdk';

const yp = await new Railu().connect.onboard({ role: 'seller' });

const { iid, tags } = await yp.proof.measure();      // mint → iid + ready-to-fire /track tags
await fetch(tags.impression);                        // fire from where the ad actually rendered

const truth = await yp.proof.get(iid);               // neutral, exactly-once confirmation
console.log('status:', truth.status, '· signal:', truth.signal);
console.log('report:', await yp.proof.report());
