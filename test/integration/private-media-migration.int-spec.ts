/**
 * Phase 33 (Part A.3): RUNBOOK D.2 step 4 against the local test database and the local MinIO. Dry run first,
 * then apply: only own uploads of NOT published PROT move to the private prefix; everything else stays.
 */
import { ConfigService } from '@nestjs/config';
import { Test, TestingModule } from '@nestjs/testing';
import { TypeOrmModule } from '@nestjs/typeorm';
import { randomUUID } from 'node:crypto';
import { DataSource } from 'typeorm';
import awsConfig from '../../src/config/aws.config';
import { buildDataSourceOptions } from '../../src/config/data-source-options';
import { NormalizeProtMediaJsonb1795500000000 as JsonbMigration } from '../../src/migrations/1795500000000-NormalizeProtMediaJsonb';
import { PROT, PROTStatus } from '../../src/modules/prot/entities/prot.entity';
import {
  PreconditionError,
  PrivateMediaMigration,
  REQUIRED_MIGRATION,
} from '../../src/modules/prot/private-media-migration';
import { ProtMediaVisibilityService } from '../../src/modules/prot/prot-media-visibility.service';
import { MediaUpload } from '../../src/modules/storage/entities/media-upload.entity';
import { StorageService } from '../../src/modules/storage/storage.service';
import { User, UserRole } from '../../src/modules/users/entities/user.entity';
import { anonymousStatus, assertMinioRunning } from '../minio';
import { Fixtures } from './fixtures';

function fakeFile(name: string, mimetype: string): Express.Multer.File {
  const buffer = Buffer.from(`file ${name} ${randomUUID()}`);
  return {
    fieldname: 'files',
    originalname: name,
    encoding: '7bit',
    mimetype,
    size: buffer.length,
    buffer,
  } as Express.Multer.File;
}

