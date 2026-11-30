import { MigrationInterface, QueryRunner } from 'typeorm';

/**
 * Phase 33 (Part A.2): PROT media saved through TypeORM before Phase 33 were stored as a JSON STRING inside the jsonb
 * columns (`"[\"https://...\"]"` instead of `["https://..."]`): the entity's transformer stringified the value and the
 * driver encoded it again. This data migration turns those values into the real array / object they hold.
 *
 * - Only rows whose value is a jsonb string are touched; real arrays, objects, SQL NULL and jsonb null stay as they are.
 * - A string is converted only when it parses as JSON and the result is NOT itself a string, so the value the app
 *   reads (`JsonbArrayTransformer.from()`, one JSON.parse) is exactly the same before and after. A string that does not
 *   parse is left alone (and counted), never failing the migration.
 * - Then `peralatan[].fotoAlat` values that are a string holding an array become that array (same rule).
 * - Idempotent: a second run finds nothing to convert. Additive: no column, type or constraint changes.
 * - Column names as created by `1738825200000-CreatePROT` ("fotoKegiatan", "videoKegiatan", "peralatan") and
 *   `1740000000000-AddDokumenKurikulumToPROT` (dokumen_kurikulum); the local schema from the entities uses the same.
 *
 * Verification (must be 0 afterwards): the SQL in `docs/deploy/RUNBOOK.md` B.5 / CLAUDE.md "Pending deployment".
 *
 * down(): a documented no-op. The converted values are the same data in the correct shape, every reader accepts both
 * shapes, and turning correct arrays back into strings would only re-create the bug. A full restore of the pre-deploy
 * backup is the way back if one is ever needed.
 */
export class NormalizeProtMediaJsonb1795500000000 implements MigrationInterface {
  name = 'NormalizeProtMediaJsonb1795500000000';

  static readonly COLUMNS = [
    'fotoKegiatan',
    'videoKegiatan',
    'dokumen_kurikulum',
    'peralatan',
  ];

  /** Verification (RUNBOOK B.4): PROT rows that still hold a string-typed media value. 0 after the migration. */
  static readonly STRING_VALUES_SQL = `
SELECT count(*)::int AS n FROM prot
 WHERE jsonb_typeof("fotoKegiatan") = 'string'
    OR jsonb_typeof("videoKegiatan") = 'string'
    OR jsonb_typeof(dokumen_kurikulum) = 'string'
    OR jsonb_typeof(peralatan) = 'string'
    OR (jsonb_typeof(peralatan) = 'array' AND EXISTS (
         SELECT 1 FROM jsonb_array_elements(peralatan) e
          WHERE jsonb_typeof(e) = 'object' AND jsonb_typeof(e -> 'fotoAlat') = 'string'))`;

  /** The conversion as one PL/pgSQL block (no helper objects). Logs counts through RAISE NOTICE only. */
  static sql(): string {
    const columns = NormalizeProtMediaJsonb1795500000000.COLUMNS.map(
      (c) => `'${c}'`,
    ).join(', ');
    return `
DO $np33$
DECLARE
  col text;
  r record;
  v jsonb;
  item jsonb;
  out jsonb;
  converted integer;
  skipped integer;
BEGIN
  FOREACH col IN ARRAY ARRAY[${columns}] LOOP
    converted := 0;
    skipped := 0;
    FOR r IN EXECUTE format(
      'SELECT id, %I AS val FROM prot WHERE jsonb_typeof(%I) = ''string'' FOR UPDATE', col, col)
    LOOP
      BEGIN
        v := (r.val #>> '{}')::jsonb;
      EXCEPTION WHEN others THEN
        skipped := skipped + 1;
        CONTINUE;
      END;
      IF jsonb_typeof(v) = 'string' THEN
        skipped := skipped + 1;
        CONTINUE;
      END IF;
      EXECUTE format('UPDATE prot SET %I = $1 WHERE id = $2', col) USING v, r.id;
      converted := converted + 1;
    END LOOP;
    RAISE NOTICE 'NormalizeProtMediaJsonb: % converted %, skipped %', col, converted, skipped;
  END LOOP;

  -- peralatan[].fotoAlat: a string that holds an array becomes that array (other elements unchanged, same order).
  converted := 0;
  FOR r IN
    SELECT id, peralatan AS val FROM prot
     WHERE jsonb_typeof(peralatan) = 'array'
       AND EXISTS (SELECT 1 FROM jsonb_array_elements(peralatan) x
                    WHERE jsonb_typeof(x) = 'object' AND jsonb_typeof(x -> 'fotoAlat') = 'string')
       FOR UPDATE
  LOOP
    out := '[]'::jsonb;
    FOR item IN SELECT x FROM jsonb_array_elements(r.val) WITH ORDINALITY AS t(x, ord) ORDER BY ord LOOP
      IF jsonb_typeof(item) = 'object' AND jsonb_typeof(item -> 'fotoAlat') = 'string' THEN
        BEGIN
          v := (item ->> 'fotoAlat')::jsonb;
        EXCEPTION WHEN others THEN
          v := NULL;
        END;
        IF jsonb_typeof(v) = 'array' THEN
          item := jsonb_set(item, '{fotoAlat}', v);
        END IF;
      END IF;
      out := out || jsonb_build_array(item);
    END LOOP;
    IF out IS DISTINCT FROM r.val THEN
      UPDATE prot SET peralatan = out WHERE id = r.id;
      converted := converted + 1;
    END IF;
  END LOOP;
  RAISE NOTICE 'NormalizeProtMediaJsonb: peralatan.fotoAlat converted %', converted;
END
$np33$;`;
  }

  public async up(queryRunner: QueryRunner): Promise<void> {
    await queryRunner.query(NormalizeProtMediaJsonb1795500000000.sql());
  }

  public async down(): Promise<void> {
    // Intentionally empty (see the class comment): the data stays in the correct shape; readers accept both shapes.
  }
}
