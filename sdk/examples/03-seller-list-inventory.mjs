// 03 — Stand up a seller: identity → property → inventory → confirm you're in the directory.
// Run: npm i @railu/sdk && node 03-seller-list-inventory.mjs
import { Railu } from '@railu/sdk';

const yp = await new Railu().connect.onboard({ role: 'seller' });

await yp.seller.set({ name: 'Acme Media', handle: 'acme-' + Date.now().toString(36), publisher_domain: 'acme.example' });
const prop = await yp.property.create({ name: 'Acme TV', property_type: 'ctv_app', bundle: 'com.acme.tv' });
await yp.inventory.create({ name: 'CTV Preroll', format: 'video', floor_cpm: 18, property_id: prop.property_id });

console.log('directory:', await yp.seller.directory());
