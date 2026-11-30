/**
 * Phase 33 (Part A.2): PROT media in jsonb. New writes are real arrays; migration 1795500000000 converts the older
 * string-encoded values without changing what the app reads, leaves correct rows untouched, and is idempotent.
 * Runs against the local test database.
 */
import { Test, TestingModule } from '@nestjs/testing';
import { TypeOrmModule } from '@nestjs/typeorm';
import { DataSource, Repository } from 'typeorm';
import { buildDataSourceOptions } from '../../src/config/data-source-options';
import { NormalizeProtMediaJsonb1795500000000 as Migration } from '../../src/migrations/1795500000000-NormalizeProtMediaJsonb';
import { JsonbArrayTransformer } from '../../src/modules/prot/entities/jsonb-array.transformer';
import { PROT, PROTStatus } from '../../src/modules/prot/entities/prot.entity';
import { Fixtures } from './fixtures';

const COLS = [
  'fotoKegiatan',
  'videoKegiatan',
  'dokumen_kurikulum',
  'peralatan',
];
const decode = (v: unknown) => JsonbArrayTransformer.from(v) as unknown;

/** The verification query of the runbook: must be 0 after the migration. */
export const STRING_VALUES_SQL = `
SELECT count(*)::int AS n FROM prot
 WHERE jsonb_typeof("fotoKegiatan") = 'string'
    OR jsonb_typeof("videoKegiatan") = 'string'
    OR jsonb_typeof(dokumen_kurikulum) = 'string'
    OR jsonb_typeof(peralatan) = 'string'
    OR (jsonb_typeof(peralatan) = 'array' AND EXISTS (
         SELECT 1 FROM jsonb_array_elements(peralatan) e
          WHERE jsonb_typeof(e) = 'object' AND jsonb_typeof(e -> 'fotoAlat') = 'string'))`;

