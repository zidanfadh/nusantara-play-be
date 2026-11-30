/**
 * Local MinIO for the storage tests (Phase 32). `npm run storage:up` starts it (docker-compose.dev.yml, profile
 * "storage"); without it these tests fail with a clear message instead of a timeout.
 */
import { TEST_ENV } from './test-env';

export const MINIO_ENDPOINT = TEST_ENV.S3_ENDPOINT;
export const MINIO_BUCKET = TEST_ENV.AWS_S3_BUCKET;

export async function assertMinioRunning(): Promise<void> {
  try {
    const res = await fetch(`${MINIO_ENDPOINT}/minio/health/live`, {
      signal: AbortSignal.timeout(2000),
    });
    if (res.ok) return;
  } catch {
    // fall through
  }
  throw new Error(
    `Local MinIO is not reachable at ${MINIO_ENDPOINT}. Start it with "npm run storage:up" (Phase 32).`,
  );
}

/** Anonymous (unsigned) GET status of a URL. */
export async function anonymousStatus(url: string): Promise<number> {
  const res = await fetch(url, { method: 'GET' });
  await res.arrayBuffer().catch(() => undefined);
  return res.status;
}
