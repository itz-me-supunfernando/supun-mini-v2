import { existsSync, readFileSync } from 'node:fs';
import { resolve } from 'node:path';

// Lightweight .env loader (avoids extra dotenv dependency)
const envPath = resolve(process.cwd(), '.env');
if (existsSync(envPath)) {
  const lines = readFileSync(envPath, 'utf8').split(/\r?\n/);
  for (const line of lines) {
    const trimmed = line.trim();
    if (!trimmed || trimmed.startsWith('#')) continue;
    const eqIdx = trimmed.indexOf('=');
    if (eqIdx === -1) continue;
    const key = trimmed.slice(0, eqIdx).trim();
    const val = trimmed.slice(eqIdx + 1).trim();
    if (!(key in process.env)) {
      process.env[key] = val;
    }
  }
}

const parseOwners = (raw) =>
  (raw || '')
    .split(',')
    .map((n) => n.replace(/[^0-9]/g, ''))
    .filter(Boolean);

export const config = {
  port: Number(process.env.PORT || 3000),
  host: process.env.HOST || '0.0.0.0',
  prefix: process.env.PREFIX || '.',
  botName: process.env.BOT_NAME || 'Supun-Mini-V2',
  ownerNumbers: new Set(parseOwners(process.env.OWNER_NUMBERS)),
  sessionsDir: resolve(process.cwd(), process.env.SESSIONS_DIR || './sessions'),
  pluginsDir: resolve(process.cwd(), process.env.PLUGINS_DIR || './plugins'),
  logLevel: process.env.LOG_LEVEL || 'info',
  baileysLogLevel: process.env.BAILEYS_LOG_LEVEL || 'silent',
  maxReconnectAttempts: Number(process.env.MAX_RECONNECT_ATTEMPTS || 5),
  groupCacheTtlMs: Number(process.env.GROUP_CACHE_TTL_MS || 300_000),
  msgCacheLimit: Number(process.env.MSG_CACHE_LIMIT || 200),
};
