/**
 * Legacy multipart uploads with bounded memory (Phase 32). Files are spooled to DISK (`UPLOAD_SPOOL_DIR`, a
 * disk-backed volume in production; never the 64 MB RAM tmpfs /tmp) instead of being buffered in the API's memory,
 * then streamed to S3 and removed. Per-request totals: at most 2 videos or 100 MB (UPLOAD_LEGACY_MAX_REQUEST_MB), per
 * field the same types and per-file sizes as the presigned flow (`upload-rules.ts`).
 */
import {
  CallHandler,
  ExecutionContext,
  Injectable,
  NestInterceptor,
  PayloadTooLargeException,
  UnsupportedMediaTypeException,
  mixin,
  type Type,
} from '@nestjs/common';
import type { MulterOptions } from '@nestjs/platform-express/multer/interfaces/multer-options.interface';
import type { Request, Response } from 'express';
import { diskStorage } from 'multer';
import { mkdirSync } from 'fs';
import { readdir, stat, unlink } from 'fs/promises';
import { tmpdir } from 'os';
import { join } from 'path';
import { randomUUID } from 'crypto';
import { Observable } from 'rxjs';
import { finalize } from 'rxjs/operators';
import { readUploadsConfig } from '../../config/uploads.config';
import {
  NFT_IMAGE_RULE,
  PROT_FIELD_RULES,
  type FieldRule,
  type ProtMediaField,
} from './upload-rules';

const MB = 1024 * 1024;
/** Multipart framing on top of the file bytes (boundaries, part headers). */
export const MULTIPART_OVERHEAD_BYTES = 1 * MB;

export type LegacyKind =
  | ProtMediaField
  | 'nftImage'
  | 'image'
  | 'avatar'
  | 'document'
  | 'video';

/** The generic /upload/* routes have no field rule; they get the same limits as the matching PROT field. */
export function legacyRule(kind: LegacyKind): FieldRule {
  switch (kind) {
    case 'nftImage':
    case 'image':
    case 'avatar':
      return NFT_IMAGE_RULE;
    case 'document':
      return PROT_FIELD_RULES.dokumenKurikulum;
    case 'video':
      return PROT_FIELD_RULES.videoKegiatan;
    default:
      return PROT_FIELD_RULES[kind];
  }
}

/** Files per request: the request total stays at or below the configured maximum (100 MB: 2 videos, 5 PDFs, 10 photos). */
export function legacyMaxFiles(
  kind: LegacyKind,
  maxRequestBytes: number,
  maxFilesPerRequest = 10,
  maxVideos = 2,
): number {
  const rule = legacyRule(kind);
  const byBytes = Math.max(1, Math.floor(maxRequestBytes / rule.maxBytes));
  const cap = rule.contentTypes.some((t) => t.startsWith('video/'))
    ? maxVideos
    : maxFilesPerRequest;
  return Math.min(byBytes, cap);
}

/** `image/jpg` is not a real MIME type, but some browsers sent it and the old server accepted it. */
function typeAllowed(rule: FieldRule, mimetype: string): boolean {
  const t = (mimetype || '').toLowerCase();
  return rule.contentTypes.includes(t === 'image/jpg' ? 'image/jpeg' : t);
}

export function spoolDir(): string {
  const configured = readUploadsConfig().legacySpoolDir;
  const dir = configured || join(tmpdir(), 'nusantara-upload-spool');
  mkdirSync(dir, { recursive: true });
  return dir;
}

