import os from 'node:os';
import { cmd } from '../command.js';
import config from '../config.js';
import { runtime } from '../lib/functions.js';

cmd(
  {
    pattern: 'system',
    alias: ['status', 'info', 'sys'],
    desc: 'Show system, memory, and multi-session stats',
    category: 'main',
    react: '🖥️',
    use: '.system',
    filename: import.meta.url,
  },
  async (_conn, _mek, _m, { reply, sessionManager }) => {
    const mem = process.memoryUsage();
    const rssMb = (mem.rss / 1024 / 1024).toFixed(1);
    const heapMb = (mem.heapUsed / 1024 / 1024).toFixed(1);
    const connected = sessionManager
      .listSessions()
      .filter((s) => s.status === 'connected').length;

    await reply(
      `🖥️ *${config.BOT_NAME} System*\n\n` +
        `• *Uptime:* ${runtime(process.uptime())}\n` +
        `• *RAM (RSS / Heap):* ${rssMb} MB / ${heapMb} MB\n` +
        `• *Platform:* ${os.platform()} (${os.arch()})\n` +
        `• *Node.js:* ${process.version}\n` +
        `• *Sessions:* ${connected}/${sessionManager.sessions.size} connected`
    );
  }
);
