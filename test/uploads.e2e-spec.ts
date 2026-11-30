/**
 * Phase 32 direct-to-storage uploads, full AppModule against the local test database AND the local MinIO
 * (`npm run storage:up`; bucket nusantara-play-test). The test posts files to the presigned URL exactly like a browser
 * (multipart form: the policy fields, then the file).
 */
import { NestExpressApplication } from '@nestjs/platform-express';
import { randomUUID } from 'node:crypto';
import request from 'supertest';
import { DataSource } from 'typeorm';
import {
  PROT,
  PROTJenis,
  PROTStatus,
  TargetUsia,
} from '../src/modules/prot/entities/prot.entity';
import { StorageService } from '../src/modules/storage/storage.service';
import { MediaUpload } from '../src/modules/storage/entities/media-upload.entity';
import { UploadsService } from '../src/modules/uploads/uploads.service';
import { createE2eApp } from './e2e-app';
import { anonymousStatus, assertMinioRunning } from './minio';

const PASSWORD = 'correct horse battery';
const PNG = Buffer.concat([
  Buffer.from([0x89, 0x50, 0x4e, 0x47, 0x0d, 0x0a, 0x1a, 0x0a]),
  Buffer.alloc(64, 1),
]);
const MP4 = Buffer.concat([
  Buffer.from([0, 0, 0, 0x18]),
  Buffer.from('ftypmp42'),
  Buffer.alloc(64, 2),
]);
const PDF = Buffer.from('%PDF-1.4\n% test document\n%%EOF\n');
const HTML = Buffer.from('<html><script>alert(1)</script></html>');

interface Presign {
  uploadId: string;
  url: string;
  fields: Record<string, string>;
  key: string;
  maxBytes: number;
}

/** The `code` of an upload error answer. */
const codeOf = (res: { body: unknown }) => (res.body as { code?: string }).code;

/** What a browser does with a presigned POST. */
async function postToStorage(
  presign: Pick<Presign, 'url' | 'fields'>,
  body: Buffer,
  override: Record<string, string> = {},
): Promise<number> {
  const form = new FormData();
  for (const [k, v] of Object.entries({ ...presign.fields, ...override })) {
    form.append(k, v);
  }
  form.append('file', new Blob([body]), 'upload.bin');
  const res = await fetch(presign.url, { method: 'POST', body: form });
  await res.arrayBuffer();
  return res.status;
}

