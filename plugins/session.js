export default {
  command: 'session',
  aliases: ['sessions', 'sess'],
  category: 'owner',
  description: 'Inspect or manage active WhatsApp sessions',
  ownerOnly: true,

  async execute(ctx) {
    const sub = (ctx.args[0] || 'list').toLowerCase();
    const sessions = ctx.sessionManager.listSessions();

    if (sub === 'list' || sub === 'status') {
      if (sessions.length === 0) {
        return ctx.reply('No active sessions.');
      }
      const lines = ['📱 *Active Sessions*', ''];
      for (const s of sessions) {
        const icon = s.status === 'connected' ? '🟢' : s.status === 'qr' || s.status === 'pairing' ? '🟡' : '🔴';
        lines.push(`${icon} *${s.id}* — ${s.status}${s.user?.id ? ` (${s.user.id.split(':')[0]})` : ''}`);
      }
      return ctx.reply(lines.join('\n'));
    }

    if (sub === 'reload') {
      await ctx.pluginLoader.reloadAll();
      return ctx.reply(`🔄 Reloaded ${ctx.pluginLoader.uniquePlugins.size} plugins.`);
    }

    return ctx.reply('Usage: `.session list` | `.session reload`');
  },
};
