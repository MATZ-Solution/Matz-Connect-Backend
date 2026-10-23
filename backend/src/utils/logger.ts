import { pino, type Logger } from 'pino';
import type { AppConfig } from '../config/env.js';

/** Structured JSON logs; never passwords or tokens (NFR17). Human-readable in development. */
export function createLogger(config: Pick<AppConfig, 'env' | 'log'>): Logger {
  return pino({
    level: config.log.level,
    redact: {
      paths: [
        'req.headers.authorization',
        'req.headers.cookie',
        'res.headers["set-cookie"]',
        '*.password',
        '*.passwordHash',
        '*.token',
        '*.accessToken',
        '*.refreshToken',
      ],
      censor: '[redacted]',
    },
    ...(config.env === 'development'
      ? {
          transport: {
            target: 'pino-pretty',
            options: { translateTime: 'SYS:HH:MM:ss', ignore: 'pid,hostname' },
          },
        }
      : {}),
  });
}
