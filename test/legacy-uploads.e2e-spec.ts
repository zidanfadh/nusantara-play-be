/**
 * Phase 32 legacy multipart limits, full AppModule against the local test database and the local MinIO: files are
 * spooled to disk (and removed afterwards), per-field types and sizes, at most 2 videos / 100 MB per request.
 */
import { NestExpressApplication } from '@nestjs/platform-express';
import { randomUUID } from 'node:crypto';
import { mkdtempSync, readdirSync, rmSync } from 'node:fs';
import { tmpdir } from 'node:os';
import { join } from 'node:path';
import { request as httpRequest } from 'node:http';
import request from 'supertest';
import { DataSource } from 'typeorm';
import {
  PROT,
  PROTJenis,
  PROTStatus,
  TargetUsia,
} from '../src/modules/prot/entities/prot.entity';
import { StorageService } from '../src/modules/storage/storage.service';
import { createE2eApp } from './e2e-app';
import { anonymousStatus, assertMinioRunning } from './minio';
import { MP4, PDF, PNG } from './uploads-helpers';

const PASSWORD = 'correct horse battery';
const MB = 1024 * 1024;

describe('Legacy multipart uploads (e2e, Phase 32)', () => {
  let app: NestExpressApplication;
  let dataSource: DataSource;
  let storage: StorageService;
  let spool: string;
  let token: string;
  let userId: string;
  let protId: string;
  const email = `e2e-legacy-${randomUUID().slice(0, 8)}@example.test`;

  const server = () => app.getHttpServer();
  const post = (path: string) =>
    request(server())
      .post(`/api/prot/${protId}/${path}`)
      .set('Authorization', `Bearer ${token}`);
  const spoolFiles = () => readdirSync(spool);

  beforeAll(async () => {
    await assertMinioRunning();
    spool = mkdtempSync(join(tmpdir(), 'np-spool-test-'));
    process.env.UPLOAD_SPOOL_DIR = spool;
    ({ app } = await createE2eApp());
    dataSource = app.get(DataSource);
    storage = app.get(StorageService);
    await request(server())
      .post('/api/auth/register')
      .set('X-Forwarded-For', '10.32.2.1')
      .send({ email, password: PASSWORD, full_name: 'E2E legacy' })
      .expect(201);
    const res = await request(server())
      .post('/api/auth/login')
      .set('X-Forwarded-For', '10.32.2.1')
      .send({ email, password: PASSWORD })
      .expect(200);
    const body = res.body as { accessToken: string; user: { id: string } };
    token = body.accessToken;
    userId = body.user.id;
    await dataSource.query('UPDATE users SET role = $1 WHERE id = $2', [
      'kurator_daerah',
      userId,
    ]);
    const prot = await dataSource.getRepository(PROT).save({
      nama: `E2E LEGACY PROT ${randomUUID().slice(0, 8)}`,
      jenis: PROTJenis.PERMAINAN_RAKYAT,
      targetUsia: TargetUsia.SEMUA_USIA,
      status: PROTStatus.DRAFT,
      provinsiKode: '11',
      created_by: userId,
    });
    protId = prot.id;
  });

  afterAll(async () => {
    const prot = await dataSource.getRepository(PROT).findOneBy({ id: protId });
    for (const url of [
      ...(prot?.fotoKegiatan ?? []),
      ...(prot?.videoKegiatan ?? []),
      ...(prot?.dokumenKurikulum ?? []),
    ]) {
      await storage.deleteFile(url);
    }
    await dataSource.query('DELETE FROM audit_logs WHERE entity_id = $1', [
      protId,
    ]);
    await dataSource.query('DELETE FROM prot WHERE id = $1', [protId]);
    await dataSource.query('DELETE FROM users WHERE id = $1', [userId]);
    await app.close();
    delete process.env.UPLOAD_SPOOL_DIR;
    rmSync(spool, { recursive: true, force: true });
  });

  it('still works: a photo goes through disk to storage (public, as before) and the spool is empty afterwards', async () => {
    const res = await post('foto-kegiatan')
      .attach('files', PNG, { filename: 'a.png', contentType: 'image/png' })
      .expect(201);
    const url = (res.body as PROT).fotoKegiatan[0];
    expect(url).toContain('/prot/foto-kegiatan/');
    expect(await anonymousStatus(url)).toBe(200);
    expect(spoolFiles()).toEqual([]);
  });

  it('accepts 2 videos and refuses 3 (400 Too many files)', async () => {
    await post('video-kegiatan')
      .attach('files', MP4, { filename: 'a.mp4', contentType: 'video/mp4' })
      .attach('files', MP4, { filename: 'b.mp4', contentType: 'video/mp4' })
      .expect(201);
    await post('video-kegiatan')
      .attach('files', MP4, { filename: 'a.mp4', contentType: 'video/mp4' })
      .attach('files', MP4, { filename: 'b.mp4', contentType: 'video/mp4' })
      .attach('files', MP4, { filename: 'c.mp4', contentType: 'video/mp4' })
      .expect(400)
      .expect((res) =>
        expect(JSON.stringify(res.body)).toContain('Too many files'),
      );
    expect(spoolFiles()).toEqual([]);
  });

  it('refuses 6 PDFs (5 × 20 MB is the 100 MB total) and a wrong type per field', async () => {
    const six = post('dokumen-kurikulum');
    for (let i = 0; i < 6; i += 1) {
      six.attach('files', PDF, {
        filename: `${i}.pdf`,
        contentType: 'application/pdf',
      });
    }
    await six
      .expect(400)
      .expect((res) =>
        expect(JSON.stringify(res.body)).toContain('Too many files'),
      );
    await post('foto-kegiatan')
      .attach('files', PDF, {
        filename: 'x.pdf',
        contentType: 'application/pdf',
      })
      .expect(415);
    await post('dokumen-kurikulum')
      .attach('files', PNG, { filename: 'x.png', contentType: 'image/png' })
      .expect(415);
    expect(spoolFiles()).toEqual([]);
  });

  it('accepts a photo of exactly 10 MB (the limit is inclusive, like the form)', async () => {
    const exact = Buffer.concat([PNG, Buffer.alloc(10 * MB - PNG.length)]);
    await post('foto-kegiatan')
      .attach('files', exact, {
        filename: 'exact.png',
        contentType: 'image/png',
      })
      .expect(201);
    expect(spoolFiles()).toEqual([]);
  });

  it('refuses a photo above 10 MB (413) and removes what was spooled', async () => {
    const big = Buffer.concat([PNG, Buffer.alloc(10 * MB + 1)]);
    await post('foto-kegiatan')
      .attach('files', big, { filename: 'big.png', contentType: 'image/png' })
      .expect(413);
    expect(spoolFiles()).toEqual([]);
  });

  it('removes every spooled file when a request with two oversized photos fails', async () => {
    const big = Buffer.concat([PNG, Buffer.alloc(10 * MB + 1)]);
    await post('foto-kegiatan')
      .attach('files', big, { filename: 'a.png', contentType: 'image/png' })
      .attach('files', big, { filename: 'b.png', contentType: 'image/png' })
      .expect(413);
    await new Promise((r) => setTimeout(r, 500));
    expect(spoolFiles()).toEqual([]);
  });

  it('refuses a request whose declared size is above the 100 MB total before reading the body', async () => {
    // Raw request: headers only, a declared body of 101 MB that is never sent. The API must answer without reading it.
    const listener = server().listen(0, '127.0.0.1');
    await new Promise((r) => listener.once('listening', r));
    const address = listener.address() as import('node:net').AddressInfo;
    const status = await new Promise<number>((resolve, reject) => {
      const req = httpRequest(
        {
          host: '127.0.0.1',
          port: address.port,
          method: 'POST',
          path: `/api/prot/${protId}/foto-kegiatan`,
          headers: {
            Authorization: `Bearer ${token}`,
            'Content-Type': 'multipart/form-data; boundary=x',
            'Content-Length': String(101 * MB + MB + 1),
          },
        },
        (res) => {
          res.resume();
          resolve(res.statusCode ?? 0);
          req.destroy();
        },
      );
      req.on('error', reject);
      req.flushHeaders();
    });
    await new Promise((r) => listener.close(r));
    expect(status).toBe(413);
    expect(spoolFiles()).toEqual([]);
  });
});
