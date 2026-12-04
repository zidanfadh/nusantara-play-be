import { MigrationInterface, QueryRunner } from 'typeorm';

/**
 * Phase 37: the user's player character (gender and skin tone 1..5), one row per user
 * (`src/modules/users/entities/user-character-preference.entity.ts`).
 *
 * Hand-written (CLAUDE.md "Migration rules"): additive only, IF NOT EXISTS, text + CHECK instead of a new enum type,
 * explicit constraint names identical to the entity. Depends only on users.id. The old code never reads this table,
 * so running the migration before the new code is safe; the frontend uses it only behind NEXT_PUBLIC_CHARACTER_SYNC.
 */
export class CreateUserCharacterPreferences1795600000000 implements MigrationInterface {
  public async up(queryRunner: QueryRunner): Promise<void> {
    await queryRunner.query(`
      CREATE TABLE IF NOT EXISTS user_character_preferences (
        user_id uuid NOT NULL,
        gender text NOT NULL,
        skin_tone smallint NOT NULL,
        updated_at timestamptz NOT NULL DEFAULT now(),
        CONSTRAINT "PK_user_character_preferences" PRIMARY KEY (user_id),
        CONSTRAINT "CHK_user_character_preferences_gender"
          CHECK ("gender" IN ('laki-laki', 'perempuan')),
        CONSTRAINT "CHK_user_character_preferences_skin_tone"
          CHECK ("skin_tone" BETWEEN 1 AND 5),
        CONSTRAINT "FK_user_character_preferences_user_id" FOREIGN KEY (user_id)
          REFERENCES users (id) ON DELETE CASCADE
      )
    `);
  }

  public async down(queryRunner: QueryRunner): Promise<void> {
    await queryRunner.query(`DROP TABLE IF EXISTS user_character_preferences`);
  }
}
