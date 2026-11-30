/**
 * Phase 32 publish / unpublish of direct uploads, full AppModule against the local test database and the local MinIO
 * (`npm run storage:up`): publish moves the private files to the public prefix, REVISI (Phase 25 admin route) moves
 * them back; partial failures leave a consistent record and a retry works.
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
import { ProtMediaVisibilityService } from '../src/modules/prot/prot-media-visibility.service';
import { createE2eApp } from './e2e-app';
import { anonymousStatus, assertMinioRunning } from './minio';
import { MP4, PDF, PNG, postToStorage, type Presign } from './uploads-helpers';

const PASSWORD = 'correct horse battery';

describe('Publish / unpublish of direct uploads (e2e, Phase 32)', () => {
  let app: NestExpressApplication;
  let dataSource: DataSource;
  let storage: StorageService;
  const emails: string[] = [];
  const userIds: string[] = [];
  const protIds: string[] = [];
  const legacyUrls: string[] = [];
  let ipCounter = 0;
  let owner: { token: string; userId: string };
  let admin: { token: string; userId: string };

  const server = () => app.getHttpServer();
  const freshIp = () => `10.32.1.${(ipCounter++ % 250) + 1}`;
  const repo = () => dataSource.getRepository(PROT);

  async function login(label: string, role: string) {
    const email = `e2e-publish-${label}-${randomUUID().slice(0, 8)}@example.test`;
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

  async function upload(
    protId: string,
    field: string,
    contentType: string,
    body: Buffer,
    extra: object = {},
  ): Promise<string> {
    const res = await request(server())
      .post('/api/uploads/presign')
      .set('Authorization', `Bearer ${owner.token}`)
      .send({
        recordType: 'prot',
        recordId: protId,
        field,
        contentType,
        size: body.length,
        ...extra,
      })
      .expect(200);
    const p = res.body as Presign;
    expect(await postToStorage(p, body)).toBe(204);
    await request(server())
      .post('/api/uploads/confirm')
      .set('Authorization', `Bearer ${owner.token}`)
      .send({ uploadId: p.uploadId })
      .expect(200);
    return p.key;
  }

  /** A DRAFT with a photo, a video, a PDF and an equipment photo (+ one legacy public photo), then DIVERIFIKASI. */
  async function verifiedRecord(withLegacy = false) {
    const prot = await repo().save({
      nama: `E2E PUBLISH PROT ${randomUUID().slice(0, 8)}`,
      jenis: PROTJenis.PERMAINAN_RAKYAT,
      targetUsia: TargetUsia.SEMUA_USIA,
      status: PROTStatus.DRAFT,
      provinsiKode: '11',
      created_by: owner.userId,
      peralatan: [{ nama: 'Alat uji', fotoAlat: [] }],
    });
    protIds.push(prot.id);
    const keys = {
      photo: await upload(prot.id, 'fotoKegiatan', 'image/png', PNG),
      video: await upload(prot.id, 'videoKegiatan', 'video/mp4', MP4),
      pdf: await upload(prot.id, 'dokumenKurikulum', 'application/pdf', PDF),
      alat: await upload(prot.id, 'fotoAlat', 'image/png', PNG, {
        peralatanIndex: 0,
      }),
    };
    let legacy: string | null = null;
    if (withLegacy) {
      legacy = await storage.uploadFile(
        {
          originalname: 'legacy.png',
          mimetype: 'image/png',
          size: PNG.length,
          buffer: PNG,
        } as Express.Multer.File,
        'prot/foto-kegiatan',
      );
      legacyUrls.push(legacy);
      const r = await repo().findOneByOrFail({ id: prot.id });
      await repo().update(
        { id: prot.id },
        { fotoKegiatan: [legacy, ...r.fotoKegiatan] },
      );
    }
    await repo().update({ id: prot.id }, { status: PROTStatus.DIVERIFIKASI });
    return { id: prot.id, keys, legacy };
  }

  const publish = (id: string) =>
    request(server())
      .post(`/api/verifikasi/prot/${id}/publish`)
      .set('Authorization', `Bearer ${admin.token}`)
      .send({});
  const toRevisi = (id: string) =>
    request(server())
      .post(`/api/admin/prot/${id}/revisi`)
      .set('Authorization', `Bearer ${admin.token}`)
      .send({ reason: 'Uji Phase 32: kembali ke revisi' });

  const allValues = (p: PROT) => [
    ...p.fotoKegiatan,
    ...p.videoKegiatan,
    ...p.dokumenKurikulum,
    ...(p.peralatan[0].fotoAlat ?? []),
  ];

  beforeAll(async () => {
    await assertMinioRunning();
    ({ app } = await createE2eApp());
    dataSource = app.get(DataSource);
    storage = app.get(StorageService);
    owner = await login('owner', 'kurator_daerah');
    admin = await login('admin', 'admin_kpoti');
  });

  afterEach(() => jest.restoreAllMocks());

  /** The n-th storage copy of the next request fails (the others really copy). */
  function failCopyOnCall(n: number): void {
    const original = storage.copy.bind(storage) as (
      from: string,
      to: string,
    ) => Promise<void>;
    let calls = 0;
    jest
      .spyOn(storage, 'copy')
      .mockImplementation((from: string, to: string): Promise<void> => {
        calls += 1;
        if (calls === n) {
          return Promise.reject(
            Object.assign(new Error('copy failed'), { name: 'InternalError' }),
          );
        }
        return original(from, to);
      });
  }

  afterAll(async () => {
    const rows = await dataSource
      .getRepository(MediaUpload)
      .find({ where: protIds.map((id) => ({ record_id: id })) });
    for (const row of rows) await storage.deleteKey(row.object_key);
    for (const url of legacyUrls) await storage.deleteFile(url);
    await dataSource.query(
      'DELETE FROM media_uploads WHERE user_id = ANY($1)',
      [userIds],
    );
    await dataSource.query('DELETE FROM audit_logs WHERE entity_id = ANY($1)', [
      protIds.map(String),
    ]);
    await dataSource.query('DELETE FROM prot WHERE id = ANY($1)', [protIds]);
    await dataSource.query('DELETE FROM users WHERE email = ANY($1)', [emails]);
    await app.close();
  });

  it('publish: private files become public (200), private copies are gone; REVISI makes them private again', async () => {
    const { id, keys, legacy } = await verifiedRecord(true);
    for (const key of Object.values(keys)) {
      expect(await anonymousStatus(storage.publicUrl(key))).toBe(403);
    }

    const res = await publish(id).expect(201);
    expect((res.body as PROT).status).toBe(PROTStatus.ARSIP_NASIONAL);

    const published = await repo().findOneByOrFail({ id });
    const urls = allValues(published);
    expect(urls[0]).toBe(legacy);
    expect(published.fotoKegiatan[1]).toBe(
      storage.publicUrl(
        keys.photo.replace(`pending/prot/${id}`, 'prot/foto-kegiatan'),
      ),
    );
    expect(published.videoKegiatan[0]).toContain('/prot/video-kegiatan/');
    expect(published.dokumenKurikulum[0]).toContain('/prot/dokumen-kurikulum/');
    expect(published.peralatan[0].fotoAlat![0]).toContain('/prot/peralatan/');
    for (const url of urls) {
      expect(url).not.toContain('X-Amz');
      expect(await anonymousStatus(url)).toBe(200);
    }
    for (const key of Object.values(keys)) {
      expect(await storage.head(key)).toBeNull();
    }
    const rows = await dataSource
      .getRepository(MediaUpload)
      .findBy({ record_id: id });
    expect(
      rows.every((r) => r.is_public && r.object_key.startsWith('prot/')),
    ).toBe(true);

    // The public API now shows the record with plain public URLs.
    const pub = (await request(server()).get(`/api/prot/${id}`).expect(200))
      .body as PROT;
    expect(allValues(pub)).toEqual(urls);

    // Publish again: refused by the status rule, nothing changes.
    await publish(id).expect(400);
    expect(allValues(await repo().findOneByOrFail({ id }))).toEqual(urls);

    // Back to REVISI (Phase 25 route): private again, public copies deleted; the legacy file stays (denylist).
    const back = await toRevisi(id).expect(200);
    expect((back.body as { changed: boolean }).changed).toBe(true);
    const revisi = await repo().findOneByOrFail({ id });
    expect(revisi.status).toBe(PROTStatus.REVISI);
    expect(revisi.fotoKegiatan[0]).toBe(legacy);
    expect(await anonymousStatus(legacy!)).toBe(200);
    const privateValues = allValues(revisi).slice(1);
    expect(privateValues).toHaveLength(Object.values(keys).length);
    for (const v of privateValues) {
      expect(v.startsWith(`pending/prot/${id}/`)).toBe(true);
      expect(await anonymousStatus(storage.publicUrl(v))).toBe(403);
      expect(await storage.head(v)).not.toBeNull();
    }
    for (const url of urls.slice(1)) {
      expect(await anonymousStatus(url)).toBe(404);
    }
    await request(server()).get(`/api/prot/${id}`).expect(404);
    const mine = (
      await request(server())
        .get(`/api/prot/${id}`)
        .set('Authorization', `Bearer ${owner.token}`)
        .expect(200)
    ).body as PROT;
    expect(mine.fotoKegiatan[1]).toContain('X-Amz-Signature=');
    expect(await anonymousStatus(mine.fotoKegiatan[1])).toBe(200);

    // A leftover public copy (as if a delete had failed) is removed by a repeated REVISI call.
    const leftover = privateValues[0].replace(
      `pending/prot/${id}`,
      'prot/foto-kegiatan',
    );
    await storage.copy(privateValues[0], leftover);
    expect(await anonymousStatus(storage.publicUrl(leftover))).toBe(200);
    expect((await toRevisi(id).expect(200)).body).toMatchObject({
      changed: false,
    });
    expect(await anonymousStatus(storage.publicUrl(leftover))).toBe(404);

    // Publish again after the correction works (DIVERIFIKASI by the normal flow; set directly here).
    await repo().update({ id }, { status: PROTStatus.DIVERIFIKASI });
    await publish(id).expect(201);
    const again = await repo().findOneByOrFail({ id });
    for (const url of allValues(again))
      expect(await anonymousStatus(url)).toBe(200);
  });

  it('publish: a failing copy leaves the record DIVERIFIKASI with working private media and no public copy; retry succeeds', async () => {
    const { id, keys } = await verifiedRecord();
    failCopyOnCall(3);
    await publish(id).expect(503);
    const after = await repo().findOneByOrFail({ id });
    expect(after.status).toBe(PROTStatus.DIVERIFIKASI);
    expect(
      allValues(after).every((v) => v.startsWith(`pending/prot/${id}/`)),
    ).toBe(true);
    for (const key of Object.values(keys)) {
      expect(await storage.head(key)).not.toBeNull();
      const pub = key.replace(`pending/prot/${id}/`, '');
      for (const folder of [
        'foto-kegiatan',
        'video-kegiatan',
        'dokumen-kurikulum',
        'peralatan',
      ]) {
        expect(await storage.head(`prot/${folder}/${pub}`)).toBeNull();
      }
    }
    jest.restoreAllMocks();
    await publish(id).expect(201);
    expect((await repo().findOneByOrFail({ id })).status).toBe(
      PROTStatus.ARSIP_NASIONAL,
    );
  });

  it('publish: a failing database step removes the public copies again', async () => {
    const { id, keys } = await verifiedRecord();
    jest
      .spyOn(app.get(ProtMediaVisibilityService), 'apply')
      .mockRejectedValueOnce(new Error('database down'));
    await publish(id).expect(500);
    const after = await repo().findOneByOrFail({ id });
    expect(after.status).toBe(PROTStatus.DIVERIFIKASI);
    for (const key of Object.values(keys)) {
      expect(await storage.head(key)).not.toBeNull();
    }
    expect(
      await storage.head(
        keys.photo.replace(`pending/prot/${id}`, 'prot/foto-kegiatan'),
      ),
    ).toBeNull();
  });

  it('REVISI: a failing copy leaves the record published and public; retry succeeds', async () => {
    const { id } = await verifiedRecord();
    await publish(id).expect(201);
    const urls = allValues(await repo().findOneByOrFail({ id }));
    failCopyOnCall(2);
    await toRevisi(id).expect(503);
    const after = await repo().findOneByOrFail({ id });
    expect(after.status).toBe(PROTStatus.ARSIP_NASIONAL);
    expect(allValues(after)).toEqual(urls);
    for (const url of urls) expect(await anonymousStatus(url)).toBe(200);
    const pendingLeft = await dataSource
      .getRepository(MediaUpload)
      .findBy({ record_id: id, is_public: false });
    expect(pendingLeft).toHaveLength(0);
    jest.restoreAllMocks();
    await toRevisi(id).expect(200);
    for (const url of urls) expect(await anonymousStatus(url)).toBe(404);
  });

  it('admin removal accepts the view URL of a private file and deletes the object', async () => {
    const { id, keys } = await verifiedRecord();
    const view = (
      await request(server())
        .get(`/api/prot/${id}`)
        .set('Authorization', `Bearer ${admin.token}`)
        .expect(200)
    ).body as PROT;
    const res = await request(server())
      .post(`/api/admin/prot/${id}/media/remove`)
      .set('Authorization', `Bearer ${admin.token}`)
      .send({
        field: 'fotoKegiatan',
        url: view.fotoKegiatan[0],
        reason: 'Uji Phase 32 hapus',
      })
      .expect(200);
    expect(res.body).toMatchObject({ removed: true, s3Deleted: true });
    expect((await repo().findOneByOrFail({ id })).fotoKegiatan).toEqual([]);
    expect(await storage.head(keys.photo)).toBeNull();
  });
});
