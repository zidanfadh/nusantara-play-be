import { IsIn, IsInt, Max, Min } from 'class-validator';
import {
  CHARACTER_GENDERS,
  type CharacterGender,
} from '../entities/user-character-preference.entity';

/** `PUT /api/users/me/character` (Phase 37). */
export class UpdateCharacterDto {
  @IsIn(CHARACTER_GENDERS)
  gender: CharacterGender;

  /** 1 = the lightest of the design team's five skin tones, 5 = the darkest. */
  @IsInt()
  @Min(1)
  @Max(5)
  skinTone: number;
}