describe('Direct-to-storage uploads (e2e, Phase 32)', () => {
  let app: NestExpressApplication;
  let dataSource: DataSource;
  let storage: StorageService;
  const emails: string[] = [];
  const protIds: string[] = [];
  let ipCounter = 0;
  let owner: { token: string; userId: string };
  let other: { token: string; userId: string };
  let admin: { token: string; userId: string };
  let pakar: { token: string; userId: string };
  let protId: string;

  const server = () => app.getHttpServer();
  const freshIp = () => `10.32.0.${(ipCounter++ % 250) + 1}`;

  const userIds: string[] = [];

  async function login(label: string, role: string) {
    const email = `e2e-uploads-${label}-${randomUUID().slice(0, 8)}@example.test`;
    emails.push(email);
    const ip = freshIp();
    await request(server())
      .post('/api/auth/register')
      .set('X-Forwarded-For', ip)
      .send({ email, password: PASSWORD, full_name: `E2E ${label}` })
      .expect(201);
    const res = await request(server())
      .post('/api/auth/login')
      .set('X-Forwarded-For', ip)
      .send({ email, password: PASSWORD })
      .expect(200);
    const body = res.body as { accessToken: string; user: { id: string } };
    await dataSource.query('UPDATE users SET role = $1 WHERE id = $2', [
      role,
      body.user.id,
    ]);
    userIds.push(body.user.id);
    return { token: body.accessToken, userId: body.user.id };
  }

  async function makeProt(createdBy: string, status = PROTStatus.DRAFT) {
    const prot = await dataSource.getRepository(PROT).save({
      nama: `E2E UPLOAD PROT ${randomUUID().slice(0, 8)}`,
      jenis: PROTJenis.PERMAINAN_RAKYAT,
      targetUsia: TargetUsia.SEMUA_USIA,
      status,
      provinsiKode: '11',
      created_by: createdBy,
      peralatan: [{ nama: 'Alat uji', fotoAlat: [] }],
    });
    protIds.push(prot.id);
    return prot.id;
  }

  const presign = (token: string, body: object) =>
    request(server())
      .post('/api/uploads/presign')
      .set('Authorization', `Bearer ${token}`)
      .send(body);
  const confirm = (token: string, uploadId: string) =>
    request(server())
      .post('/api/uploads/confirm')
      .set('Authorization', `Bearer ${token}`)
      .send({ uploadId });
  const getProt = (token: string | null, id: string) => {
    const req = request(server()).get(`/api/prot/${id}`);
    if (token) req.set('Authorization', `Bearer ${token}`);
    return req;
  };

  async function uploadOk(
    field: string,
    contentType: string,
    body: Buffer,
    extra: object = {},
  ): Promise<Presign> {
    const res = await presign(owner.token, {
      recordType: 'prot',
      recordId: protId,
      field,
      contentType,
      size: body.length,
      ...extra,
    }).expect(200);
    const p = res.body as Presign;
    expect(await postToStorage(p, body)).toBe(204);
    await confirm(owner.token, p.uploadId).expect(200);
    return p;
  }

  beforeAll(async () => {
    await assertMinioRunning();
    ({ app } = await createE2eApp());
    dataSource = app.get(DataSource);
    storage = app.get(StorageService);
    owner = await login('owner', 'kurator_daerah');
    other = await login('other', 'kurator_daerah');
    admin = await login('admin', 'admin_kpoti');
    pakar = await login('pakar', 'pakar');
    protId = await makeProt(owner.userId);
  });

  afterAll(async () => {
    const rows = await dataSource
      .getRepository(MediaUpload)
      .find({ where: protIds.map((id) => ({ record_id: id })) });
    for (const row of rows) await storage.deleteKey(row.object_key);
    await dataSource.query(
      'DELETE FROM media_uploads WHERE user_id = ANY($1)',
      [userIds],
    );
    await dataSource.query('DELETE FROM audit_logs WHERE entity_id = ANY($1)', [
      protIds,
    ]);
    await dataSource.query('DELETE FROM prot WHERE id = ANY($1)', [protIds]);
    await dataSource.query('DELETE FROM users WHERE email = ANY($1)', [emails]);
    await app.close();
  });

  it('uploads a photo, a video, a PDF and an equipment photo; private until published; owner and reviewer see them', async () => {
    const photo = await uploadOk('fotoKegiatan', 'image/png', PNG);
    const video = await uploadOk('videoKegiatan', 'video/mp4', MP4);
    const pdf = await uploadOk('dokumenKurikulum', 'application/pdf', PDF);
    const alat = await uploadOk('fotoAlat', 'image/png', PNG, {
      peralatanIndex: 0,
    });
    expect(photo.key).toMatch(
      new RegExp(`^pending/prot/${protId}/[0-9a-f-]+\\.png$`),
    );
    expect(video.key.endsWith('.mp4')).toBe(true);
    expect(pdf.key.endsWith('.pdf')).toBe(true);

    // Stored as keys.
    const stored = await dataSource
      .getRepository(PROT)
      .findOneByOrFail({ id: protId });
    expect(stored.fotoKegiatan).toEqual([photo.key]);
    expect(stored.videoKegiatan).toEqual([video.key]);
    expect(stored.dokumenKurikulum).toEqual([pdf.key]);
    expect(stored.peralatan[0].fotoAlat).toEqual([alat.key]);

    // Anonymous GET of the object: 403. Anonymous API: the DRAFT does not exist.
    expect(await anonymousStatus(storage.publicUrl(photo.key))).toBe(403);
    await getProt(null, protId).expect(404);

    // Owner: short-lived presigned GETs that work.
    const mine = (await getProt(owner.token, protId).expect(200)).body as PROT;
    for (const url of [
      mine.fotoKegiatan[0],
      mine.videoKegiatan[0],
      mine.dokumenKurikulum[0],
      mine.peralatan[0].fotoAlat![0],
    ]) {
      expect(url).toContain('X-Amz-Signature=');
      expect(url).toMatch(/X-Amz-Expires=(\d+)/);
      expect(Number(/X-Amz-Expires=(\d+)/.exec(url)![1])).toBeLessThanOrEqual(
        900,
      );
      expect(await anonymousStatus(url)).toBe(200);
    }
    // Admin (reviewer) sees them too; the edit form's PATCH with the view URLs keeps the keys.
    const asAdmin = (await getProt(admin.token, protId).expect(200))
      .body as PROT;
    expect(asAdmin.fotoKegiatan[0]).toContain('X-Amz-Signature=');
    await request(server())
      .patch(`/api/prot/${protId}`)
      .set('Authorization', `Bearer ${owner.token}`)
      .send({
        peralatan: mine.peralatan.map((p) => ({
          nama: p.nama,
          fotoAlat: p.fotoAlat,
        })),
      })
      .expect(200);
    const afterPatch = await dataSource
      .getRepository(PROT)
      .findOneByOrFail({ id: protId });
    expect(afterPatch.peralatan[0].fotoAlat).toEqual([alat.key]);
  });

  it('refuses a content type outside the field allow-list (presign) and a different type at the storage', async () => {
    const bad = await presign(owner.token, {
      recordType: 'prot',
      recordId: protId,
      field: 'fotoKegiatan',
      contentType: 'text/html',
      size: 10,
    }).expect(400);
    expect(codeOf(bad)).toBe('type_not_allowed');
    await presign(owner.token, {
      recordType: 'prot',
      recordId: protId,
      field: 'dokumenKurikulum',
      contentType: 'image/png',
      size: 10,
    }).expect(400);

    const p = (
      await presign(owner.token, {
        recordType: 'prot',
        recordId: protId,
        field: 'fotoKegiatan',
        contentType: 'image/png',
        size: PNG.length,
      }).expect(200)
    ).body as Presign;
    expect(await postToStorage(p, PNG, { 'Content-Type': 'text/html' })).toBe(
      403,
    );
  });

  it('refuses files that are too large (declared and actual)', async () => {
    const declared = await presign(owner.token, {
      recordType: 'prot',
      recordId: protId,
      field: 'fotoKegiatan',
      contentType: 'image/png',
      size: 10 * 1024 * 1024 + 1,
    }).expect(400);
    expect(codeOf(declared)).toBe('too_large');
    await presign(owner.token, {
      recordType: 'prot',
      recordId: protId,
      field: 'videoKegiatan',
      contentType: 'video/mp4',
      size: 50 * 1024 * 1024 + 1,
    }).expect(400);
    await presign(owner.token, {
      recordType: 'prot',
      recordId: protId,
      field: 'dokumenKurikulum',
      contentType: 'application/pdf',
      size: 20 * 1024 * 1024 + 1,
    }).expect(400);

    // Lies about the size: the storage policy (content-length-range) refuses the body.
    const p = (
      await presign(owner.token, {
        recordType: 'prot',
        recordId: protId,
        field: 'fotoKegiatan',
        contentType: 'image/png',
        size: 100,
      }).expect(200)
    ).body as Presign;
    const big = Buffer.concat([PNG, Buffer.alloc(10 * 1024 * 1024 + 1)]);
    expect(await postToStorage(p, big)).toBe(400);
    const empty = await presign(owner.token, {
      recordType: 'prot',
      recordId: protId,
      field: 'fotoKegiatan',
      contentType: 'image/png',
      size: 0,
    }).expect(400);
    expect(codeOf(empty)).toBe('empty_file');
  });

  it("refuses a different key at the storage and another user's upload id at confirm", async () => {
    const p = (
      await presign(owner.token, {
        recordType: 'prot',
        recordId: protId,
        field: 'fotoKegiatan',
        contentType: 'image/png',
        size: PNG.length,
      }).expect(200)
    ).body as Presign;
    const otherKey = `prot/foto-kegiatan/${randomUUID()}.png`;
    expect(await postToStorage(p, PNG, { key: otherKey })).toBe(403);
    expect(await anonymousStatus(storage.publicUrl(otherKey))).toBe(404);

    expect(await postToStorage(p, PNG)).toBe(204);
    const foreign = await confirm(other.token, p.uploadId).expect(404);
    expect(codeOf(foreign)).toBe('not_found');
    await confirm(owner.token, randomUUID()).expect(404);
  });

  it("refuses someone else's record, a pakar, a non-editable record and an invalid equipment index", async () => {
    await presign(other.token, {
      recordType: 'prot',
      recordId: protId,
      field: 'fotoKegiatan',
      contentType: 'image/png',
      size: 10,
    }).expect(403);
    await presign(pakar.token, {
      recordType: 'prot',
      recordId: protId,
      field: 'fotoKegiatan',
      contentType: 'image/png',
      size: 10,
    }).expect(403);
    const submitted = await makeProt(owner.userId, PROTStatus.DIKURASI);
    await presign(owner.token, {
      recordType: 'prot',
      recordId: submitted,
      field: 'fotoKegiatan',
      contentType: 'image/png',
      size: 10,
    }).expect(400);
    await presign(owner.token, {
      recordType: 'prot',
      recordId: protId,
      field: 'fotoAlat',
      peralatanIndex: 5,
      contentType: 'image/png',
      size: 10,
    }).expect(400);
    await presign(owner.token, {
      recordType: 'prot',
      recordId: randomUUID(),
      field: 'fotoKegiatan',
      contentType: 'image/png',
      size: 10,
    }).expect(404);
    await presign(owner.token, {
      recordType: 'nft',
      field: 'image',
      contentType: 'image/png',
      size: 10,
    }).expect(403);
  });

  it('rejects a file whose bytes do not match the claimed type and deletes it', async () => {
    const p = (
      await presign(owner.token, {
        recordType: 'prot',
        recordId: protId,
        field: 'fotoKegiatan',
        contentType: 'image/png',
        size: HTML.length,
      }).expect(200)
    ).body as Presign;
    expect(await postToStorage(p, HTML)).toBe(204);
    const res = await confirm(owner.token, p.uploadId).expect(400);
    expect(codeOf(res)).toBe('signature_mismatch');
    expect(await storage.head(p.key)).toBeNull();
    expect(codeOf(await confirm(owner.token, p.uploadId).expect(409))).toBe(
      'rejected',
    );
  });

  it('refuses a confirm before the file arrived, then a replayed confirm', async () => {
    const p = (
      await presign(owner.token, {
        recordType: 'prot',
        recordId: protId,
        field: 'dokumenKurikulum',
        contentType: 'application/pdf',
        size: PDF.length,
      }).expect(200)
    ).body as Presign;
    expect(codeOf(await confirm(owner.token, p.uploadId).expect(400))).toBe(
      'upload_missing',
    );
    expect(await postToStorage(p, PDF)).toBe(204);
    await confirm(owner.token, p.uploadId).expect(200);
    expect(codeOf(await confirm(owner.token, p.uploadId).expect(409))).toBe(
      'already_confirmed',
    );
    const record = await dataSource
      .getRepository(PROT)
      .findOneByOrFail({ id: protId });
    expect(record.dokumenKurikulum.filter((k) => k === p.key)).toHaveLength(1);
  });

  it('expires: the storage refuses an expired policy, confirm refuses an upload older than 24 h', async () => {
    const key = `pending/prot/${protId}/${randomUUID()}.png`;
    const short = await storage.presignPost(key, 'image/png', 1024, 1);
    await new Promise((r) => setTimeout(r, 2500));
    expect(await postToStorage(short, PNG)).toBe(403);

    const p = (
      await presign(owner.token, {
        recordType: 'prot',
        recordId: protId,
        field: 'fotoKegiatan',
        contentType: 'image/png',
        size: PNG.length,
      }).expect(200)
    ).body as Presign;
    expect(await postToStorage(p, PNG)).toBe(204);
    await dataSource.query(
      `UPDATE media_uploads SET created_at = now() - interval '25 hours' WHERE id = $1`,
      [p.uploadId],
    );
    expect(codeOf(await confirm(owner.token, p.uploadId).expect(410))).toBe(
      'expired',
    );

    // The daily cleanup removes it (row and object).
    const removed = await app.get(UploadsService).cleanupStale();
    expect(removed).toBeGreaterThanOrEqual(1);
    expect(await storage.head(p.key)).toBeNull();
    expect(
      await dataSource.getRepository(MediaUpload).findOneBy({ id: p.uploadId }),
    ).toBeNull();
  });

  it('caps the open uploads per user', async () => {
    // A fresh user and record, so the per-user throttle (60 / min) is not already used up by the other tests.
    const capper = await login('capper', 'kurator_daerah');
    const capProt = await makeProt(capper.userId);
    const service = app.get(UploadsService);
    const cap = service.config.maxPendingPerUser;
    const open = await dataSource.getRepository(MediaUpload).countBy({
      user_id: capper.userId,
      status: 'issued',
    });
    expect(open).toBe(0);
    for (let i = open; i < cap; i += 1) {
      await presign(capper.token, {
        recordType: 'prot',
        recordId: capProt,
        field: 'fotoKegiatan',
        contentType: 'image/png',
        size: 10,
      }).expect(200);
    }
    const res = await presign(capper.token, {
      recordType: 'prot',
      recordId: capProt,
      field: 'fotoKegiatan',
      contentType: 'image/png',
      size: 10,
    }).expect(429);
    expect(codeOf(res)).toBe('too_many_pending');
    await dataSource.query(
      `DELETE FROM media_uploads WHERE user_id = $1 AND status = 'issued'`,
      [capper.userId],
    );
  });

  it('NFT images (admin): checked, then public at once under images/nfts/', async () => {
    const p = (
      await presign(admin.token, {
        recordType: 'nft',
        field: 'image',
        contentType: 'image/png',
        size: PNG.length,
      }).expect(200)
    ).body as Presign;
    expect(p.key.startsWith('pending/nft/')).toBe(true);
    expect(await postToStorage(p, PNG)).toBe(204);
    const res = await confirm(admin.token, p.uploadId).expect(200);
    const url = (res.body as { url: string }).url;
    expect(url).toContain('/images/nfts/');
    expect(await anonymousStatus(url)).toBe(200);
    expect(await storage.head(p.key)).toBeNull();
    await storage.deleteFile(url);
  });
});
