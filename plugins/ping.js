import { cmd } from '../src/command.js';

cmd(
  {
    pattern: 'ping',
    alias: ['speed', 'p'],
    desc: 'Check bot response speed, RAM, and uptime',
    category: 'main',
    react: '⚡',
    use: '.ping',
    filename: import.meta.url,
  },
  async (_conn, _mek, _m, { reply, sessionId }) => {
    const start = performance.now();
    const rssMb = (process.memoryUsage().rss / 1024 / 1024).toFixed(1);
    const uptime = Math.floor(process.uptime());
    const latency = (performance.now() - start).toFixed(2);

    await reply(
      `⚡ *Pong!*\n` +
        `• *Session:* ${sessionId}\n` +
        `• *Speed:* ${latency} ms\n` +
        `• *RAM:* ${rssMb} MB\n` +
        `• *Uptime:* ${uptime}s`
    );
  }
);
