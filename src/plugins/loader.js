import { watch } from 'node:fs';
import { mkdir, readdir } from 'node:fs/promises';
import { join, extname } from 'node:path';
import { pathToFileURL } from 'node:url';
import { logger } from '../utils/logger.js';

export class PluginLoader {
  /** @param {string} pluginsDir */
  constructor(pluginsDir) {
    this.pluginsDir = pluginsDir;
    /** @type {Map<string, object>} */
    this.commands = new Map();
    /** @type {Map<string, object>} */
    this.uniquePlugins = new Map();
    this._watcher = null;
    this._reloadTimer = null;
  }

  async init() {
    await mkdir(this.pluginsDir, { recursive: true });
    await this.reloadAll();
    this._startWatcher();
  }

  async reloadAll() {
    const files = await readdir(this.pluginsDir);
    const nextCommands = new Map();
    const nextUnique = new Map();

    for (const file of files) {
      if (extname(file) !== '.js') continue;
      const fullPath = join(this.pluginsDir, file);
      try {
        // Cache-busting query string for ESM hot-reload
        const fileUrl = `${pathToFileURL(fullPath).href}?t=${Date.now()}`;
        const mod = await import(fileUrl);
        const plugin = mod.default;
        if (!plugin || !plugin.command || typeof plugin.execute !== 'function') {
          logger.warn({ file }, 'Skipped invalid plugin (missing command or execute)');
          continue;
        }

        const primary = plugin.command.toLowerCase();
        nextCommands.set(primary, plugin);
        nextUnique.set(primary, plugin);

        if (Array.isArray(plugin.aliases)) {
          for (const alias of plugin.aliases) {
            nextCommands.set(String(alias).toLowerCase(), plugin);
          }
        }
      } catch (err) {
        logger.error({ file, err: err.message }, 'Failed to load plugin');
      }
    }

    this.commands = nextCommands;
    this.uniquePlugins = nextUnique;
    logger.info({ count: this.uniquePlugins.size }, 'Plugins loaded');
  }

  /** @param {string} cmd */
  get(cmd) {
    return this.commands.get(cmd.toLowerCase());
  }

  list() {
    return Array.from(this.uniquePlugins.values()).map((p) => ({
      command: p.command,
      aliases: p.aliases || [],
      category: p.category || 'general',
      description: p.description || '',
      ownerOnly: Boolean(p.ownerOnly),
      groupOnly: Boolean(p.groupOnly),
    }));
  }

  _startWatcher() {
    if (this._watcher) return;
    try {
      this._watcher = watch(this.pluginsDir, (_eventType, filename) => {
        if (!filename || !filename.endsWith('.js')) return;
        clearTimeout(this._reloadTimer);
        this._reloadTimer = setTimeout(() => {
          logger.info({ filename }, 'Plugin change detected, hot-reloading...');
          this.reloadAll().catch((err) =>
            logger.error({ err: err.message }, 'Hot-reload failed')
          );
        }, 250);
      });
    } catch (err) {
      logger.warn({ err: err.message }, 'Plugin watcher unavailable');
    }
  }

  close() {
    clearTimeout(this._reloadTimer);
    if (this._watcher) {
      this._watcher.close();
      this._watcher = null;
    }
  }
}
