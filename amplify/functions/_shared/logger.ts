// Logger estructurado JSON (§15.2): IDs y códigos, nunca correos, teléfonos,
// nombres ni contenido de mensajes.
export type LogLevel = 'debug' | 'info' | 'warn' | 'error';

export interface Logger {
  debug(msg: string, ids?: Record<string, unknown>): void;
  info(msg: string, ids?: Record<string, unknown>): void;
  warn(msg: string, ids?: Record<string, unknown>): void;
  error(msg: string, ids?: Record<string, unknown>): void;
  child(context: Record<string, unknown>): Logger;
}

const LEVEL_ORDER: Record<LogLevel, number> = {
  debug: 0,
  info: 1,
  warn: 2,
  error: 3,
};

function minLevel(): number {
  const raw = (process.env.LOG_LEVEL ?? 'info').toLowerCase();
  return LEVEL_ORDER[raw as LogLevel] ?? LEVEL_ORDER.info;
}

function make(context: Record<string, unknown>): Logger {
  const write = (level: LogLevel, msg: string, ids?: Record<string, unknown>) => {
    if (LEVEL_ORDER[level] < minLevel()) return;
    const line = JSON.stringify({ level, msg, ...context, ...ids });
    if (level === 'error') console.error(line);
    else if (level === 'warn') console.warn(line);
    else console.log(line);
  };
  return {
    debug: (msg, ids) => write('debug', msg, ids),
    info: (msg, ids) => write('info', msg, ids),
    warn: (msg, ids) => write('warn', msg, ids),
    error: (msg, ids) => write('error', msg, ids),
    child: (extra) => make({ ...context, ...extra }),
  };
}

export const logger: Logger = make({});
