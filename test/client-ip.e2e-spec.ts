/**
 * Client IP behind Vercel (Phase 31), full AppModule set up like src/main.ts.
 *
 * The test app trusts X-Forwarded-For from loopback (default TRUST_PROXY), so X-Forwarded-For plays the
 * part of nginx's proxy chain: "VERCEL_IP" is the shared Vercel egress address every visitor arrives from.
 * x-np-client-ip counts only with the matching x-np-proxy-secret.
 */
import { NestExpressApplication } from '@nestjs/platform-express';
import request from 'supertest';
import { randomUUID } from 'node:crypto';
import { DataSource } from 'typeorm';
import {
  CLIENT_IP_HEADER,
  PROXY_SECRET_HEADER,
} from '../src/common/http/client-ip';
import { createE2eApp } from './e2e-app';

const SECRET = 'e2e-proxy-secret-'.padEnd(48, 'x');
const PASSWORD = 'correct horse battery';
const LIMIT = 100; // global throttler, app.module.ts

let seq = 0;
const nextVercelIp = () => `192.0.2.${(seq += 1)}`;

describe('Client IP behind Vercel (e2e, Phase 31)', () => {
  let app: NestExpressApplication;
  let dataSource: DataSource;
  const emails: string[] = [];

  beforeAll(async () => {
    const created = await createE2eApp({ proxySecret: SECRET });
    app = created.app;
    dataSource = created.moduleRef.get(DataSource);
  });

  afterAll(async () => {
    if (emails.length) {
      await dataSource.query(
        `DELETE FROM audit_logs WHERE user_id IN (SELECT id FROM users WHERE LOWER(email) = ANY($1))`,
        [emails],
      );
      await dataSource.query(`DELETE FROM users WHERE LOWER(email) = ANY($1)`, [
        emails,
      ]);
    }
    await app.close();
  });

  /** Registers a fresh account and logs in with the given headers; returns the stored refresh-token IP. */
  async function loginIp(headers: Record<string, string>): Promise<string> {
    const email = `client-ip-${randomUUID()}@example.test`;
    emails.push(email);
    const vercel = { 'X-Forwarded-For': nextVercelIp() };
    await request(app.getHttpServer())
      .post('/api/auth/register')
      .set(vercel)
      .send({ email, password: PASSWORD, full_name: 'Client IP' })
      .expect(201);
    await request(app.getHttpServer())
      .post('/api/auth/login')
      .set({ ...vercel, ...headers })
      .send({ email, password: PASSWORD })
      .expect(200);
    const rows = await dataSource.query<{ ip: string }[]>(
      `SELECT host(rt.ip) AS ip FROM refresh_tokens rt JOIN users u ON u.id = rt.user_id
        WHERE LOWER(u.email) = $1`,
      [email],
    );
    expect(rows).toHaveLength(1);
    return rows[0].ip;
  }

  it('uses x-np-client-ip when the proxy secret matches', async () => {
    expect(
      await loginIp({
        [CLIENT_IP_HEADER]: '203.0.113.7',
        [PROXY_SECRET_HEADER]: SECRET,
      }),
    ).toBe('203.0.113.7');
  });

  it('ignores x-np-client-ip without the secret (spoofed by a direct caller)', async () => {
    const ip = await loginIp({ [CLIENT_IP_HEADER]: '203.0.113.8' });
    expect(ip).not.toBe('203.0.113.8');
    expect(ip).toMatch(/^192\.0\.2\./); // the proxy-chain address
  });

  it('ignores x-np-client-ip with a wrong secret', async () => {
    const ip = await loginIp({
      [CLIENT_IP_HEADER]: '203.0.113.9',
      [PROXY_SECRET_HEADER]: `${SECRET}-wrong`,
    });
    expect(ip).toMatch(/^192\.0\.2\./);
  });

  it('a direct call without any x-np header keeps the proxy-chain IP', async () => {
    expect(await loginIp({})).toMatch(/^192\.0\.2\./);
  });

  /** n GET /api/health requests; returns the status codes. */
  async function hit(n: number, headers: Record<string, string>) {
    const statuses: number[] = [];
    for (let i = 0; i < n; i += 1) {
      const res = await request(app.getHttpServer())
        .get('/api/health')
        .set(headers);
      statuses.push(res.status);
    }
    return statuses;
  }

  it('throttles visitors behind the same Vercel IP separately, but only with the secret', async () => {
    const vercel = { 'X-Forwarded-For': nextVercelIp() };
    const visitorA = {
      ...vercel,
      [CLIENT_IP_HEADER]: '203.0.113.20',
      [PROXY_SECRET_HEADER]: SECRET,
    };
    const a = await hit(LIMIT + 1, visitorA);
    expect(a.slice(0, LIMIT).every((s) => s === 200)).toBe(true);
    expect(a[LIMIT]).toBe(429);

    // Visitor B arrives from the SAME Vercel address: own bucket.
    expect(
      await hit(1, {
        ...vercel,
        [CLIENT_IP_HEADER]: '203.0.113.21',
        [PROXY_SECRET_HEADER]: SECRET,
      }),
    ).toEqual([200]);
  });

  it('a spoofer cannot escape the limit by inventing x-np-client-ip values', async () => {
    const vercel = { 'X-Forwarded-For': nextVercelIp() };
    const statuses: number[] = [];
    for (let i = 0; i <= LIMIT; i += 1) {
      const res = await request(app.getHttpServer())
        .get('/api/health')
        .set({ ...vercel, [CLIENT_IP_HEADER]: `203.0.113.${100 + (i % 100)}` });
      statuses.push(res.status);
    }
    expect(statuses[LIMIT]).toBe(429);
  });
});
