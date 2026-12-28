import { config } from '../config.js';
import { logger } from '../utils/logger.js';

/**
 * Extract plain text body from any common Baileys message type.
 * @param {import('@whiskeysockets/baileys').proto.IMessage | null | undefined} m
 */
function extractText(m) {
  if (!m) return '';
  if (m.conversation) return m.conversation;
  if (m.extendedTextMessage?.text) return m.extendedTextMessage.text;
  if (m.imageMessage?.caption) return m.imageMessage.caption;
  if (m.videoMessage?.caption) return m.videoMessage.caption;
  if (m.documentMessage?.caption) return m.documentMessage.caption;
  if (m.buttonsResponseMessage?.selectedButtonId) return m.buttonsResponseMessage.selectedButtonId;
  if (m.listResponseMessage?.singleSelectReply?.selectedRowId) {
    return m.listResponseMessage.singleSelectReply.selectedRowId;
  }
  if (m.templateButtonReplyMessage?.selectedId) return m.templateButtonReplyMessage.selectedId;
  return '';
}

export class MessageHandler {
  /**
   * @param {import('./SessionManager.js').SessionManager} sessionManager
   * @param {import('../plugins/loader.js').PluginLoader} pluginLoader
   */
  constructor(sessionManager, pluginLoader) {
    this.sessionManager = sessionManager;
    this.pluginLoader = pluginLoader;
    this.totalMessages = 0;
  }

  /**
   * Fast non-blocking message dispatcher.
   * @param {string} sessionId
   * @param {import('@whiskeysockets/baileys').WASocket} sock
   * @param {import('@whiskeysockets/baileys').WAMessage} msg
   */
  async handle(sessionId, sock, msg) {
    if (!msg.message) return;
    const from = msg.key.remoteJid;
    if (!from || from === 'status@broadcast') return;

    this.totalMessages += 1;

    // Unwrap ephemeral / viewOnce wrappers if present
    const innerMsg =
      msg.message.ephemeralMessage?.message ||
      msg.message.viewOnceMessage?.message ||
      msg.message.viewOnceMessageV2?.message ||
      msg.message;

    const body = extractText(innerMsg).trim();
    if (!body || !body.startsWith(config.prefix)) return;

    const withoutPrefix = body.slice(config.prefix.length).trim();
    if (!withoutPrefix) return;

    const spaceIdx = withoutPrefix.search(/\s/);
    const commandName = (spaceIdx === -1 ? withoutPrefix : withoutPrefix.slice(0, spaceIdx)).toLowerCase();
    const rawArgs = spaceIdx === -1 ? '' : withoutPrefix.slice(spaceIdx + 1).trim();

    const plugin = this.pluginLoader.get(commandName);
    if (!plugin) return;

    const isGroup = from.endsWith('@g.us');
    const sender = isGroup ? msg.key.participant || from : from;
    const senderNumber = sender.split('@')[0].split(':')[0];
    const isOwner = msg.key.fromMe || config.ownerNumbers.has(senderNumber);

    if (plugin.ownerOnly && !isOwner) {
      await sock.sendMessage(from, { text: '⛔ Owner only command.' }, { quoted: msg });
      return;
    }

    if (plugin.groupOnly && !isGroup) {
      await sock.sendMessage(from, { text: '👥 Group only command.' }, { quoted: msg });
      return;
    }

    const args = rawArgs ? rawArgs.split(/\s+/) : [];
    const ctx = {
      sessionId,
      sock,
      msg,
      from,
      sender,
      senderNumber,
      isGroup,
      isOwner,
      command: commandName,
      args,
      text: rawArgs,
      body,
      receivedAt: Date.now(),
      sessionManager: this.sessionManager,
      pluginLoader: this.pluginLoader,
      reply: (content, options = {}) => {
        const payload = typeof content === 'string' ? { text: content } : content;
        return sock.sendMessage(from, payload, { quoted: msg, ...options });
      },
      react: (emoji) =>
        sock.sendMessage(from, { react: { text: emoji, key: msg.key } }),
    };

    try {
      await plugin.execute(ctx);
    } catch (err) {
      logger.error({ sessionId, command: commandName, err: err.message }, 'Plugin execution error');
      await sock.sendMessage(from, { text: `❌ Error: ${err.message}` }, { quoted: msg }).catch(() => {});
    }
  }
}
