import { getContentType, jidNormalizedUser } from '@whiskeysockets/baileys';
import { onListeners } from '../command.js';
import { config } from '../config.js';
import { logger } from '../utils/logger.js';

/**
 * Extract plain text body from any common Baileys message type.
 * @param {import('@whiskeysockets/baileys').proto.IMessage | null | undefined} m
 * @param {string | undefined} type
 */
function extractBody(m, type) {
  if (!m) return '';
  if (type === 'conversation') return m.conversation || '';
  if (type === 'extendedTextMessage') return m.extendedTextMessage?.text || '';
  if (type === 'imageMessage') return m.imageMessage?.caption || '';
  if (type === 'videoMessage') return m.videoMessage?.caption || '';
  if (type === 'documentMessage') return m.documentMessage?.caption || '';
  if (type === 'buttonsResponseMessage') return m.buttonsResponseMessage?.selectedButtonId || '';
  if (type === 'listResponseMessage') return m.listResponseMessage?.singleSelectReply?.selectedRowId || '';
  if (type === 'templateButtonReplyMessage') return m.templateButtonReplyMessage?.selectedId || '';
  return (
    m.conversation ||
    m.extendedTextMessage?.text ||
    m.imageMessage?.caption ||
    m.videoMessage?.caption ||
    ''
  );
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
   * Fast Supun-MD v5 compatible message dispatcher.
   * @param {string} sessionId
   * @param {import('@whiskeysockets/baileys').WASocket} sock
   * @param {import('@whiskeysockets/baileys').WAMessage} mek
   */
  async handle(sessionId, sock, mek) {
    if (!mek.message) return;
    const from = mek.key.remoteJid;
    if (!from || from === 'status@broadcast') return;

    this.totalMessages += 1;

    // Unwrap ephemeral / viewOnce wrappers
    const messageContent =
      mek.message.ephemeralMessage?.message ||
      mek.message.viewOnceMessage?.message ||
      mek.message.viewOnceMessageV2?.message ||
      mek.message;

    const type = getContentType(messageContent);
    const body = extractBody(messageContent, type).trim();
    const isCmd = body.startsWith(config.prefix);

    const withoutPrefix = isCmd ? body.slice(config.prefix.length).trim() : '';
    const spaceIdx = withoutPrefix.search(/\s/);
    const command = isCmd
      ? (spaceIdx === -1 ? withoutPrefix : withoutPrefix.slice(0, spaceIdx)).toLowerCase()
      : '';
    const q = isCmd && spaceIdx !== -1 ? withoutPrefix.slice(spaceIdx + 1).trim() : '';
    const args = q ? q.split(/\s+/) : [];

    const isGroup = from.endsWith('@g.us');
    const sender = mek.key.fromMe
      ? jidNormalizedUser(sock.user?.id || '')
      : isGroup
        ? mek.key.participant || from
        : from;
    const senderNumber = sender.split('@')[0].split(':')[0];
    const botNumber = jidNormalizedUser(sock.user?.id || '').split('@')[0].split(':')[0];
    const botNumber2 = jidNormalizedUser(sock.user?.id || '');
    const pushname = mek.pushName || 'User';
    const isMe = botNumber === senderNumber || Boolean(mek.key.fromMe);
    const isOwner = isMe || config.ownerNumbers.has(senderNumber);

    const plugin = isCmd && command ? this.pluginLoader.get(command) : null;

    // Fast path: skip groupMetadata fetch if neither a command nor an `on` listener will run
    if (!plugin && onListeners.length === 0) return;

    let groupMetadata = null;
    let groupName = '';
    let participants = [];
    let groupAdmins = [];
    let isBotAdmins = false;
    let isAdmins = false;

    if (isGroup) {
      groupMetadata = await this.sessionManager.getGroupMetadata(sock, from);
      if (groupMetadata) {
        groupName = groupMetadata.subject || '';
        participants = groupMetadata.participants || [];
        groupAdmins = participants.filter((p) => p.admin !== null).map((p) => p.id);
        isBotAdmins = groupAdmins.includes(botNumber2);
        isAdmins = groupAdmins.includes(sender);
      }
    }

    const quoted = messageContent?.[type]?.contextInfo?.quotedMessage || null;
    const reply = (content, options = {}) => {
      const payload = typeof content === 'string' ? { text: content } : content;
      return sock.sendMessage(from, payload, { quoted: mek, ...options });
    };
    const react = (emoji) =>
      sock.sendMessage(from, { react: { text: emoji, key: mek.key } });

    const m = {
      ...mek,
      chat: from,
      sender,
      pushName: pushname,
      type,
      body,
      quoted,
      reply,
      react,
    };

    const context = {
      from,
      l: logger,
      quoted,
      body,
      isCmd,
      command,
      args,
      q,
      isGroup,
      sender,
      senderNumber,
      botNumber2,
      botNumber,
      pushname,
      isMe,
      isOwner,
      groupMetadata,
      groupName,
      participants,
      groupAdmins,
      isBotAdmins,
      isAdmins,
      reply,
      react,
      sessionId,
      sessionManager: this.sessionManager,
      pluginLoader: this.pluginLoader,
    };

    // Execute matching command
    if (plugin) {
      if (plugin.fromMe && !isOwner) {
        await reply('⛔ Owner only command.');
        return;
      }
      if (plugin.groupOnly && !isGroup) {
        await reply('👥 Group only command.');
        return;
      }
      if (plugin.react) {
        react(plugin.react).catch(() => {});
      }
      try {
        await plugin.function(sock, mek, m, context);
      } catch (err) {
        logger.error({ sessionId, command, err: err.message }, 'Plugin execution error');
        await reply(`❌ Error: ${err.message}`).catch(() => {});
      }
    }

    // Execute `on` event listeners (e.g. on: 'body' | 'text' | 'image')
    for (const listener of onListeners) {
      const match =
        (listener.on === 'body' && body) ||
        (listener.on === 'text' && body) ||
        listener.on === type;
      if (!match) continue;
      try {
        await listener.function(sock, mek, m, context);
      } catch (err) {
        logger.error({ sessionId, on: listener.on, err: err.message }, 'Listener error');
      }
    }
  }
}
