export default {
  command: 'ping',
  aliases: ['speed', 'p'],
  category: 'general',
  description: 'Check bot response speed, uptime, and memory usage',

  async execute(ctx) {
    const start = performance.now();
    await ctx.react('⚡');
    const latency = (performance.now() - start).toFixed(2);
    const rssMb = (process.memoryUsage().rss / 1024 / 1024).toFixed(1);
    const uptime = Math.floor(process.uptime());

    await ctx.reply(
      `⚡ *Pong!*\n` +
      `• *Session:* ${ctx.sessionId}\n` +
      `• *Speed:* ${latency} ms\n` +
      `• *RAM:* ${rssMb} MB\n` +
      `• *Uptime:* ${uptime}s`
    );
  },
};
