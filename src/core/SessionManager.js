import { EventEmitter } from 'node:events';
import { mkdir, readdir, rm } from 'node:fs/promises';
import { join } from 'node:path';
import makeWASocket, {
  Browsers,
  DisconnectReason,
  fetchLatestBaileysVersion,
  makeCacheableSignalKeyStore,
  useMultiFileAuthState,
} from '@whiskeysockets/baileys';
import { Boom } from '@hapi/boom';
import QRCode from 'qrcode';
import { config } from '../config.js';
import { baileysLogger, logger } from '../utils/logger.js';

export class SessionManager extends EventEmitter {
  /** @param {import('../plugins/loader.js').PluginLoader} pluginLoader */
  constructor(pluginLoader) {
    super();
    this.pluginLoader = pluginLoader;
    /** @type {Map<string, object>} */
    this.sessions = new Map();
    /** @type {Map<string, { data: any, expiresAt: number }>} */
    this.groupCache = new Map();
    this.messageHandler = null;
    this._waVersion = null;
  }

  /** @param {import('./MessageHandler.js').MessageHandler} handler */
  setMessageHandler(handler) {
    this.messageHandler = handler;
  }

  /**
   * Fetch and cache group metadata with TTL for maximum speed.
   * @param {import('@whiskeysockets/baileys').WASocket} sock
   * @param {string} jid
   */
  async getGroupMetadata(sock, jid) {
    const cached = this.groupCache.get(jid);
    if (cached && cached.expiresAt > Date.now()) {
      return cached.data;
    }
    try {
      const data = await sock.groupMetadata(jid);
      this.groupCache.set(jid, {
        data,
        expiresAt: Date.now() + config.groupCacheTtlMs,
      });
      return data;
    } catch {
      return cached?.data || null;
    }
  }

  async _getWaVersion() {
    if (this._waVersion) return this._waVersion;
    try {
      const { version } = await fetchLatestBaileysVersion();
      this._waVersion = version;
    } catch {
      this._waVersion = [2, 3000, 1015901307];
    }
    return this._waVersion;
  }

  /** Restore all existing sessions in parallel at startup */
  async restoreAll() {
    await mkdir(config.sessionsDir, { recursive: true });
    const entries = await readdir(config.sessionsDir, { withFileTypes: true });
    const dirs = entries.filter((e) => e.isDirectory()).map((e) => e.name);

    if (dirs.length === 0) {
      logger.info('No saved sessions found');
      return;
    }

    logger.info({ count: dirs.length }, 'Restoring saved sessions in parallel...');
    await Promise.allSettled(
      dirs.map((sessionId) => this.startSession(sessionId, { method: 'qr' }))
    );
  }

