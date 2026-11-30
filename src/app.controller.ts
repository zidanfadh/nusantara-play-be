import { Controller, Get, HttpStatus, Res } from '@nestjs/common';
import type { Response } from 'express';
import { DataSource } from 'typeorm';
import { AppService } from './app.service';
import { Public } from './common/decorators/public.decorator';

/** How long the health check waits for the database (Phase 31). */
export const HEALTH_DB_TIMEOUT_MS = 2_000;

export interface HealthBody {
  status: 'ok' | 'error';
  db: 'ok' | 'down';
  timestamp: string;
}

/** Resolves true when `SELECT 1` answers within `timeoutMs`; never throws. */
export async function databaseReachable(
  dataSource: Pick<DataSource, 'query'>,
  timeoutMs = HEALTH_DB_TIMEOUT_MS,
): Promise<boolean> {
  let timer: NodeJS.Timeout | undefined;
  const timeout = new Promise<boolean>((resolve) => {
    timer = setTimeout(() => resolve(false), timeoutMs);
  });
  const ping = dataSource.query('SELECT 1').then(
    () => true,
    () => false,
  );
  try {
    return await Promise.race([ping, timeout]);
  } finally {
    clearTimeout(timer);
  }
}

@Controller()
export class AppController {
  constructor(
    private readonly appService: AppService,
    private readonly dataSource: DataSource,
  ) {}

  @Get()
  @Public()
  getHello() {
    return this.appService.getHello();
  }

  /**
   * Liveness + readiness (Phase 31): 200 when the process runs AND the database
   * answers `SELECT 1` within 2 s, otherwise 503. Used by the Docker
   * healthcheck, deploy.sh and monitoring. Reveals no versions, hosts or
   * error details.
   */
  @Get('health')
  @Public()
  async healthCheck(
    @Res({ passthrough: true }) res: Response,
  ): Promise<HealthBody> {
    const dbOk = await databaseReachable(this.dataSource);
    res.status(dbOk ? HttpStatus.OK : HttpStatus.SERVICE_UNAVAILABLE);
    res.setHeader('Cache-Control', 'no-store');
    return {
      status: dbOk ? 'ok' : 'error',
      db: dbOk ? 'ok' : 'down',
      timestamp: new Date().toISOString(),
    };
  }
}