export function legacyMulterOptions(kind: LegacyKind): MulterOptions {
  const config = readUploadsConfig();
  const rule = legacyRule(kind);
  return {
    storage: diskStorage({
      destination: (_req, _file, cb) => {
        try {
          cb(null, spoolDir());
        } catch (error) {
          cb(error as Error, '');
        }
      },
      // Never the client's file name.
      filename: (req, _file, cb) => {
        const name = `${randomUUID()}.part`;
        // Every spooled path is recorded on the request, so a file still being written when multer stops with an
        // error (a second oversized file) is removed too, not only the files multer reports.
        rememberSpooled(req, join(spoolDir(), name));
        cb(null, name);
      },
    }),
    limits: {
      // Busboy counts a file of exactly the limit as too large; +1 makes "at most maxBytes" pass (as in the form).
      fileSize: rule.maxBytes + 1,
      files: legacyMaxFiles(
        kind,
        config.legacyMaxRequestBytes,
        config.legacyMaxFilesPerRequest,
        config.legacyMaxVideosPerRequest,
      ),
      fields: 20,
      parts: 40,
    },
    fileFilter: (_req, file, cb) => {
      if (typeAllowed(rule, file.mimetype)) cb(null, true);
      else
        cb(
          new UnsupportedMediaTypeException(
            `File type ${file.mimetype} is not allowed here. Allowed types: ${rule.contentTypes.join(', ')}`,
          ),
          false,
        );
    },
  };
}

const SPOOLED = Symbol('np.spooledUploadPaths');
type WithSpooled = { [SPOOLED]?: string[] };

function rememberSpooled(req: unknown, path: string): void {
  const r = req as WithSpooled;
  (r[SPOOLED] ??= []).push(path);
}

/** Collected spooled files of a request (single or array, plus every path the storage created). */
function spooledPaths(req: Request): string[] {
  const out: string[] = [...((req as WithSpooled)[SPOOLED] ?? [])];
  const add = (f: unknown) => {
    const p = (f as { path?: unknown })?.path;
    if (typeof p === 'string') out.push(p);
  };
  const r = req as Request & { file?: unknown; files?: unknown };
  add(r.file);
  if (Array.isArray(r.files)) r.files.forEach(add);
  else if (r.files && typeof r.files === 'object')
    Object.values(r.files).flat().forEach(add);
  return out;
}

/**
 * Before multer: refuses a request whose declared body exceeds the per-request total (413) without reading it, and
 * after the handler (success or error) deletes the request's spooled files. Put it BEFORE the multer interceptor.
 */
export function LegacyUploadGuard(kind: LegacyKind): Type<NestInterceptor> {
  @Injectable()
  class LegacyUploadGuardMixin implements NestInterceptor {
    intercept(
      context: ExecutionContext,
      next: CallHandler,
    ): Observable<unknown> {
      const req = context.switchToHttp().getRequest<Request>();
      const config = readUploadsConfig();
      const rule = legacyRule(kind);
      const maxBody =
        Math.min(
          config.legacyMaxRequestBytes,
          rule.maxBytes *
            legacyMaxFiles(
              kind,
              config.legacyMaxRequestBytes,
              config.legacyMaxFilesPerRequest,
              config.legacyMaxVideosPerRequest,
            ),
        ) + MULTIPART_OVERHEAD_BYTES;
      const declared = Number(req.headers['content-length'] ?? NaN);
      if (Number.isFinite(declared) && declared > maxBody) {
        throw new PayloadTooLargeException(
          `Request too large: at most ${Math.round((maxBody - MULTIPART_OVERHEAD_BYTES) / MB)} MB per upload request`,
        );
      }
      const removeAll = () => {
        for (const p of new Set(spooledPaths(req))) {
          void unlink(p).catch(() => undefined);
        }
      };
      // After the response is sent (a write that was still running is finished by then), and again when the handler
      // completes; deleting twice is harmless.
      context
        .switchToHttp()
        .getResponse<Response>()
        .once('close', () => setImmediate(removeAll));
      return next.handle().pipe(finalize(removeAll));
    }
  }
  return mixin(LegacyUploadGuardMixin);
}

/**
 * Safety net for the daily cleanup: spool files older than `maxAgeMs` (default 1 h; a request never takes that long:
 * the Vercel rewrite gives up after 120 s). Returns how many were removed.
 */
export async function sweepSpool(
  now = Date.now(),
  maxAgeMs = 3600_000,
): Promise<number> {
  const dir = spoolDir();
  let removed = 0;
  for (const name of await readdir(dir)) {
    if (!name.endsWith('.part')) continue;
    const p = join(dir, name);
    try {
      const st = await stat(p);
      if (now - st.mtimeMs > maxAgeMs) {
        await unlink(p);
        removed += 1;
      }
    } catch {
      // gone already or still open; the next run retries
    }
  }
  return removed;
}
