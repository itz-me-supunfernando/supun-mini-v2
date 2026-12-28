import { cmd } from '../src/command.js';

cmd(
  {
    pattern: 'session',
    alias: ['sessions', 'sess'],
    desc: 'Inspect active WhatsApp sessions or reload plugins',
    category: 'owner',
    react: '📱',
    fromMe: true,
    use: '.session [list|reload]',
    filename: import.meta.url,
  },
  async (_conn, _mek, _m, { args, reply, sessionManager, pluginLoader }) => {
    const sub = (args[0] || 'list').toLowerCase();

    if (sub === 'list' || sub === 'status') {
      const sessions = sessionManager.listSessions();
      if (sessions.length === 0) {
        return reply('No active sessions.');
      }
      const lines = ['📱 *Active Sessions*', ''];
      for (const s of sessions) {
        const icon =
          s.status === 'connected'
            ? '🟢'
            : s.status === 'qr' || s.status === 'pairing'
              ? '🟡'
              : '🔴';
        lines.push(
          `${icon} *${s.id}* — ${s.status}${s.user?.id ? ` (${s.user.id.split(':')[0]})` : ''}`
        );
      }
      return reply(lines.join('\n'));
    }

    if (sub === 'reload') {
      await pluginLoader.reloadAll();
      return reply(`🔄 Reloaded ${pluginLoader.uniquePlugins.length} plugins.`);
    }

    return reply('Usage: `.session list` | `.session reload`');
  }
);
