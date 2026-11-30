/**
 * Where the bucket lives and how its object URLs look (Phase 32). Pure; unit-tested in
 * `src/modules/storage/__tests__/s3-location.spec.ts`.
 *
 * Production: AWS S3, virtual-hosted URLs `https://<bucket>.s3.<region>.amazonaws.com/<key>` (the format every stored
 * PROT URL has had since the first commit). Local: MinIO with `S3_ENDPOINT` + `S3_FORCE_PATH_STYLE=true`, URLs
 * `<endpoint>/<bucket>/<key>`. Both env vars stay UNSET in production.
 */
import type { S3ClientConfig } from '@aws-sdk/client-s3';

export interface S3Location {
  bucket: string;
  region: string;
  /** Custom endpoint (MinIO), without a trailing slash; undefined = AWS. */
  endpoint?: string;
  forcePathStyle: boolean;
}

export interface S3Credentials {
  accessKeyId: string;
  secretAccessKey: string;
}

export function parseBooleanEnv(value: string | undefined): boolean {
  return ['1', 'true', 'yes', 'on'].includes(
    (value ?? '').trim().toLowerCase(),
  );
}

/** `S3_ENDPOINT` must be an http(s) origin (an optional path is kept); anything else is ignored. */
export function normalizeEndpoint(
  value: string | undefined,
): string | undefined {
  const raw = (value ?? '').trim();
  if (!raw) return undefined;
  try {
    const u = new URL(raw);
    if (u.protocol !== 'http:' && u.protocol !== 'https:') return undefined;
    if (u.search || u.hash) return undefined;
    return `${u.origin}${u.pathname.replace(/\/+$/, '')}`;
  } catch {
    return undefined;
  }
}

export function s3ClientConfig(
  location: S3Location,
  credentials: S3Credentials,
): S3ClientConfig {
  return {
    region: location.region,
    credentials,
    ...(location.endpoint ? { endpoint: location.endpoint } : {}),
    forcePathStyle: location.forcePathStyle,
    // Phase 32 (measured): with the SDK default (WHEN_SUPPORTED) a streamed PutObject buffers the whole body to
    // compute its CRC (271 MB RSS for a 300 MB file); WHEN_REQUIRED keeps streaming (68 MB). SigV4 still signs every
    // request; operations that REQUIRE a checksum still get one.
    requestChecksumCalculation: 'WHEN_REQUIRED',
    responseChecksumValidation: 'WHEN_REQUIRED',
  };
}

function encodeKey(key: string): string {
  return key.split('/').map(encodeURIComponent).join('/');
}

/** The bucket's base URL (no trailing slash): what a presigned POST targets and what public URLs start with. */
export function bucketBaseUrl(location: S3Location): string {
  if (location.endpoint) {
    if (location.forcePathStyle)
      return `${location.endpoint}/${location.bucket}`;
    const u = new URL(location.endpoint);
    return `${u.protocol}//${location.bucket}.${u.host}${u.pathname.replace(/\/+$/, '')}`;
  }
  return `https://${location.bucket}.s3.${location.region}.amazonaws.com`;
}

/** The public (unsigned) URL of an object; only objects under a public prefix answer it anonymously. */
export function publicUrlFor(location: S3Location, key: string): string {
  return `${bucketBaseUrl(location)}/${encodeKey(key)}`;
}

/**
 * The object key of a URL that points into OUR bucket (query string ignored, so a presigned GET URL maps back to its
 * key), or null for anything else (other hosts, other buckets, invalid URLs). Accepts the AWS virtual-hosted forms
 * with and without the region and, when an endpoint is configured, the endpoint's form.
 */
export function keyFromUrl(location: S3Location, value: string): string | null {
  let u: URL;
  try {
    u = new URL(value);
  } catch {
    return null;
  }
  const path = decodeURIComponent(u.pathname);
  const fromBase = (base: string): string | null => {
    let b: URL;
    try {
      b = new URL(base);
    } catch {
      return null;
    }
    if (
      b.protocol !== u.protocol ||
      b.host.toLowerCase() !== u.host.toLowerCase()
    ) {
      return null;
    }
    const prefix = `${decodeURIComponent(b.pathname).replace(/\/+$/, '')}/`;
    if (!path.startsWith(prefix)) return null;
    const key = path.slice(prefix.length);
    return key ? key : null;
  };
  const bases = [
    bucketBaseUrl(location),
    `https://${location.bucket}.s3.${location.region}.amazonaws.com`,
    `https://${location.bucket}.s3.amazonaws.com`,
  ];
  for (const base of bases) {
    const key = fromBase(base);
    if (key) return key;
  }
  return null;
}

/**
 * A stored media value that is an object KEY (Phase 32: private uploads are stored as keys such as
 * `pending/prot/<id>/<uuid>.jpg`), as opposed to a full URL (legacy and published media, used as is).
 */
export function isObjectKey(value: unknown): value is string {
  return (
    typeof value === 'string' &&
    !/^[a-z][a-z0-9+.-]*:/i.test(value) &&
    /^[A-Za-z0-9][A-Za-z0-9/_.-]*$/.test(value) &&
    !value.includes('..') &&
    !value.includes('//')
  );
}
