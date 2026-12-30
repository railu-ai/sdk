// The SDK the CLI is built on (@railu/sdk). Installed from npm it resolves as a dependency; run from the Railu repo
// (cli/ beside sdk/) it uses the repo's own build, so the CLI and the contract never drift apart in development.
let mod;
try { mod = await import('@railu/sdk'); } catch { mod = await import(new URL('../../sdk/dist/index.js', import.meta.url).href); }
export const { Railu, RailuError, verifyWebhook, verifyReceipt } = mod;
