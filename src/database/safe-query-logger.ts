import { Logger as NestLogger } from '@nestjs/common';
import type { Logger as TypeOrmLogger } from 'typeorm';

/**
 * TypeORM logger without personal data (Phase 33). TypeORM's default logger prints every query WITH its parameters
 * (`-- PARAMETERS: [...]`: password hashes, token hashes, email addresses), in development and whenever the migration
 * CLI runs (it forces query logging on). This one prints the SQL text only, never the parameters, and for a failed query
 * only the error's code and message (PostgreSQL's `detail` can repeat a value, e.g. "Key (email)=(...) already exists",
 * so it is never printed, and a value quoted at the end of the message, as in `invalid input syntax for type uuid: "..."`,
 * is replaced by "[value]").
 *
 * Used for every data source through `buildDataSourceOptions()`; WHETHER queries are logged is still decided by the
 * `logging` option (the app: only when NODE_ENV is development).
 */
export class SafeQueryLogger implements TypeOrmLogger {
  private readonly logger = new NestLogger('TypeORM');

  logQuery(query: string): void {
    this.logger.log(`query: ${oneLine(query)}`);
  }

  logQueryError(error: string | Error, query: string): void {
    this.logger.error(`query failed: ${describe(error)} -- ${oneLine(query)}`);
  }

  logQuerySlow(time: number, query: string): void {
    this.logger.warn(`slow query (${time} ms): ${oneLine(query)}`);
  }

  logSchemaBuild(message: string): void {
    this.logger.log(message);
  }

  logMigration(message: string): void {
    this.logger.log(message);
  }

  log(level: 'log' | 'info' | 'warn', message: unknown): void {
    const text = typeof message === 'string' ? message : '[non-text message]';
    if (level === 'warn') this.logger.warn(text);
    else this.logger.log(text);
  }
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