  /**
   * Start or reconnect a WhatsApp session.
   * @param {string} rawId
   * @param {{ method?: 'qr' | 'pairing', phoneNumber?: string }} [options]
   */
  async startSession(rawId, options = {}) {
    const sessionId = rawId.trim().replace(/[^a-zA-Z0-9_-]/g, '');
    if (!sessionId) throw new Error('Invalid sessionId');

    const existing = this.sessions.get(sessionId);
    if (existing && existing.status === 'connected') {
      return this.getSessionInfo(sessionId);
    }

    // Clean up any previous socket before starting a fresh one
    if (existing?.sock) {
      try {
        existing.sock.ev.removeAllListeners();
        existing.sock.end(undefined);
      } catch {}
    }
    if (existing?.reconnectTimer) {
      clearTimeout(existing.reconnectTimer);
    }

    const method = options.method === 'pairing' ? 'pairing' : 'qr';
    const phoneNumber = options.phoneNumber ? options.phoneNumber.replace(/[^0-9]/g, '') : '';
    const authDir = join(config.sessionsDir, sessionId);
    await mkdir(authDir, { recursive: true });

    const { state, saveCreds } = await useMultiFileAuthState(authDir);
    const version = await this._getWaVersion();

    /** @type {Map<string, any>} */
    const msgCache = new Map();

    const entry = {
      id: sessionId,
      method,
      phoneNumber,
      status: 'connecting',
      qr: null,
      qrDataUrl: null,
      pairingCode: null,
      user: null,
      reconnectAttempts: existing?.reconnectAttempts || 0,
      reconnectTimer: null,
      startedAt: Date.now(),
      sock: null,
      msgCache,
      manualStop: false,
    };
    this.sessions.set(sessionId, entry);
    this._emitUpdate(entry);

    const sock = makeWASocket({
      version,
      logger: baileysLogger,
      printQRInTerminal: false,
      auth: {
        creds: state.creds,
        keys: makeCacheableSignalKeyStore(state.keys, baileysLogger),
      },
      browser: Browsers.ubuntu('Chrome'),
      syncFullHistory: false,
      markOnlineOnConnect: false,
      generateHighQualityLinkPreview: false,
      connectTimeoutMs: 30_000,
      keepAliveIntervalMs: 25_000,
      cachedGroupMetadata: async (jid) => {
        const cached = this.groupCache.get(jid);
        if (cached && cached.expiresAt > Date.now()) return cached.data;
        return undefined;
      },
      getMessage: async (key) => {
        const cached = msgCache.get(key.id);
        return cached?.message || undefined;
      },
    });

    entry.sock = sock;

    // Request pairing code if requested and not yet registered
    if (method === 'pairing' && !sock.authState.creds.registered) {
      if (!phoneNumber) {
        throw new Error('phoneNumber is required for pairing method');
      }
      setTimeout(async () => {
        try {
          if (entry.manualStop) return;
          const code = await sock.requestPairingCode(phoneNumber);
          entry.pairingCode = code;
          entry.status = 'pairing';
          logger.info({ sessionId, code }, 'Pairing code generated');
          this.emit('session:pairing', { sessionId, code });
          this._emitUpdate(entry);
        } catch (err) {
          logger.error({ sessionId, err: err.message }, 'Failed to request pairing code');
        }
      }, 1500);
    }

    sock.ev.on('creds.update', saveCreds);

    sock.ev.on('connection.update', async (update) => {
      const { connection, lastDisconnect, qr } = update;

      if (qr && method === 'qr') {
        entry.qr = qr;
        entry.status = 'qr';
        try {
          entry.qrDataUrl = await QRCode.toDataURL(qr, { margin: 1, width: 280 });
          const terminalQr = await QRCode.toString(qr, { type: 'terminal', small: true });
          console.log(`\n[${sessionId}] Scan QR Code:\n${terminalQr}`);
        } catch {}
        this.emit('session:qr', { sessionId, qrDataUrl: entry.qrDataUrl });
        this._emitUpdate(entry);
      }

      if (connection === 'open') {
        entry.status = 'connected';
        entry.qr = null;
        entry.qrDataUrl = null;
        entry.pairingCode = null;
        entry.reconnectAttempts = 0;
        entry.user = sock.user || null;
        logger.info({ sessionId, user: entry.user?.id }, 'Session connected');
        this._emitUpdate(entry);
      }

      if (connection === 'close') {
        const statusCode = new Boom(lastDisconnect?.error)?.output?.statusCode;
        const shouldReconnect =
          !entry.manualStop && statusCode !== DisconnectReason.loggedOut;

        entry.status = 'disconnected';
        this._emitUpdate(entry);

        if (statusCode === DisconnectReason.loggedOut) {
          logger.warn({ sessionId }, 'Session logged out, cleaning auth');
          await this.deleteSession(sessionId);
          return;
        }

        if (shouldReconnect && entry.reconnectAttempts < config.maxReconnectAttempts) {
          entry.reconnectAttempts += 1;
          const delay = Math.min(2000 * entry.reconnectAttempts, 15_000);
          logger.warn({ sessionId, attempt: entry.reconnectAttempts, delay }, 'Reconnecting session...');
          entry.reconnectTimer = setTimeout(() => {
            this.startSession(sessionId, { method: entry.method, phoneNumber: entry.phoneNumber })
              .catch((err) => logger.error({ sessionId, err: err.message }, 'Reconnect failed'));
          }, delay);
        } else if (!entry.manualStop) {
          logger.error({ sessionId, statusCode }, 'Max reconnect attempts reached');
        }
      }
    });

    sock.ev.on('groups.update', (updates) => {
      for (const u of updates) {
        if (!u.id) continue;
        const existingGroup = this.groupCache.get(u.id);
        if (existingGroup) {
          existingGroup.data = { ...existingGroup.data, ...u };
          existingGroup.expiresAt = Date.now() + config.groupCacheTtlMs;
        }
      }
    });

    sock.ev.on('messages.upsert', ({ messages, type }) => {
      if (type !== 'notify') return;
      for (const msg of messages) {
        if (msg.key?.id) {
          msgCache.set(msg.key.id, msg);
          if (msgCache.size > config.msgCacheLimit) {
            const oldestKey = msgCache.keys().next().value;
            msgCache.delete(oldestKey);
          }
        }
        if (this.messageHandler) {
          // Fire-and-forget per message for maximum concurrency
          this.messageHandler.handle(sessionId, sock, msg).catch((err) => {
            logger.error({ sessionId, err: err.message }, 'Unhandled message error');
          });
        }
      }
    });

    return this.getSessionInfo(sessionId);
  }

  /** @param {string} sessionId */
  async stopSession(sessionId) {
    const entry = this.sessions.get(sessionId);
    if (!entry) return false;
    entry.manualStop = true;
    clearTimeout(entry.reconnectTimer);
    try {
      entry.sock?.ev.removeAllListeners();
      entry.sock?.end(undefined);
    } catch {}
    entry.status = 'stopped';
    this._emitUpdate(entry);
    return true;
  }

  /** @param {string} sessionId */
  async deleteSession(sessionId) {
    await this.stopSession(sessionId);
    this.sessions.delete(sessionId);
    const authDir = join(config.sessionsDir, sessionId);
    await rm(authDir, { recursive: true, force: true });
    this.emit('session:deleted', { sessionId });
    logger.info({ sessionId }, 'Session deleted');
    return true;
  }

  /**
   * @param {string} sessionId
   * @param {string} to
   * @param {string} text
   */
  async sendText(sessionId, to, text) {
    const entry = this.sessions.get(sessionId);
    if (!entry || entry.status !== 'connected' || !entry.sock) {
      throw new Error(`Session "${sessionId}" is not connected`);
    }
    const jid = to.includes('@') ? to : `${to.replace(/[^0-9]/g, '')}@s.whatsapp.net`;
    return entry.sock.sendMessage(jid, { text });
  }

  getSessionInfo(sessionId) {
    const e = this.sessions.get(sessionId);
    if (!e) return null;
    return {
      id: e.id,
      method: e.method,
      status: e.status,
      user: e.user ? { id: e.user.id, name: e.user.name } : null,
      qrDataUrl: e.qrDataUrl,
      pairingCode: e.pairingCode,
      reconnectAttempts: e.reconnectAttempts,
      startedAt: e.startedAt,
    };
  }

  listSessions() {
    return Array.from(this.sessions.keys()).map((id) => this.getSessionInfo(id));
  }

  _emitUpdate(entry) {
    this.emit('session:update', this.getSessionInfo(entry.id));
  }

  async shutdownAll() {
    await Promise.allSettled(
      Array.from(this.sessions.keys()).map((id) => this.stopSession(id))
    );
  }
}
