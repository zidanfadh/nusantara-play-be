import { Injectable } from '@nestjs/common';
import { InjectRepository } from '@nestjs/typeorm';
import { Repository } from 'typeorm';
import {
  UserCharacterPreference,
  type CharacterGender,
} from './entities/user-character-preference.entity';
import type { UpdateCharacterDto } from './dto/update-character.dto';

export interface CharacterView {
  gender: CharacterGender | null;
  skinTone: number | null;
}

/**
 * The user's player character (Phase 37). Only the user reads and writes their own row (the controller passes the
 * caller's id; there is no route for other users). Nothing about it is personal data beyond the choice itself.
 */
@Injectable()
export class UserCharacterService {
  constructor(
    @InjectRepository(UserCharacterPreference)
    private readonly repo: Repository<UserCharacterPreference>,
  ) {}

  /** The stored choice, or nulls when the user has not chosen yet. */
  async get(userId: string): Promise<CharacterView> {
    const row = await this.repo.findOne({ where: { user_id: userId } });
    return row
      ? { gender: row.gender, skinTone: row.skin_tone }
      : { gender: null, skinTone: null };
  }

  /** Creates or replaces the choice in one statement (race-safe: INSERT … ON CONFLICT). */
  async set(userId: string, dto: UpdateCharacterDto): Promise<CharacterView> {
    await this.repo
      .createQueryBuilder()
      .insert()
      .into(UserCharacterPreference)
      .values({ user_id: userId, gender: dto.gender, skin_tone: dto.skinTone })
      .orUpdate(['gender', 'skin_tone', 'updated_at'], ['user_id'])
      .execute();
    return { gender: dto.gender, skinTone: dto.skinTone };
  }
}