describe('PROT media jsonb shape (integration, Phase 33)', () => {
  let moduleRef: TestingModule;
  let dataSource: DataSource;
  let repo: Repository<PROT>;
  let fixtures: Fixtures;
  const ids: Record<string, string> = {};

  const raw = async (id: string) =>
    (
      await dataSource.query<Record<string, unknown>[]>(
        `SELECT ${COLS.map((c) => `"${c}"`).join(', ')} FROM prot WHERE id = $1`,
        [id],
      )
    )[0];
  const types = async (id: string) =>
    (
      await dataSource.query<Record<string, string | null>[]>(
        `SELECT ${COLS.map((c) => `jsonb_typeof("${c}") AS "${c}"`).join(', ')} FROM prot WHERE id = $1`,
        [id],
      )
    )[0];
  const stringRows = async () =>
    (await dataSource.query<{ n: number }[]>(STRING_VALUES_SQL))[0].n;
  const runMigration = async () => {
    const qr = dataSource.createQueryRunner();
    try {
      await new Migration().up(qr);
    } finally {
      await qr.release();
    }
  };

  beforeAll(async () => {
    moduleRef = await Test.createTestingModule({
      imports: [
        TypeOrmModule.forRoot(
          buildDataSourceOptions((key) => process.env[key]),
        ),
      ],
    }).compile();
    dataSource = moduleRef.get(DataSource);
    repo = dataSource.getRepository(PROT);
    fixtures = new Fixtures(dataSource);
    const owner = await fixtures.user();
    for (const name of [
      'stringShaped',
      'arrayShaped',
      'stringNull',
      'malformed',
      'stringOfString',
      'fotoAlatString',
      'sqlNull',
    ]) {
      ids[name] = (await fixtures.prot(owner, PROTStatus.DRAFT)).id;
    }
    const set = (id: string, sql: string) =>
      dataSource.query(`UPDATE prot SET ${sql} WHERE id = $1`, [id]);
    // What the pre-Phase-33 transformer wrote: a JSON string inside jsonb.
    await set(
      ids.stringShaped,
      `"fotoKegiatan" = to_jsonb('["https://a.example/prot/foto-kegiatan/1.jpg","pending/prot/x/2.jpg"]'::text),
       "videoKegiatan" = to_jsonb('[]'::text),
       dokumen_kurikulum = to_jsonb('["https://a.example/prot/dokumen-kurikulum/d.pdf"]'::text),
       peralatan = to_jsonb('[{"nama":"Gasing","fotoAlat":["https://a.example/prot/peralatan/p.png"],"urlPembelian":["https://shop.example/x"]},{"nama":"Tali"}]'::text)`,
    );
    // Already correct (the seeded DEMO rows look like this): must stay byte-identical.
    await set(
      ids.arrayShaped,
      `"fotoKegiatan" = '["https://a.example/prot/foto-kegiatan/3.jpg"]'::jsonb,
       "videoKegiatan" = '[]'::jsonb,
       dokumen_kurikulum = '[]'::jsonb,
       peralatan = '[{"nama":"Bola","fotoAlat":[]}]'::jsonb`,
    );
    // Old to(null): the string "null".
    await set(ids.stringNull, `"videoKegiatan" = to_jsonb('null'::text)`);
    // Not JSON / a string holding a string: left alone, the migration must not fail.
    await set(ids.malformed, `"fotoKegiatan" = to_jsonb('not json ['::text)`);
    await set(ids.stringOfString, `"fotoKegiatan" = to_jsonb('"x"'::text)`);
    // A real peralatan array whose fotoAlat is a string holding an array.
    await set(
      ids.fotoAlatString,
      `peralatan = jsonb_build_array(jsonb_build_object('nama','Egrang','fotoAlat','["https://a.example/prot/peralatan/e.png"]'),
                                     jsonb_build_object('nama','Bambu','fotoAlat', jsonb_build_array('https://a.example/prot/peralatan/b.png')))`,
    );
    await set(ids.sqlNull, `"fotoKegiatan" = NULL, peralatan = NULL`);
  });

  afterAll(async () => {
    await fixtures.cleanup();
    await moduleRef.close();
  });

  it('converts string-encoded values to the same decoded data, row by row, and leaves correct rows untouched', async () => {
    const before: Record<string, Record<string, unknown>> = {};
    const beforeEntities: Record<string, PROT> = {};
    for (const [name, id] of Object.entries(ids)) {
      before[name] = await raw(id);
      beforeEntities[name] = (await repo.findOneByOrFail({ id }))!;
    }
    expect(await stringRows()).toBeGreaterThanOrEqual(5);
    expect((await types(ids.stringShaped)).fotoKegiatan).toBe('string');

    await runMigration();

    // Every value the app reads is unchanged, except fotoAlat strings, which become the array they held.
    for (const [name, id] of Object.entries(ids)) {
      const after = await raw(id);
      for (const c of COLS) {
        if (name === 'fotoAlatString' && c === 'peralatan') continue;
        expect({ name, c, v: decode(after[c]) }).toEqual({
          name,
          c,
          v: decode(before[name][c]),
        });
      }
      const entity = await repo.findOneByOrFail({ id });
      if (name !== 'fotoAlatString') {
        expect(entity.fotoKegiatan).toEqual(beforeEntities[name].fotoKegiatan);
        expect(entity.peralatan).toEqual(beforeEntities[name].peralatan);
        expect(entity.dokumenKurikulum).toEqual(
          beforeEntities[name].dokumenKurikulum,
        );
        expect(entity.videoKegiatan).toEqual(
          beforeEntities[name].videoKegiatan,
        );
      }
    }

    expect(await types(ids.stringShaped)).toEqual({
      fotoKegiatan: 'array',
      videoKegiatan: 'array',
      dokumen_kurikulum: 'array',
      peralatan: 'array',
    });
    expect(await raw(ids.arrayShaped)).toEqual(before.arrayShaped);
    expect((await types(ids.stringNull)).videoKegiatan).toBe('null');
    expect(await raw(ids.malformed)).toEqual(before.malformed);
    expect(await raw(ids.stringOfString)).toEqual(before.stringOfString);
    expect(await raw(ids.sqlNull)).toEqual(before.sqlNull);
    expect((await raw(ids.fotoAlatString)).peralatan).toEqual([
      { nama: 'Egrang', fotoAlat: ['https://a.example/prot/peralatan/e.png'] },
      { nama: 'Bambu', fotoAlat: ['https://a.example/prot/peralatan/b.png'] },
    ]);

    // Only the two deliberately unparseable rows still hold a string.
    expect(await stringRows()).toBe(2);
  });

  it('is idempotent: a second run changes nothing', async () => {
    const snapshot = await dataSource.query<unknown[]>(
      `SELECT id, ${COLS.map((c) => `"${c}"`).join(', ')} FROM prot ORDER BY id`,
    );
    await runMigration();
    expect(
      await dataSource.query<unknown[]>(
        `SELECT id, ${COLS.map((c) => `"${c}"`).join(', ')} FROM prot ORDER BY id`,
      ),
    ).toEqual(snapshot);
  });

  it('down() is a no-op', async () => {
    const before = await raw(ids.stringShaped);
    const qr = dataSource.createQueryRunner();
    await new Migration().down();
    await qr.release();
    expect(await raw(ids.stringShaped)).toEqual(before);
  });

  it('new writes through the entity are real jsonb arrays (null becomes [])', async () => {
    const prot = await repo.findOneByOrFail({ id: ids.arrayShaped });
    prot.fotoKegiatan = ['https://a.example/prot/foto-kegiatan/new.jpg'];
    prot.peralatan = [
      {
        nama: 'Baru',
        fotoAlat: ['pending/prot/x/y.jpg'],
      } as PROT['peralatan'][number],
    ];
    prot.videoKegiatan = null as unknown as string[];
    await repo.save(prot);
    expect(await types(prot.id)).toEqual({
      fotoKegiatan: 'array',
      videoKegiatan: 'array',
      dokumen_kurikulum: 'array',
      peralatan: 'array',
    });
    const reread = await repo.findOneByOrFail({ id: prot.id });
    expect(reread.fotoKegiatan).toEqual([
      'https://a.example/prot/foto-kegiatan/new.jpg',
    ]);
    expect(reread.videoKegiatan).toEqual([]);
    expect(reread.peralatan[0].fotoAlat).toEqual(['pending/prot/x/y.jpg']);
  });
});
