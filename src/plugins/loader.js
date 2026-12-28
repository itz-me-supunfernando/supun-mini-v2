import { watch } from 'node:fs';
import { mkdir, readdir } from 'node:fs/promises';
import { join, extname } from 'node:path';
import { pathToFileURL } from 'node:url';
import { clearCommands, commandMap, commands, onListeners } from '../command.js';
import { logger } from '../utils/logger.js';

export class PluginLoader {
  /** @param {string} pluginsDir */
  constructor(pluginsDir) {
    this.pluginsDir = pluginsDir;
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
    clearCommands();

    for (const file of files) {
      if (extname(file) !== '.js') continue;
      const fullPath = join(this.pluginsDir, file);
      try {
        // Cache-busting query string for ESM hot-reload
        const fileUrl = `${pathToFileURL(fullPath).href}?t=${Date.now()}`;
        await import(fileUrl);
      } catch (err) {
        logger.error({ file, err: err.message }, 'Failed to load plugin');
      }
    }

    logger.info(
      { commands: commands.length, listeners: onListeners.length },
      'Plugins loaded'
    );
  }

  /** @param {string} name */
  get(name) {
    return commandMap.get(name.toLowerCase());
  }

  get uniquePlugins() {
    return commands;
  }

  list() {
    return commands
      .filter((c) => c.pattern && !c.dontAddCommandList)
      .map((c) => ({
        command: c.pattern,
        aliases: c.alias || [],
        category: c.category || 'misc',
        description: c.desc || '',
        ownerOnly: Boolean(c.fromMe),
        groupOnly: Boolean(c.groupOnly),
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
