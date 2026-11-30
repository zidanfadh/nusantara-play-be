import { Injectable, Logger } from '@nestjs/common';
import { Cron } from '@nestjs/schedule';
import { AUTH_CLEANUP_CRON } from '../auth-core/auth-cleanup.scheduler';
import { UploadsService } from './uploads.service';

/**
 * Part of the daily cleanup (Phase 32): same schedule as `AuthCleanupScheduler` (03:15), kept in this module so
 * auth-core does not depend on uploads. Deletes unconfirmed uploads older than 24 h (object + row). Logs only counts.
 */
@Injectable()
export class UploadCleanupScheduler {
  private readonly logger = new Logger(UploadCleanupScheduler.name);

  constructor(private readonly uploads: UploadsService) {}

  @Cron(AUTH_CLEANUP_CRON, { name: 'upload-cleanup' })
  async run(now: Date = new Date()): Promise<number | null> {
    try {
      const removed = await this.uploads.cleanupStale(now);
      this.logger.log(`Upload cleanup: ${removed} unconfirmed uploads deleted`);
      return removed;
    } catch (error) {
      this.logger.error(
        `Upload cleanup failed (${(error as Error)?.name ?? 'UnknownError'})`,
      );
      return null;
    }
  }
}
