import { downloadContentFromMessage, getContentType, jidNormalizedUser } from '@whiskeysockets/baileys';

async function downloadMedia(msgContent, type) {
  const mediaType = type.replace('Message', '');
  const stream = await downloadContentFromMessage(msgContent, mediaType);
  const chunks = [];
  for await (const chunk of stream) {
    chunks.push(chunk);
  }
  return Buffer.concat(chunks);
}

/**
 * Supun-MD v5 `sms(conn, mek)` message serializer.
 * @param {import('@whiskeysockets/baileys').WASocket} conn
 * @param {import('@whiskeysockets/baileys').WAMessage} mek
 */
export function sms(conn, mek) {
  const m = { ...mek };

  if (m.key) {
    m.id = m.key.id;
    m.isBot = m.id?.startsWith('BAE5') && m.id.length === 16;
    m.chat = m.key.remoteJid;
    m.fromMe = Boolean(m.key.fromMe);
    m.isGroup = Boolean(m.chat?.endsWith('@g.us'));
    m.sender = m.fromMe
      ? jidNormalizedUser(conn.user?.id || '')
      : m.isGroup
        ? jidNormalizedUser(m.key.participant || '')
        : jidNormalizedUser(m.chat || '');
  }

  if (m.message) {
    const rawType = getContentType(m.message);
    const unwrapped =
      rawType === 'viewOnceMessage' || rawType === 'viewOnceMessageV2' || rawType === 'ephemeralMessage'
        ? m.message[rawType]?.message
        : m.message;

    m.type = getContentType(unwrapped) || rawType;
    m.msg = unwrapped?.[m.type] || {};
    m.body =
      m.type === 'conversation'
        ? unwrapped.conversation
        : m.type === 'extendedTextMessage'
          ? m.msg?.text
          : m.type === 'imageMessage' || m.type === 'videoMessage' || m.type === 'documentMessage'
            ? m.msg?.caption || ''
            : m.type === 'buttonsResponseMessage'
              ? m.msg?.selectedButtonId || ''
              : m.type === 'listResponseMessage'
                ? m.msg?.singleSelectReply?.selectedRowId || ''
                : m.type === 'templateButtonReplyMessage'
                  ? m.msg?.selectedId || ''
                  : '';

    const contextInfo = m.msg?.contextInfo || {};
    m.mentionedJid = contextInfo.mentionedJid || [];
    m.quoted = contextInfo.quotedMessage || null;

    if (m.quoted) {
      let qType = getContentType(m.quoted);
      let qMsg = m.quoted[qType];
      if (qType === 'viewOnceMessage' || qType === 'viewOnceMessageV2') {
        qMsg = qMsg?.message;
        qType = getContentType(qMsg);
        qMsg = qMsg?.[qType];
      }
      m.quoted = {
        type: qType,
        msg: qMsg,
        id: contextInfo.stanzaId,
        chat: contextInfo.remoteJid || m.chat,
        sender: jidNormalizedUser(contextInfo.participant || ''),
        text:
          qType === 'conversation'
            ? m.quoted.conversation
            : qMsg?.text || qMsg?.caption || qMsg?.contentText || '',
        fakeObj: {
          key: {
            remoteJid: contextInfo.remoteJid || m.chat,
            fromMe: contextInfo.participant === jidNormalizedUser(conn.user?.id || ''),
            id: contextInfo.stanzaId,
          },
          message: contextInfo.quotedMessage,
        },
        download: () => downloadMedia(qMsg, qType),
      };
    }

    m.download = () => downloadMedia(m.msg, m.type);
  }

  m.reply = (content, id = m.chat, option = { mentions: [m.sender] }) => {
    const payload = typeof content === 'string' ? { text: content, ...option } : content;
    return conn.sendMessage(id, payload, { quoted: mek });
  };

  m.react = (emoji) =>
    conn.sendMessage(m.chat, { react: { text: emoji, key: mek.key } });

  return m;
}
