import { registerAs } from '@nestjs/config';

/**
 * Upload settings (Phase 32). Pure parser, unit-tested in `src/config/uploads.config.spec.ts`.
 *
 * `UPLOAD_MODE`: `legacy` (default; multipart through the API, files public at once, as before) or `presigned` (the
 * browser uploads straight to S3 with a short-lived presigned POST; files stay private until the record is
 * published). Switch to `presigned` only after the bucket's CORS, bucket policy and IAM are configured
 * (docs/deploy/RUNBOOK.md, "Uploads (Phase 32)"). The legacy routes keep working in both modes (rollback).
 */
export type UploadMode = 'legacy' | 'presigned';

export interface UploadsConfig {
  mode: UploadMode;
  /** Lifetime of a presigned POST (seconds, at most 600). */
  presignTtlSeconds: number;
  /** Lifetime of a presigned GET for owners and reviewers (seconds, at most 900). */
  viewTtlSeconds: number;
  /** Unconfirmed uploads one user may have open at a time. */
  maxPendingPerUser: number;
  /** Unconfirmed uploads older than this are deleted by the daily cleanup (hours). */
  pendingMaxAgeHours: number;
  /** Legacy multipart: at most this many bytes per request (all files together). */
  legacyMaxRequestBytes: number;
  /** Legacy multipart: at most this many video files per request. */
  legacyMaxVideosPerRequest: number;
  /** Legacy multipart: at most this many files per request (any kind). */
  legacyMaxFilesPerRequest: number;
  /** Legacy multipart spool directory (disk, not memory). Empty = the OS temp directory. */
  legacySpoolDir: string;
}

const MB = 1024 * 1024;

function intIn(
  value: string | undefined,
  min: number,
  max: number,
  fallback: number,
): number {
  if (value === undefined || value.trim() === '') return fallback;
  const n = Number(value);
  return Number.isInteger(n) && n >= min && n <= max ? n : fallback;
}

export function readUploadsConfig(
  env: Record<string, string | undefined> = process.env,
): UploadsConfig {
  const mode =
    (env.UPLOAD_MODE ?? '').trim().toLowerCase() === 'presigned'
      ? 'presigned'
      : 'legacy';
  return {
    mode,
    presignTtlSeconds: intIn(env.UPLOAD_PRESIGN_TTL_SECONDS, 30, 600, 600),
    viewTtlSeconds: intIn(env.UPLOAD_VIEW_TTL_SECONDS, 30, 900, 900),
    maxPendingPerUser: intIn(env.UPLOAD_MAX_PENDING_PER_USER, 1, 200, 30),
    pendingMaxAgeHours: 24,
    legacyMaxRequestBytes:
      intIn(env.UPLOAD_LEGACY_MAX_REQUEST_MB, 1, 500, 100) * MB,
    legacyMaxVideosPerRequest: 2,
    legacyMaxFilesPerRequest: 10,
    legacySpoolDir: (env.UPLOAD_SPOOL_DIR ?? '').trim(),
  };
}

export default registerAs('uploads', () => readUploadsConfig());
