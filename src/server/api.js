import { readFile } from 'node:fs/promises';
import { resolve } from 'node:path';
import Fastify from 'fastify';
import { config } from '../config.js';
import { logger } from '../utils/logger.js';

/**
 * @param {import('../core/SessionManager.js').SessionManager} sessionManager
 * @param {import('../plugins/loader.js').PluginLoader} pluginLoader
 * @param {import('../core/MessageHandler.js').MessageHandler} messageHandler
 */
export async function startApiServer(sessionManager, pluginLoader, messageHandler) {
  const fastify = Fastify({ logger: false });
  const indexHtmlPath = resolve(process.cwd(), 'public', 'index.html');

  // Serve Web Panel
  fastify.get('/', async (_req, reply) => {
    const html = await readFile(indexHtmlPath, 'utf8');
    return reply.type('text/html; charset=utf-8').send(html);
  });

  // List all sessions
  fastify.get('/api/sessions', async () => ({
    ok: true,
    sessions: sessionManager.listSessions(),
  }));

  // Create / Start a session (QR or Pairing Code)
  fastify.post('/api/sessions', async (req, reply) => {
    const { sessionId, method = 'qr', phoneNumber } = req.body || {};
    if (!sessionId) {
      return reply.code(400).send({ ok: false, error: 'sessionId is required' });
    }
    if (method === 'pairing' && !phoneNumber) {
      return reply.code(400).send({ ok: false, error: 'phoneNumber is required for pairing' });
    }
    const session = await sessionManager.startSession(sessionId, { method, phoneNumber });
    return { ok: true, session };
  });

  // Restart a session
  fastify.post('/api/sessions/:id/restart', async (req, reply) => {
    const { id } = req.params;
    const existing = sessionManager.getSessionInfo(id);
    if (!existing) {
      return reply.code(404).send({ ok: false, error: 'Session not found' });
    }
    await sessionManager.stopSession(id);
    const session = await sessionManager.startSession(id, { method: existing.method });
    return { ok: true, session };
  });

  // Delete a session
  fastify.delete('/api/sessions/:id', async (req) => {
    const { id } = req.params;
    await sessionManager.deleteSession(id);
    return { ok: true, deleted: id };
  });

  // Send a text message from a specific session
  fastify.post('/api/sessions/:id/send', async (req, reply) => {
    const { id } = req.params;
    const { to, text } = req.body || {};
    if (!to || !text) {
      return reply.code(400).send({ ok: false, error: 'to and text are required' });
    }
    try {
      const result = await sessionManager.sendText(id, to, text);
      return { ok: true, messageId: result?.key?.id || null };
    } catch (err) {
      return reply.code(400).send({ ok: false, error: err.message });
    }
  });

  // List loaded plugins
  fastify.get('/api/plugins', async () => ({
    ok: true,
    plugins: pluginLoader.list(),
  }));

  // Reload plugins manually
  fastify.post('/api/plugins/reload', async () => {
    await pluginLoader.reloadAll();
    return { ok: true, count: pluginLoader.uniquePlugins.size };
  });

  // System stats
  fastify.get('/api/stats', async () => {
    const mem = process.memoryUsage();
    return {
      ok: true,
      botName: config.botName,
      uptimeSec: Math.floor(process.uptime()),
      rssMb: Number((mem.rss / 1024 / 1024).toFixed(1)),
      heapMb: Number((mem.heapUsed / 1024 / 1024).toFixed(1)),
      sessionsTotal: sessionManager.sessions.size,
      sessionsConnected: sessionManager.listSessions().filter((s) => s.status === 'connected').length,
      pluginsCount: pluginLoader.uniquePlugins.size,
      totalMessages: messageHandler.totalMessages,
    };
  });

  // Real-time Server-Sent Events (SSE) for Web Panel
  fastify.get('/api/events', (req, reply) => {
    reply.raw.writeHead(200, {
      'Content-Type': 'text/event-stream',
      'Cache-Control': 'no-cache',
      Connection: 'keep-alive',
    });

    const sendEvent = (event, data) => {
      reply.raw.write(`event: ${event}\ndata: ${JSON.stringify(data)}\n\n`);
    };

    // Send initial snapshot
    sendEvent('snapshot', { sessions: sessionManager.listSessions() });

    const onUpdate = (info) => sendEvent('session:update', info);
    const onDeleted = (info) => sendEvent('session:deleted', info);

    sessionManager.on('session:update', onUpdate);
    sessionManager.on('session:deleted', onDeleted);

    const heartbeat = setInterval(() => {
      reply.raw.write(': ping\n\n');
    }, 20_000);

    req.raw.on('close', () => {
      clearInterval(heartbeat);
      sessionManager.off('session:update', onUpdate);
      sessionManager.off('session:deleted', onDeleted);
    });
  });

  await fastify.listen({ port: config.port, host: config.host });
  logger.info({ port: config.port, host: config.host }, 'Fastify API & Web Panel listening');
  return fastify;
}
