import { Injectable, Logger } from '@nestjs/common';
import { Cron } from '@nestjs/schedule';
import { AUTH_CLEANUP_CRON } from '../auth-core/auth-cleanup.scheduler';
import { UploadsService } from './uploads.service';
import { sweepSpool } from '../storage/legacy-upload';

/**
 * Part of the daily cleanup (Phase 32): same schedule as `AuthCleanupScheduler` (03:15), kept in this module so
 * auth-core does not depend on uploads. Deletes unconfirmed uploads older than 24 h (object + row) and legacy spool files older than 1 h. Logs only counts.
 */
@Injectable()
export class UploadCleanupScheduler {
  private readonly logger = new Logger(UploadCleanupScheduler.name);

  constructor(private readonly uploads: UploadsService) {}

  @Cron(AUTH_CLEANUP_CRON, { name: 'upload-cleanup' })
  async run(now: Date = new Date()): Promise<number | null> {
    try {
      const removed = await this.uploads.cleanupStale(now);
      const spooled = await sweepSpool(now.getTime()).catch(() => 0);
      this.logger.log(
        `Upload cleanup: ${removed} unconfirmed uploads and ${spooled} stale spool files deleted`,
      );
      return removed;
    } catch (error) {
      this.logger.error(
        `Upload cleanup failed (${(error as Error)?.name ?? 'UnknownError'})`,
      );
      return null;
    }
  }
}
