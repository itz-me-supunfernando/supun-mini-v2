import { cmd } from '../command.js';
import config from '../config.js';
import { runtime } from '../lib/functions.js';

cmd(
  {
    pattern: 'alive',
    alias: ['bot', 'online'],
    desc: 'Check if bot is online',
    category: 'main',
    react: '🤖',
    use: '.alive',
    filename: import.meta.url,
  },
  async (_conn, _mek, _m, { reply, pushname, sessionId }) => {
    const text =
      `*${config.BOT_NAME}*\n\n` +
      `Hey *${pushname}*!\n` +
      `${config.ALIVE_MSG}\n\n` +
      `• *Session:* ${sessionId}\n` +
      `• *Uptime:* ${runtime(process.uptime())}\n` +
      `• *Prefix:* ${config.PREFIX}`;

    await reply(text);
  }
);
