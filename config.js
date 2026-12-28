import { existsSync, readFileSync } from 'node:fs';
import { resolve } from 'node:path';

// Lightweight .env loader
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

const config = {
  // Supun-MD v5 Bot Settings
  BOT_NAME: process.env.BOT_NAME || 'SUPUN-MD-V5',
  PREFIX: process.env.PREFIX || '.',
  MODE: process.env.MODE || 'public', // public | private | groups | inbox
  OWNER_NUMBER: process.env.OWNER_NUMBER || '94700000000',
  OWNER_NUMBERS: new Set(parseOwners(process.env.OWNER_NUMBERS || process.env.OWNER_NUMBER || '94700000000')),
  ALIVE_IMG: process.env.ALIVE_IMG || 'https://files.catbox.moe/default-alive.jpg',
  ALIVE_MSG: process.env.ALIVE_MSG || '👋 *Hello! I am alive and running at full speed!*',
  AUTO_READ_STATUS: process.env.AUTO_READ_STATUS === 'true',

  // Server & Multi-Session Performance Settings
  PORT: Number(process.env.PORT || 3000),
  HOST: process.env.HOST || '0.0.0.0',
  SESSIONS_DIR: resolve(process.cwd(), process.env.SESSIONS_DIR || './sessions'),
  PLUGINS_DIR: resolve(process.cwd(), process.env.PLUGINS_DIR || './plugins'),
  LOG_LEVEL: process.env.LOG_LEVEL || 'info',
  BAILEYS_LOG_LEVEL: process.env.BAILEYS_LOG_LEVEL || 'silent',
  MAX_RECONNECT_ATTEMPTS: Number(process.env.MAX_RECONNECT_ATTEMPTS || 5),
  GROUP_CACHE_TTL_MS: Number(process.env.GROUP_CACHE_TTL_MS || 300_000),
  MSG_CACHE_LIMIT: Number(process.env.MSG_CACHE_LIMIT || 200),
};

export default config;
export { config };
