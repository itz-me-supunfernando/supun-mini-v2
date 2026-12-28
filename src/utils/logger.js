import pino from 'pino';
import { config } from './config.js';

export const logger = pino({
  level: config.logLevel,
  base: undefined,
  timestamp: pino.stdTimeFunctions.isoTime,
});

// Keep Baileys internal logging silent by default for maximum throughput
export const baileysLogger = pino({
  level: config.baileysLogLevel,
});
