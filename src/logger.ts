type LogLevel = 'debug' | 'info' | 'warn' | 'error';

const LOG_LEVELS: Record<LogLevel, number> = {
  debug: 0,
  info: 1,
  warn: 2,
  error: 3,
};

let currentLevel: LogLevel = (process.env.LOG_LEVEL as LogLevel) ?? 'info';

function shouldLog(level: LogLevel): boolean {
  return LOG_LEVELS[level] >= LOG_LEVELS[currentLevel];
}

function formatMessage(level: LogLevel, subsystem: string, message: string, meta?: Record<string, unknown>): string {
  const ts = new Date().toISOString();
  const metaStr = meta ? ' ' + JSON.stringify(meta) : '';
  return `${ts} [${level.toUpperCase()}] [${subsystem}] ${message}${metaStr}`;
}

export interface Logger {
  debug(message: string, meta?: Record<string, unknown>): void;
  info(message: string, meta?: Record<string, unknown>): void;
  warn(message: string, meta?: Record<string, unknown>): void;
  error(message: string, meta?: Record<string, unknown>): void;
}

export function createLogger(subsystem: string): Logger {
  return {
    debug(message, meta) {
      if (shouldLog('debug')) console.debug(formatMessage('debug', subsystem, message, meta));
    },
    info(message, meta) {
      if (shouldLog('info')) console.info(formatMessage('info', subsystem, message, meta));
    },
    warn(message, meta) {
      if (shouldLog('warn')) console.warn(formatMessage('warn', subsystem, message, meta));
    },
    error(message, meta) {
      if (shouldLog('error')) console.error(formatMessage('error', subsystem, message, meta));
    },
  };
}

export function setLogLevel(level: LogLevel): void {
  currentLevel = level;
}