describe('Make files of unpublished PROT private (integration, MinIO, Phase 33)', () => {
  let moduleRef: TestingModule;
  let dataSource: DataSource;
  let storage: StorageService;
  let fixtures: Fixtures;
  let owner: User;
  let lines: string[];
  let migration: PrivateMediaMigration;
  const createdKeys = new Set<string>();

  const upload = async (folder: string, name: string, type: string) => {
    const url = await storage.uploadFile(fakeFile(name, type), folder);
    createdKeys.add(storage.keyOf(url)!);
    return url;
  };
  const reload = (id: string) =>
    dataSource.getRepository(PROT).findOneByOrFail({ id });
  const setMedia = (id: string, media: Partial<PROT>) =>
    dataSource.getRepository(PROT).update({ id }, media);
  const linesOf = (id: string) => lines.filter((l) => l.includes(id));

  // Records and their media, created in beforeAll.
  let draft: PROT; // owns a photo, a video, a PDF, a foto alat; also holds an external link and a foreign bucket URL
  let draftUrls: Record<string, string>;
  let published: PROT; // ARSIP_NASIONAL: must never change
  let publishedUrl: string;
  let revisi: PROT; // REVISI holding a URL that the published record also uses: shared, must stay
  let wrongFolder: PROT; // a photo URL stored in the dokumen field: not "an upload of this field"
  let wrongFolderUrl: string;
  let missing: PROT; // URL of our bucket whose object does not exist

  beforeAll(async () => {
    await assertMinioRunning();
    moduleRef = await Test.createTestingModule({
      imports: [
        TypeOrmModule.forRoot(
          buildDataSourceOptions((key) => process.env[key]),
        ),
      ],
    }).compile();
    dataSource = moduleRef.get(DataSource);
    storage = new StorageService(new ConfigService({ aws: awsConfig() }));
    fixtures = new Fixtures(dataSource);
    // Older test runs may have left string-encoded rows (pre-Phase-33 code): apply item 6b first, as the deploy does.
    const qr = dataSource.createQueryRunner();
    await new JsonbMigration().up(qr);
    await qr.release();

    owner = await fixtures.user(UserRole.KURATOR_DAERAH);
    draft = await fixtures.prot(owner, PROTStatus.DRAFT);
    draftUrls = {
      foto: await upload('prot/foto-kegiatan', 'a.jpg', 'image/jpeg'),
      video: await upload('prot/video-kegiatan', 'v.mp4', 'video/mp4'),
      dok: await upload('prot/dokumen-kurikulum', 'd.pdf', 'application/pdf'),
      alat: await upload('prot/peralatan', 'p.png', 'image/png'),
    };
    await setMedia(draft.id, {
      fotoKegiatan: [
        draftUrls.foto,
        'https://other-bucket.s3.ap-southeast-2.amazonaws.com/prot/foto-kegiatan/0b2c5c4e-6f1a-4a51-9a53-2f3d9a9f0e11.jpg',
      ],
      videoKegiatan: [draftUrls.video],
      dokumenKurikulum: [draftUrls.dok],
      peralatan: [
        { nama: 'Tanpa foto' },
        {
          nama: 'Gasing',
          fotoAlat: [draftUrls.alat],
          urlPembelian: ['https://shop.example/x'],
        },
      ] as PROT['peralatan'],
    });

    published = await fixtures.prot(owner, PROTStatus.ARSIP_NASIONAL);
    publishedUrl = await upload('prot/foto-kegiatan', 'pub.jpg', 'image/jpeg');
    await setMedia(published.id, { fotoKegiatan: [publishedUrl] });

    revisi = await fixtures.prot(owner, PROTStatus.REVISI);
    await setMedia(revisi.id, { fotoKegiatan: [publishedUrl] });

    wrongFolder = await fixtures.prot(owner, PROTStatus.DIKURASI);
    wrongFolderUrl = await upload('prot/foto-kegiatan', 'w.jpg', 'image/jpeg');
    await setMedia(wrongFolder.id, { dokumenKurikulum: [wrongFolderUrl] });

    missing = await fixtures.prot(owner, PROTStatus.DIVERIFIKASI);
    await setMedia(missing.id, {
      fotoKegiatan: [
        storage.publicUrl(`prot/foto-kegiatan/${randomUUID()}.jpg`),
      ],
    });
  });

  beforeEach(() => {
    lines = [];
    migration = new PrivateMediaMigration(dataSource, storage, (l) =>
      lines.push(l),
    );
  });

  afterAll(async () => {
    const rows = await dataSource
      .getRepository(MediaUpload)
      .findBy({ user_id: owner.id });
    for (const key of [...createdKeys, ...rows.map((r) => r.object_key)]) {
      await storage.deleteKey(key).catch(() => undefined);
    }
    await fixtures.cleanup(); // users cascade into media_uploads
    await moduleRef.close();
  });

  it('dry run lists every planned move and skip and changes nothing', async () => {
    const before = await reload(draft.id);
    const report = await migration.run({ apply: false });
    expect(report.apply).toBe(false);
    const own = linesOf(draft.id);
    expect(own.filter((l) => l.startsWith('WOULD'))).toHaveLength(4);
    expect(own.join('\n')).toContain('not a URL of our bucket');
    expect(linesOf(published.id)).toEqual([]);
    expect(linesOf(revisi.id).join('\n')).toContain(
      'referenced by another PROT',
    );
    expect(linesOf(wrongFolder.id).join('\n')).toContain(
      'not an upload of this field',
    );
    expect(linesOf(missing.id).join('\n')).toContain('object does not exist');
    expect(await reload(draft.id)).toEqual(before);
    expect(await anonymousStatus(draftUrls.foto)).toBe(200);
    expect(
      await dataSource
        .getRepository(MediaUpload)
        .countBy({ record_id: draft.id }),
    ).toBe(0);
  });

  it('apply moves only the own files of unpublished records, logs every key, and makes them private', async () => {
    const report = await migration.run({ apply: true });
    expect(report.failedRecords).toEqual([]);
    const moved = linesOf(draft.id).filter((l) => l.startsWith('MOVE'));
    expect(moved).toHaveLength(4);

    const after = await reload(draft.id);
    const prefix = `pending/prot/${draft.id}/`;
    expect(after.fotoKegiatan[0]).toMatch(new RegExp(`^${prefix}`));
    expect(after.fotoKegiatan[1]).toContain('other-bucket'); // untouched
    expect(after.videoKegiatan[0]).toMatch(new RegExp(`^${prefix}`));
    expect(after.dokumenKurikulum[0]).toMatch(new RegExp(`^${prefix}`));
    expect(after.peralatan[0]).toEqual({ nama: 'Tanpa foto' });
    expect(after.peralatan[1].fotoAlat[0]).toMatch(new RegExp(`^${prefix}`));
    expect(after.peralatan[1].urlPembelian).toEqual(['https://shop.example/x']);

    for (const url of Object.values(draftUrls)) {
      expect(await anonymousStatus(url)).toBe(404); // public copy gone
    }
    const key = after.fotoKegiatan[0];
    expect(await anonymousStatus(storage.publicUrl(key))).toBe(403); // private
    expect(await storage.head(key)).not.toBeNull();

    const rows = await dataSource
      .getRepository(MediaUpload)
      .findBy({ record_id: draft.id });
    expect(rows).toHaveLength(4);
    for (const row of rows) {
      expect(row).toMatchObject({
        status: 'confirmed',
        is_public: false,
        user_id: owner.id,
        record_type: 'prot',
      });
    }
    expect(rows.find((r) => r.field === 'fotoAlat')?.peralatan_index).toBe(1);

    // Never touched: the published record, the shared file, the wrong folder.
    expect((await reload(published.id)).fotoKegiatan).toEqual([publishedUrl]);
    expect((await reload(revisi.id)).fotoKegiatan).toEqual([publishedUrl]);
    expect(await anonymousStatus(publishedUrl)).toBe(200);
    expect((await reload(wrongFolder.id)).dokumenKurikulum).toEqual([
      wrongFolderUrl,
    ]);
    expect(await anonymousStatus(wrongFolderUrl)).toBe(200);
  });

  it('is idempotent: a second apply moves nothing', async () => {
    const before = await reload(draft.id);
    await migration.run({ apply: true });
    expect(linesOf(draft.id).filter((l) => l.startsWith('MOVE'))).toEqual([]);
    expect(await reload(draft.id)).toEqual(before);
  });

  it('a moved file publishes like a Phase 32 private upload (back to the public layout)', async () => {
    const visibility = new ProtMediaVisibilityService(
      storage,
      dataSource.getRepository(MediaUpload),
    );
    const prot = await reload(draft.id);
    const plan = await visibility.prepare(prot, 'public');
    expect(plan.moves).toHaveLength(4);
    expect(plan.moves.map((m) => m.toKey).sort()).toEqual(
      Object.values(draftUrls)
        .map((u) => storage.keyOf(u)!)
        .sort(),
    );
    await visibility.abort(plan); // only the planning and the copies are under test here
  });

  it('refuses to run before the jsonb migration (item 6b) is recorded', async () => {
    await dataSource.query('DELETE FROM migrations WHERE name = $1', [
      REQUIRED_MIGRATION,
    ]);
    try {
      await expect(migration.run({ apply: true })).rejects.toBeInstanceOf(
        PreconditionError,
      );
    } finally {
      await dataSource.query(
        'INSERT INTO migrations ("timestamp", name) VALUES ($1, $2)',
        [1795500000000, REQUIRED_MIGRATION],
      );
    }
  });
});
