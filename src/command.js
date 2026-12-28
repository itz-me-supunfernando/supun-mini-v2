/** @type {Array<object>} */
export const commands = [];

/** @type {Map<string, object>} O(1) lookup by pattern or alias */
export const commandMap = new Map();

/** @type {Array<object>} Event-based listeners (on: 'body' | 'text' | 'image' | ...) */
export const onListeners = [];

export function clearCommands() {
  commands.length = 0;
  commandMap.clear();
  onListeners.length = 0;
}

/**
 * Supun-MD v5 style command registration.
 * @param {object} info
 * @param {Function} func
 */
export function cmd(info, func) {
  const data = {
    ...info,
    function: func,
    dontAddCommandList: Boolean(info.dontAddCommandList),
    desc: info.desc || '',
    category: info.category || 'misc',
    fromMe: Boolean(info.fromMe || info.ownerOnly),
    filename: info.filename || 'unknown',
  };

  commands.push(data);

  if (data.pattern) {
    const primary = String(data.pattern).toLowerCase();
    commandMap.set(primary, data);
    if (Array.isArray(data.alias)) {
      for (const a of data.alias) {
        commandMap.set(String(a).toLowerCase(), data);
      }
    }
  }

  if (data.on) {
    onListeners.push(data);
  }

  return data;
}
