import { config } from './config.js';
import { logger } from './utils/logger.js';
import { PluginLoader } from './plugins/loader.js';
import { SessionManager } from './core/SessionManager.js';
import { MessageHandler } from './core/MessageHandler.js';
import { startApiServer } from './server/api.js';
import { startCli } from './cli/interactive.js';

async function bootstrap() {
  logger.info({ bot: config.botName, prefix: config.prefix }, 'Booting multi-session WhatsApp bot...');

  const pluginLoader = new PluginLoader(config.pluginsDir);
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
