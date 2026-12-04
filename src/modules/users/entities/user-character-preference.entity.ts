import {
  Check,
  Column,
  Entity,
  JoinColumn,
  OneToOne,
  PrimaryColumn,
  UpdateDateColumn,
} from 'typeorm';
import { User } from './user.entity';

export const CHARACTER_GENDERS = ['laki-laki', 'perempuan'] as const;
export type CharacterGender = (typeof CHARACTER_GENDERS)[number];

/**
 * The player character a user chose on the frontend's character page (Phase 37): gender and one of the design team's
 * five skin tones (1 = lightest … 5 = darkest; the colours themselves live in the frontend,
 * `nusantara-play-fe/lib/character/types.ts` SKIN_TONES). One row per user, written only by the user
 * (`PUT /api/users/me/character`). Names match migration 1795600000000.
 */
@Entity('user_character_preferences')
@Check(
  'CHK_user_character_preferences_gender',
  `"gender" IN ('laki-laki', 'perempuan')`,
)
@Check(
  'CHK_user_character_preferences_skin_tone',
  `"skin_tone" BETWEEN 1 AND 5`,
)
export class UserCharacterPreference {
  @PrimaryColumn({
    type: 'uuid',
    primaryKeyConstraintName: 'PK_user_character_preferences',
  })
  user_id: string;

  @OneToOne(() => User, { onDelete: 'CASCADE' })
  @JoinColumn({
    name: 'user_id',
    foreignKeyConstraintName: 'FK_user_character_preferences_user_id',
  })
  user?: User;

  @Column({ type: 'text' })
  gender: CharacterGender;

  @Column({ type: 'smallint' })
  skin_tone: number;

  @UpdateDateColumn({ type: 'timestamptz', default: () => 'now()' })
  updated_at: Date;
}
