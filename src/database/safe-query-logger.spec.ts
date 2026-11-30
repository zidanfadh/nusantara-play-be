import { Logger } from '@nestjs/common';
import { SafeQueryLogger, safeLogging } from './safe-query-logger';

describe('SafeQueryLogger (Phase 33): no parameters, no personal data', () => {
  const EMAIL = 'someone@example.test';
  const HASH = '$argon2id$v=19$m=19456,t=2,p=1$c2FsdA$aGFzaA';
  let printed: string[];

  beforeEach(() => {
    printed = [];
    for (const level of ['log', 'warn', 'error', 'debug'] as const) {
      jest
        .spyOn(Logger.prototype, level)
        .mockImplementation((message: unknown) => {
          printed.push(String(message));
        });
    }
  });

  afterEach(() => jest.restoreAllMocks());

  it('logs the SQL text of a query, never its parameters', () => {
    const logger = new SafeQueryLogger('all');
    logger.logQuery(
      'SELECT * FROM users\n  WHERE LOWER(email) = LOWER($1) AND password_hash = $2',
      [EMAIL, HASH],
    );
    logger.logQuerySlow(1500, 'UPDATE users SET email = $1', [EMAIL]);
    expect(printed.join('\n')).toContain(
      'query: SELECT * FROM users WHERE LOWER(email) = LOWER($1) AND password_hash = $2',
    );
    expect(printed.join('\n')).not.toContain(EMAIL);
    expect(printed.join('\n')).not.toContain(HASH);
    expect(printed.join('\n')).not.toContain('PARAMETERS');
  });

  it('logs a failed query with name, code and message only (no detail, no parameters, no quoted value)', () => {
    const logger = new SafeQueryLogger('all');
    const unique = Object.assign(
      new Error(
        'duplicate key value violates unique constraint "UQ_users_email"',
      ),
      {
        name: 'QueryFailedError',
        code: '23505',
        detail: `Key (email)=(${EMAIL}) already exists.`,
      },
    );
    logger.logQueryError(unique, 'INSERT INTO users (email) VALUES ($1)', [
      EMAIL,
    ]);
    const syntax = Object.assign(
      new Error(`invalid input syntax for type uuid: "${EMAIL}"`),
      { name: 'QueryFailedError', code: '22P02' },
    );
    logger.logQueryError(syntax, 'SELECT 1 FROM users WHERE id = $1', [EMAIL]);
    const out = printed.join('\n');
    expect(out).toContain(
      'QueryFailedError 23505: duplicate key value violates unique constraint "UQ_users_email"',
    );
    expect(out).toContain('invalid input syntax for type uuid: "[value]"');
    expect(out).not.toContain(EMAIL);
  });

  it('follows the logging option like TypeORM (false: no queries, no errors; migrations still logged)', () => {
    const silent = new SafeQueryLogger(false);
    silent.logQuery('SELECT 1');
    silent.logQueryError(new Error('boom'), 'SELECT 1');
    silent.logSchemaBuild('CREATE TABLE x');
    expect(printed).toEqual([]);
    silent.logMigration('Migration X has been executed successfully.');
    expect(printed).toEqual(['Migration X has been executed successfully.']);

    printed = [];
    const errorsOnly = new SafeQueryLogger(['error']);
    errorsOnly.logQuery('SELECT 1');
    errorsOnly.logQueryError(new Error('boom'), 'SELECT 1');
    expect(printed).toEqual(['query failed: Error: boom -- SELECT 1']);
  });

  it('safeLogging() pairs the option with a logger that uses it', () => {
    const { logging, logger } = safeLogging(true);
    expect(logging).toBe(true);
    expect(logger).toBeInstanceOf(SafeQueryLogger);
    logger.logQuery('SELECT 1', ['secret']);
    expect(printed).toEqual(['query: SELECT 1']);
  });
});
