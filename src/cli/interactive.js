import readline from 'node:readline';

/**
 * Lightweight interactive terminal CLI running alongside the HTTP server.
 * @param {import('../core/SessionManager.js').SessionManager} sessionManager
 * @param {import('../plugins/loader.js').PluginLoader} pluginLoader
 * @param {import('../core/MessageHandler.js').MessageHandler} messageHandler
 */
export function startCli(sessionManager, pluginLoader, messageHandler) {
  if (!process.stdin.isTTY) return null;

  const rl = readline.createInterface({
    input: process.stdin,
    output: process.stdout,
    prompt: 'supun-mini> ',
  });

  console.log('\n💡 CLI ready. Type "help" for commands.\n');
  rl.prompt();

  rl.on('line', async (line) => {
    const parts = line.trim().split(/\s+/);
    const cmd = (parts[0] || '').toLowerCase();

    try {
      if (cmd === 'help') {
        console.log([
          'Commands:',
          '  list                  - List all sessions',
          '  new <id> [phone]      - Start QR session (or Pairing if phone provided)',
          '  del <id>              - Delete session & auth folder',
          '  reload                - Hot-reload plugins',
          '  stats                 - Show memory & message stats',
          '  exit                  - Shutdown bot',
        ].join('\n'));
      } else if (cmd === 'list') {
        const list = sessionManager.listSessions();
        console.table(
          list.map((s) => ({
            id: s.id,
            status: s.status,
            method: s.method,
            user: s.user?.id || '-',
            pairingCode: s.pairingCode || '-',
          }))
        );
      } else if (cmd === 'new') {
        const [, id, phone] = parts;
        if (!id) {
          console.log('Usage: new <id> [phoneNumber]');
        } else {
          const method = phone ? 'pairing' : 'qr';
          await sessionManager.startSession(id, { method, phoneNumber: phone });
          console.log(`Starting session "${id}" (${method})...`);
        }
      } else if (cmd === 'del') {
        const [, id] = parts;
        if (!id) {
          console.log('Usage: del <id>');
        } else {
          await sessionManager.deleteSession(id);
          console.log(`Deleted session "${id}"`);
        }
      } else if (cmd === 'reload') {
        await pluginLoader.reloadAll();
        console.log(`Reloaded ${pluginLoader.uniquePlugins.size} plugins.`);
      } else if (cmd === 'stats') {
        const mem = (process.memoryUsage().rss / 1024 / 1024).toFixed(1);
        console.log(
          `Uptime: ${Math.floor(process.uptime())}s | RSS: ${mem}MB | Sessions: ${sessionManager.sessions.size} | Messages: ${messageHandler.totalMessages}`
        );
      } else if (cmd === 'exit') {
        process.emit('SIGINT');
        return;
      } else if (cmd) {
        console.log(`Unknown command "${cmd}". Type "help".`);
      }
    } catch (err) {
      console.error('CLI Error:', err.message);
    }

    rl.prompt();
  });

  return rl;
}
