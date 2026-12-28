import config from './config.js';
import { logger } from './lib/logger.js';
import { PluginLoader } from './lib/pluginLoader.js';
import { SessionManager } from './lib/sessionManager.js';
import { MessageHandler } from './lib/messageHandler.js';
import { startApiServer } from './lib/server.js';
import { startCli } from './lib/cli.js';

async function bootstrap() {
  logger.info(
    { bot: config.BOT_NAME, prefix: config.PREFIX, mode: config.MODE },
    'Booting Supun-MD v5 Multi-Session Bot...'
  );

  const pluginLoader = new PluginLoader(config.PLUGINS_DIR);
  await pluginLoader.init();

  const sessionManager = new SessionManager(pluginLoader);
  const messageHandler = new MessageHandler(sessionManager, pluginLoader);
  sessionManager.setMessageHandler(messageHandler);

  const fastify = await startApiServer(sessionManager, pluginLoader, messageHandler);
  await sessionManager.restoreAll();
  const cli = startCli(sessionManager, pluginLoader, messageHandler);

  const shutdown = async (signal) => {
    logger.info({ signal }, 'Shutting down gracefully...');
    cli?.close();
    pluginLoader.close();
    await sessionManager.shutdownAll();
    await fastify.close();
    process.exit(0);
  };

  process.once('SIGINT', () => shutdown('SIGINT'));
  process.once('SIGTERM', () => shutdown('SIGTERM'));
}

bootstrap().catch((err) => {
  logger.fatal({ err: err.message }, 'Fatal startup error');
  process.exit(1);
});
