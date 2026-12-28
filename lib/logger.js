import pino from 'pino';
import config from '../config.js';

export const logger = pino({
  level: config.LOG_LEVEL,
  base: undefined,
  timestamp: pino.stdTimeFunctions.isoTime,
});

export const baileysLogger = pino({
  level: config.BAILEYS_LOG_LEVEL,
});
