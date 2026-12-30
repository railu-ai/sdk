// Where `railu login` keeps its account key: RAILU_CONFIG, else $XDG_CONFIG_HOME/railu/config.json, else
// ~/.config/railu/config.json. Written owner-only (0600). The key never goes in a URL, a log or the shell history.
import { readFileSync, writeFileSync, mkdirSync, chmodSync } from 'node:fs';
import { homedir } from 'node:os';
import { join, dirname } from 'node:path';

export function configPath(env = process.env) {
  if (env.RAILU_CONFIG) return env.RAILU_CONFIG;
  return join(env.XDG_CONFIG_HOME || join(homedir(), '.config'), 'railu', 'config.json');
}
export function readConfig(env = process.env) { try { return JSON.parse(readFileSync(configPath(env), 'utf8')); } catch { return {}; } }
export function writeConfig(cfg, env = process.env) {
  const p = configPath(env); mkdirSync(dirname(p), { recursive: true });
  writeFileSync(p, JSON.stringify(cfg, null, 2) + '\n', { mode: 0o600 }); try { chmodSync(p, 0o600); } catch { /* not every disk has modes */ }
  return p;
}
/** The credential to call with: RAILU_KEY or RAILU_APP_SECRET from the environment, else the signed-in account key. */
export function credential(env = process.env, cfg = readConfig(env)) { return env.RAILU_APP_SECRET || env.RAILU_KEY || cfg.account_key || ''; }
export function baseUrl(env = process.env, cfg = readConfig(env), flag) { return String(flag || env.RAILU_BASE || cfg.base || 'https://api.railu.ai').replace(/\/$/, ''); }
