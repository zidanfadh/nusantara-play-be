import { Logger } from '@nestjs/common';
import { createHash, timingSafeEqual } from 'node:crypto';
import { isIP } from 'node:net';
import type { NextFunction, Request, Response } from 'express';

/**
 * Client IP behind Vercel (Phase 31).
 *
 * Browser calls arrive browser → Vercel → nginx → API, so req.ip (TRUST_PROXY + nginx X-Forwarded-For) is a
 * Vercel egress address shared by many visitors. The frontend middleware adds:
 *   x-np-client-ip     the visitor's IP as Vercel saw it
 *   x-np-proxy-secret  NP_PROXY_SECRET (shared between Vercel and this server)
 *
 * The API uses x-np-client-ip ONLY when x-np-proxy-secret equals its own NP_PROXY_SECRET (constant-time
 * compare) and the value is a plain IP address. Otherwise the IP from the trusted proxy chain (req.ip) is
 * used, exactly as before. Either way both headers are removed from the request right after the check, so
 * nothing later (logs, audit, controllers) can read the secret or a forged IP.
 *
 * nginx does NOT strip these headers: it cannot tell Vercel apart from a direct caller (Vercel's addresses are
 * not a stable published list), and stripping would break the feature. A caller without the secret is
 * harmless because the secret check fails.
 */
export const CLIENT_IP_HEADER = 'x-np-client-ip';
export const PROXY_SECRET_HEADER = 'x-np-proxy-secret';
export const MIN_PROXY_SECRET_LENGTH = 32;

/** Set by clientIpMiddleware(); read through clientIpOf(). */
const CLIENT_IP = Symbol('npClientIp');

type RequestWithClientIp = Request & { [CLIENT_IP]?: string };

function digest(value: string): Buffer {
  return createHash('sha256').update(value, 'utf8').digest();
}

/** Constant-time equality (hashing first makes both sides the same length). */
export function secretMatches(given: string, expected: string): boolean {
  return timingSafeEqual(digest(given), digest(expected));
}

/** The configured secret, or null when unset or too short (then the header is never trusted). */
export function parseProxySecret(raw: string | undefined): string | null {
  const value = (raw ?? '').trim();
  return value.length >= MIN_PROXY_SECRET_LENGTH ? value : null;
}

function single(value: string | string[] | undefined): string | null {
  if (typeof value === 'string') return value;
  return null; // missing, or sent twice (an array): never trusted
}

/** A plain IPv4/IPv6 address (no port, zone or list) in lower case, or null. */
export function normalizeIp(raw: string | null): string | null {
  const value = (raw ?? '').trim();
  if (value === '' || value.length > 45 || value.includes('%')) return null;
  return isIP(value) === 0 ? null : value.toLowerCase();
}

/**
 * The client IP for this request: the forwarded one when the secret matches, otherwise req.ip.
 * Pure apart from reading the request (tested).
 */
export function resolveClientIp(
  req: Pick<Request, 'headers' | 'ip'>,
  secret: string | null,
): string | null {
  if (secret !== null) {
    const givenSecret = single(req.headers[PROXY_SECRET_HEADER]);
    if (givenSecret !== null && secretMatches(givenSecret, secret)) {
      const forwarded = normalizeIp(single(req.headers[CLIENT_IP_HEADER]));
      if (forwarded !== null) return forwarded;
    }
  }
  return typeof req.ip === 'string' && req.ip !== '' ? req.ip : null;
}

/**
 * Express middleware (installed in main.ts and test/e2e-app.ts, before everything else that reads the IP):
 * resolves the client IP once and removes both headers.
 */
export function clientIpMiddleware(rawSecret: string | undefined) {
  const secret = parseProxySecret(rawSecret);
  if (secret === null && (rawSecret ?? '').trim() !== '') {
    new Logger('ClientIp').warn(
      `NP_PROXY_SECRET is shorter than ${MIN_PROXY_SECRET_LENGTH} characters and is ignored`,
    );
  }
  return (req: Request, _res: Response, next: NextFunction): void => {
    const ip = resolveClientIp(req, secret);
    delete req.headers[CLIENT_IP_HEADER];
    delete req.headers[PROXY_SECRET_HEADER];
    if (ip !== null) (req as RequestWithClientIp)[CLIENT_IP] = ip;
    next();
  };
}

/**
 * The IP to use for throttling, audit rows and refresh-token metadata. Falls back to req.ip when the
 * middleware did not run (some unit tests); never reads the x-np-* headers itself.
 */
export function clientIpOf(req: unknown): string | null {
  const r = req as Partial<RequestWithClientIp> | null | undefined;
  const resolved = r?.[CLIENT_IP];
  if (typeof resolved === 'string' && resolved !== '') return resolved;
  return typeof r?.ip === 'string' && r.ip !== '' ? r.ip : null;
}
