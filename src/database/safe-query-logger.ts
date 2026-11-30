import { Logger as NestLogger } from '@nestjs/common';
import {
  AbstractLogger,
  type LoggerOptions,
  type LogLevel,
  type LogMessage,
} from 'typeorm';

/**
 * TypeORM logger without personal data (Phase 33). TypeORM's own loggers print every query WITH its parameters
 * (`-- PARAMETERS: [...]`: password hashes, token hashes, email addresses), in development and whenever the migration
 * CLI runs (it forces query logging on). This one prints the SQL text only, never the parameters, and for a failed query
 * only the error's name, code and message (PostgreSQL's `detail` can repeat a value, e.g. "Key (email)=(...) already
 * exists", so it is never printed, and a value quoted at the end of the message, as in
 * `invalid input syntax for type uuid: "..."`, is replaced by "[value]").
 *
 * WHAT is logged follows TypeORM's rules for the given `logging` option (`AbstractLogger.isLogEnabledFor`: `false` =
 * only migration messages and slow queries). A custom logger instance is used as is by TypeORM, so the option must be
 * passed here: use `safeLogging()` wherever a data source sets `logging`.
 */
export class SafeQueryLogger extends AbstractLogger {
  private readonly out = new NestLogger('TypeORM');

  constructor(options: LoggerOptions) {
    super(options);
  }

  logQuery(query: string): void {
    if (!this.isLogEnabledFor('query')) return;
    this.out.log(`query: ${oneLine(query)}`);
  }

  logQueryError(error: string | Error, query: string): void {
    if (!this.isLogEnabledFor('query-error')) return;
    this.out.error(`query failed: ${describe(error)} -- ${oneLine(query)}`);
  }

  logQuerySlow(time: number, query: string): void {
    if (!this.isLogEnabledFor('query-slow')) return;
    this.out.warn(`slow query (${time} ms): ${oneLine(query)}`);
  }

  logSchemaBuild(message: string): void {
    if (!this.isLogEnabledFor('schema-build')) return;
    this.out.log(message);
  }

  logMigration(message: string): void {
    if (!this.isLogEnabledFor('migration')) return;
    this.out.log(message);
  }

  log(level: 'log' | 'info' | 'warn', message: unknown): void {
    if (!this.isLogEnabledFor(level)) return;
    const text = typeof message === 'string' ? message : '[non-text message]';
    if (level === 'warn') this.out.warn(text);
    else this.out.log(text);
  }

  /** Not reached (every public method above writes itself); never prints parameters either. */
  protected writeLog(
    level: LogLevel,
    message: LogMessage | string | number | (LogMessage | string | number)[],
  ): void {
    const first = Array.isArray(message) ? message[0] : message;
    const text =
      typeof first === 'object' && first !== null
        ? String(first.message)
        : String(first);
    this.out.log(`${level}: ${oneLine(text)}`);
  }
}

/** `logging` plus the matching `SafeQueryLogger`, for a data source's options. */
export function safeLogging(logging: LoggerOptions): {
  logging: LoggerOptions;
  logger: SafeQueryLogger;
} {
  return { logging, logger: new SafeQueryLogger(logging) };
}

function oneLine(query: string): string {
  return query.replace(/\s+/g, ' ').trim();
}

function describe(error: string | Error): string {
  if (typeof error === 'string') return error;
  const code = (error as { code?: unknown }).code;
  const message = error.message.replace(/: ".*"$/s, ': "[value]"');
  return `${error.name}${typeof code === 'string' ? ` ${code}` : ''}: ${message}`;
}
