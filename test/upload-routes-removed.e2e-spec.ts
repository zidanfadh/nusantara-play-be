/**
 * Phase 33 (Part A.1): the generic /api/upload/* routes are gone, and no remaining route deletes a file that belongs
 * to another user or to a published PROT. Full AppModule against the local test database and the local MinIO.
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
import { createE2eApp } from './e2e-app';
import { anonymousStatus, assertMinioRunning } from './minio';
import { PNG } from './uploads-helpers';

const PASSWORD = 'correct horse battery';

describe('Generic upload routes removed, media deletes limited to own files (e2e, Phase 33)', () => {
  let app: NestExpressApplication;
  let dataSource: DataSource;
  let storage: StorageService;
  const users: Record<
    'attacker' | 'victim' | 'admin',
    { id: string; token: string }
  > = {} as never;
  const protIds: string[] = [];
  const createdUrls: string[] = [];

  const server = () => app.getHttpServer();
  const auth = (who: keyof typeof users) => `Bearer ${users[who].token}`;

  async function signUp(
    who: keyof typeof users,
    role: string,
    ip: string,
  ): Promise<void> {
    const email = `e2e-p33-${who}-${randomUUID().slice(0, 8)}@example.test`;
    await request(server())
      .post('/api/auth/register')
      .set('X-Forwarded-For', ip)
      .send({ email, password: PASSWORD, full_name: `E2E ${who}` })
      .expect(201);
    const res = await request(server())
      .post('/api/auth/login')
      .set('X-Forwarded-For', ip)
      .send({ email, password: PASSWORD })
      .expect(200);
    const body = res.body as { accessToken: string; user: { id: string } };
    users[who] = { id: body.user.id, token: body.accessToken };
    await dataSource.query('UPDATE users SET role = $1 WHERE id = $2', [
      role,
      body.user.id,
    ]);
  }

  async function draftOf(who: keyof typeof users): Promise<string> {
    const prot = await dataSource.getRepository(PROT).save({
      nama: `E2E P33 PROT ${randomUUID().slice(0, 8)}`,
      jenis: PROTJenis.PERMAINAN_RAKYAT,
      targetUsia: TargetUsia.SEMUA_USIA,
      status: PROTStatus.DRAFT,
      provinsiKode: '11',
      created_by: users[who].id,
    });
    protIds.push(prot.id);
    return prot.id;
  }

  /** One photo through the legacy route (public at once in legacy mode, as in production today). */
  async function uploadPhoto(who: keyof typeof users, protId: string) {
    const res = await request(server())
      .post(`/api/prot/${protId}/foto-kegiatan`)
      .set('Authorization', auth(who))
      .attach('files', PNG, { filename: 'a.png', contentType: 'image/png' })
      .expect(201);
    const list = (res.body as PROT).fotoKegiatan;
    const url = list[list.length - 1];
    createdUrls.push(url);
    return url;
  }

  /** The attacker stores `value` in their own draft and removes it again through the index route. */
  async function injectAndRemove(value: string): Promise<void> {
    const own = await draftOf('attacker');
    await request(server())
      .patch(`/api/prot/${own}`)
      .set('Authorization', auth('attacker'))
      .send({ fotoKegiatan: [value] })
      .expect(200)
      .expect((res) =>
        expect((res.body as PROT).fotoKegiatan).toEqual([value]),
      );
    await request(server())
      .delete(`/api/prot/${own}/foto-kegiatan/0`)
      .set('Authorization', auth('attacker'))
      .expect(200)
      .expect((res) => expect((res.body as PROT).fotoKegiatan).toEqual([]));
  }

  beforeAll(async () => {
    await assertMinioRunning();
    ({ app } = await createE2eApp());
    dataSource = app.get(DataSource);
    storage = app.get(StorageService);
    await signUp('attacker', 'kurator_daerah', '10.33.1.1');
    await signUp('victim', 'kurator_daerah', '10.33.1.2');
    await signUp('admin', 'admin_kpoti', '10.33.1.3');
  });

  afterAll(async () => {
    for (const url of createdUrls) {
      await storage.deleteFile(url).catch(() => undefined);
    }
    if (protIds.length > 0) {
      await dataSource.query(
        'DELETE FROM audit_logs WHERE entity_id = ANY($1::uuid[])',
        [protIds],
      );
      await dataSource.query('DELETE FROM prot WHERE id = ANY($1::uuid[])', [
        protIds,
      ]);
    }
    const ids = Object.values(users).map((u) => u.id);
    await dataSource.query('DELETE FROM users WHERE id = ANY($1::uuid[])', [
      ids,
    ]);
    await app.close();
  });

  it.each(['image', 'avatar', 'document', 'video'])(
    'POST /api/upload/%s answers 404 (also for admin_kpoti)',
    async (kind) => {
      await request(server())
        .post(`/api/upload/${kind}`)
        .set('Authorization', auth('admin'))
        .attach('file', PNG, { filename: 'a.png', contentType: 'image/png' })
        .expect(404);
    },
  );

  it('DELETE /api/upload/file answers 404 and deletes nothing', async () => {
    const victimDraft = await draftOf('victim');
    const url = await uploadPhoto('victim', victimDraft);
    for (const who of ['attacker', 'admin'] as const) {
      await request(server())
        .delete('/api/upload/file')
        .set('Authorization', auth(who))
        .send({ url })
        .expect(404);
    }
    expect(await anonymousStatus(url)).toBe(200);
  });

  it("keeps a published PROT's file that another kurator put into their own draft", async () => {
    const published = await draftOf('victim');
    const url = await uploadPhoto('victim', published);
    await dataSource.query('UPDATE prot SET status = $1 WHERE id = $2', [
      PROTStatus.ARSIP_NASIONAL,
      published,
    ]);
    await injectAndRemove(url);
    expect(await anonymousStatus(url)).toBe(200);
  });

  it("keeps another user's draft file", async () => {
    const victimDraft = await draftOf('victim');
    const url = await uploadPhoto('victim', victimDraft);
    await injectAndRemove(url);
    expect(await anonymousStatus(url)).toBe(200);
  });

  it('keeps the object behind a forged host or another prefix (no .amazonaws.com fallback)', async () => {
    const victimDraft = await draftOf('victim');
    const url = await uploadPhoto('victim', victimDraft);
    const key = storage.keyOf(url)!;
    await injectAndRemove(`https://evil.s3.amazonaws.com/${key}`);
    expect(await anonymousStatus(url)).toBe(200);
  });

  it('an admin cannot remove media of a published PROT through the index routes (Phase 25 route only)', async () => {
    const published = await draftOf('victim');
    const url = await uploadPhoto('victim', published);
    await dataSource.query('UPDATE prot SET status = $1 WHERE id = $2', [
      PROTStatus.ARSIP_NASIONAL,
      published,
    ]);
    await request(server())
      .delete(`/api/prot/${published}/foto-kegiatan/0`)
      .set('Authorization', auth('admin'))
      .expect(400);
    expect(await anonymousStatus(url)).toBe(200);
  });

  it('still deletes the own file when its owner removes it', async () => {
    const own = await draftOf('attacker');
    const url = await uploadPhoto('attacker', own);
    expect(await anonymousStatus(url)).toBe(200);
    await request(server())
      .delete(`/api/prot/${own}/foto-kegiatan/0`)
      .set('Authorization', auth('attacker'))
      .expect(200);
    expect(await anonymousStatus(url)).toBe(404);
  });
});
