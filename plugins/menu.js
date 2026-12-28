import { cmd, commands } from '../src/command.js';
import { config } from '../src/config.js';

cmd(
  {
    pattern: 'menu',
    alias: ['help', 'cmd', 'list'],
    desc: 'Show all available commands grouped by category',
    category: 'main',
    react: '📜',
    use: '.menu',
    filename: import.meta.url,
  },
  async (_conn, _mek, _m, { reply, pushname, sessionId }) => {
    const grouped = new Map();

    for (const c of commands) {
      if (!c.pattern || c.dontAddCommandList) continue;
      const cat = c.category || 'misc';
      if (!grouped.has(cat)) grouped.set(cat, []);
      grouped.get(cat).push(c);
    }

    const lines = [
      `👋 *Hello ${pushname}!*`,
      `🤖 *${config.botName}*`,
      `• *Session:* ${sessionId}`,
      `• *Prefix:* ${config.prefix}`,
      '',
    ];

    for (const [category, items] of grouped.entries()) {
      lines.push(`*── ${category.toUpperCase()} ──*`);
      for (const item of items) {
        const aliases = item.alias?.length ? ` (${item.alias.join(', ')})` : '';
        lines.push(`• \`${config.prefix}${item.pattern}\`${aliases} — ${item.desc}`);
      }
      lines.push('');
    }

    await reply(lines.join('\n').trim());
  }
);
