/**
 * Phase 37: the user's player character (gender, skin tone 1..5). Unit tests with a mocked repository; the real
 * upsert runs in test/user-character.e2e-spec.ts against the local test database.
 */
import { plainToInstance } from 'class-transformer';
import { validate } from 'class-validator';
import { UpdateCharacterDto } from './dto/update-character.dto';
import { UserCharacterService } from './user-character.service';

function makeRepo(row: unknown) {
  const qb = {
    insert: jest.fn().mockReturnThis(),
    into: jest.fn().mockReturnThis(),
    values: jest.fn().mockReturnThis(),
    orUpdate: jest.fn().mockReturnThis(),
    execute: jest.fn().mockResolvedValue({}),
  };
  return {
    qb,
    repo: {
      findOne: jest.fn().mockResolvedValue(row),
      createQueryBuilder: jest.fn(() => qb),
    },
  };
}

describe('UserCharacterService (Phase 37)', () => {
  it('returns nulls before the first choice', async () => {
    const { repo } = makeRepo(null);
    const service = new UserCharacterService(repo as never);
    await expect(service.get('u1')).resolves.toEqual({
      gender: null,
      skinTone: null,
    });
    expect(repo.findOne).toHaveBeenCalledWith({ where: { user_id: 'u1' } });
  });

  it('returns the stored choice in the API shape', async () => {
    const { repo } = makeRepo({
      user_id: 'u1',
      gender: 'perempuan',
      skin_tone: 4,
    });
    const service = new UserCharacterService(repo as never);
    await expect(service.get('u1')).resolves.toEqual({
      gender: 'perempuan',
      skinTone: 4,
    });
  });

  it('writes with one upsert for the caller only', async () => {
    const { repo, qb } = makeRepo(null);
    const service = new UserCharacterService(repo as never);
    await expect(
      service.set('u1', { gender: 'laki-laki', skinTone: 2 }),
    ).resolves.toEqual({ gender: 'laki-laki', skinTone: 2 });
    expect(qb.values).toHaveBeenCalledWith({
      user_id: 'u1',
      gender: 'laki-laki',
      skin_tone: 2,
    });
    expect(qb.orUpdate).toHaveBeenCalledWith(
      ['gender', 'skin_tone', 'updated_at'],
      ['user_id'],
    );
  });
});

describe('UpdateCharacterDto (Phase 37)', () => {
  const errors = async (body: object) =>
    (await validate(plainToInstance(UpdateCharacterDto, body))).map(
      (e) => e.property,
    );

  it('accepts the two genders and the tones 1..5', async () => {
    await expect(errors({ gender: 'laki-laki', skinTone: 1 })).resolves.toEqual(
      [],
    );
    await expect(errors({ gender: 'perempuan', skinTone: 5 })).resolves.toEqual(
      [],
    );
  });

  it('refuses anything else', async () => {
    await expect(errors({ gender: 'x', skinTone: 3 })).resolves.toEqual([
      'gender',
    ]);
    for (const skinTone of [0, 6, 2.5, '3', null]) {
      await expect(errors({ gender: 'perempuan', skinTone })).resolves.toEqual([
        'skinTone',
      ]);
    }
  });
});
