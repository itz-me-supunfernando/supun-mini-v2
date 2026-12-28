import { config } from '../src/config.js';

export default {
  command: 'menu',
  aliases: ['help', 'cmd'],
  category: 'general',
  description: 'Show all available commands grouped by category',

  async execute(ctx) {
    const plugins = ctx.pluginLoader.list();
    const grouped = new Map();

    for (const p of plugins) {
      if (!grouped.has(p.category)) grouped.set(p.category, []);
      grouped.get(p.category).push(p);
    }

    const lines = [
      `🤖 *${config.botName}*`,
      `• *Session:* ${ctx.sessionId}`,
      `• *Prefix:* ${config.prefix}`,
      '',
    ];

    for (const [category, items] of grouped.entries()) {
      lines.push(`*── ${category.toUpperCase()} ──*`);
      for (const item of items) {
        const aliases = item.aliases.length ? ` (${item.aliases.join(', ')})` : '';
        lines.push(`• \`${config.prefix}${item.command}\`${aliases} — ${item.description}`);
      }
      lines.push('');
    }

    await ctx.reply(lines.join('\n').trim());
  },
};
