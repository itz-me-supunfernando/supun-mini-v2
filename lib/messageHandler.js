import { jidNormalizedUser } from '@whiskeysockets/baileys';
import { onListeners } from '../command.js';
import config from '../config.js';
import { getGroupAdmins } from './functions.js';
import { logger } from './logger.js';
import { sms } from './msg.js';

export class MessageHandler {
  /**
   * @param {import('./sessionManager.js').SessionManager} sessionManager
   * @param {import('./pluginLoader.js').PluginLoader} pluginLoader
   */
  constructor(sessionManager, pluginLoader) {
    this.sessionManager = sessionManager;
    this.pluginLoader = pluginLoader;
    this.totalMessages = 0;
  }

  /**
   * Supun-MD v5 fast message handler using sms(conn, mek).
   * @param {string} sessionId
   * @param {import('@whiskeysockets/baileys').WASocket} conn
   * @param {import('@whiskeysockets/baileys').WAMessage} mek
   */
  async handle(sessionId, conn, mek) {
    if (!mek.message) return;
    const remoteJid = mek.key.remoteJid;
    if (!remoteJid) return;

    if (remoteJid === 'status@broadcast') {
      if (config.AUTO_READ_STATUS) {
        conn.readMessages([mek.key]).catch(() => {});
      }
      return;
    }

    this.totalMessages += 1;

    const m = sms(conn, mek);
    const from = m.chat;
    const body = (m.body || '').trim();
    const isCmd = body.startsWith(config.PREFIX);

    const withoutPrefix = isCmd ? body.slice(config.PREFIX.length).trim() : '';
    const spaceIdx = withoutPrefix.search(/\s/);
    const command = isCmd
      ? (spaceIdx === -1 ? withoutPrefix : withoutPrefix.slice(0, spaceIdx)).toLowerCase()
      : '';
    const q = isCmd && spaceIdx !== -1 ? withoutPrefix.slice(spaceIdx + 1).trim() : '';
    const args = q ? q.split(/\s+/) : [];

    const isGroup = m.isGroup;
    const sender = m.sender;
    const senderNumber = sender.split('@')[0].split(':')[0];
    const botNumber2 = jidNormalizedUser(conn.user?.id || '');
    const botNumber = botNumber2.split('@')[0].split(':')[0];
    const pushname = mek.pushName || 'User';
    const isMe = botNumber === senderNumber || m.fromMe;
    const isOwner = isMe || config.OWNER_NUMBERS.has(senderNumber);

    // Mode guard (public | private | groups | inbox)
    if (!isOwner) {
      if (config.MODE === 'private') return;
      if (config.MODE === 'groups' && !isGroup) return;
      if (config.MODE === 'inbox' && isGroup) return;
    }

    const plugin = isCmd && command ? this.pluginLoader.get(command) : null;
    if (!plugin && onListeners.length === 0) return;

    let groupMetadata = null;
    let groupName = '';
    let participants = [];
    let groupAdmins = [];
    let isBotAdmins = false;
    let isAdmins = false;

    if (isGroup) {
      groupMetadata = await this.sessionManager.getGroupMetadata(conn, from);
      if (groupMetadata) {
        groupName = groupMetadata.subject || '';
        participants = groupMetadata.participants || [];
        groupAdmins = getGroupAdmins(participants);
        isBotAdmins = groupAdmins.includes(botNumber2);
        isAdmins = groupAdmins.includes(sender);
      }
    }

    const reply = m.reply;
    const react = m.react;

    const context = {
      from,
      l: logger,
      quoted: m.quoted,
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
        await plugin.function(conn, mek, m, context);
      } catch (err) {
        logger.error({ sessionId, command, err: err.message }, 'Plugin execution error');
        await reply(`❌ Error: ${err.message}`).catch(() => {});
      }
    }

    for (const listener of onListeners) {
      const match =
        (listener.on === 'body' && body) ||
        (listener.on === 'text' && body) ||
        listener.on === m.type;
      if (!match) continue;
      try {
        await listener.function(conn, mek, m, context);
      } catch (err) {
        logger.error({ sessionId, on: listener.on, err: err.message }, 'Listener error');
      }
    }
  }
}
