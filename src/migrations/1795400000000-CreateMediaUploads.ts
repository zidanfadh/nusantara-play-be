import { MigrationInterface, QueryRunner } from 'typeorm';

/**
 * Phase 32: direct-to-storage uploads (`media_uploads`, one row per presigned upload; see
 * `src/modules/storage/entities/media-upload.entity.ts`).
 *
 * Hand-written (CLAUDE.md "Migration rules"): additive only, IF NOT EXISTS, text + CHECK instead of new enum types,
 * explicit constraint and index names identical to the entity. Depends only on users.id. The old code never reads
 * this table, so running the migration before the new code is safe.
 */
export class CreateMediaUploads1795400000000 implements MigrationInterface {
  public async up(queryRunner: QueryRunner): Promise<void> {
    await queryRunner.query(`
      CREATE TABLE IF NOT EXISTS media_uploads (
        id uuid NOT NULL DEFAULT uuid_generate_v4(),
        user_id uuid NOT NULL,
        record_type text NOT NULL,
        record_id uuid NULL,
        field text NOT NULL,
        peralatan_index integer NULL,
        object_key text NOT NULL,
        content_type text NOT NULL,
        max_bytes integer NOT NULL,
        size_bytes bigint NULL,
        status text NOT NULL DEFAULT 'issued',
        is_public boolean NOT NULL DEFAULT false,
        created_at timestamptz NOT NULL DEFAULT now(),
        expires_at timestamptz NOT NULL,
        confirmed_at timestamptz NULL,
        CONSTRAINT "PK_media_uploads" PRIMARY KEY (id),
        CONSTRAINT "CHK_media_uploads_status"
          CHECK ("status" IN ('issued', 'confirmed', 'rejected')),
        CONSTRAINT "CHK_media_uploads_record_type"
          CHECK ("record_type" IN ('prot', 'nft')),
        CONSTRAINT "FK_media_uploads_user_id" FOREIGN KEY (user_id)
          REFERENCES users (id) ON DELETE CASCADE
      )
    `);
    await queryRunner.query(
      `CREATE UNIQUE INDEX IF NOT EXISTS "UQ_media_uploads_object_key" ON media_uploads (object_key)`,
    );
    await queryRunner.query(
      `CREATE INDEX IF NOT EXISTS "IDX_media_uploads_user_id_status" ON media_uploads (user_id, status)`,
    );
    await queryRunner.query(
      `CREATE INDEX IF NOT EXISTS "IDX_media_uploads_status_created_at" ON media_uploads (status, created_at)`,
    );
    await queryRunner.query(
      `CREATE INDEX IF NOT EXISTS "IDX_media_uploads_record" ON media_uploads (record_type, record_id)`,
    );
  }

  public async down(queryRunner: QueryRunner): Promise<void> {
    // Dropping the table also drops its indexes and constraints.
    await queryRunner.query(`DROP TABLE IF EXISTS media_uploads`);
  }
}
