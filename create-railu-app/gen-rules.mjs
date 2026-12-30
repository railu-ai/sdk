// Writes create-railu-app/rules.json from Railu's one list of app rules (src/builder-insight.js BUILDER_RULES), so a
// published starter carries them without the repository. test/create-railu-app.test.mjs fails when it drifts.
//   node create-railu-app/gen-rules.mjs
import { writeFileSync } from 'node:fs';
import { BUILDER_RULES } from '../src/builder-insight.js';
export const rulesJson = () => JSON.stringify(BUILDER_RULES.map(({ id, rule, how }) => ({ id, rule, how })), null, 1) + '\n';
if (import.meta.url === 'file://' + process.argv[1]) { writeFileSync(new URL('./rules.json', import.meta.url), rulesJson()); console.log('wrote create-railu-app/rules.json'); }
