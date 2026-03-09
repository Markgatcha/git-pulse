/**
 * Structured logging helpers built on top of pino for CLI commands and API clients.
 */

import pino, { type Logger, type LoggerOptions } from 'pino';

import type { LogLevel } from '../types/index.js';

import { loadConfig } from './config.js';

let cachedLogger: Logger | undefined;

/**
 * Returns the shared application logger, honoring configuration and environment defaults.
 *
 * @param level Optional log level override.
 * @returns A configured pino logger instance.
 */
export function getLogger(level?: LogLevel): Logger {
  if (!cachedLogger || level) {
    const options: LoggerOptions = {
      name: 'git-pulse',
      level: level ?? loadConfig().logLevel,
    };

    if (process.env.NODE_ENV !== 'test' && process.stdout.isTTY) {
      options.transport = {
        target: 'pino-pretty',
        options: {
          colorize: true,
          ignore: 'pid,hostname',
          translateTime: 'SYS:standard',
        },
      };
    }

    cachedLogger = pino(options);
  }

  return cachedLogger;
}

/**
 * Creates a child logger with extra contextual bindings.
 *
 * @param bindings Additional properties to include with every log record.
 * @param level Optional log level override.
 * @returns A child logger that inherits base configuration.
 */
export function getChildLogger(
  bindings: Record<string, boolean | number | string>,
  level?: LogLevel,
): Logger {
  return getLogger(level).child(bindings);
}

/**
 * Normalizes unknown errors into a consistent loggable shape.
 *
 * @param error Unknown error value to normalize.
 * @returns An object containing the message and stack when available.
 */
export function normalizeError(error: unknown): { message: string; stack?: string | undefined } {
  if (error instanceof Error) {
    const normalized: { message: string; stack?: string | undefined } = {
      message: error.message,
    };

    if (error.stack) {
      normalized.stack = error.stack;
    }

    return normalized;
  }

  return {
    message: typeof error === 'string' ? error : JSON.stringify(error),
  };
}
