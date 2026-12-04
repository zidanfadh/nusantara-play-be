/**
 * Phase 37: GET / PUT /api/users/me/character, full AppModule against the local test database (createE2eApp).
 * Users register and log in through the real self-hosted endpoints.
 */
import { NestExpressApplication } from '@nestjs/platform-express';
import { randomUUID } from 'node:crypto';
import request from 'supertest';
import { DataSource } from 'typeorm';
import { createE2eApp } from './e2e-app';

const PASSWORD = 'correct horse battery';

describe('User character endpoints (e2e, Phase 37)', () => {
  let app: NestExpressApplication;
  let dataSource: DataSource;
  const emails: string[] = [];
  let ipCounter = 0;
  const server = () => app.getHttpServer();
  const freshIp = () => `10.37.0.${(ipCounter++ % 250) + 1}`;

  async function login(
    label: string,
  ): Promise<{ token: string; userId: string }> {
    const email = `e2e-character-${label}-${randomUUID().slice(0, 8)}@example.test`;
    emails.push(email);
    const ip = freshIp();
    await request(server())
      .post('/api/auth/register')
      .set('X-Forwarded-For', ip)
      .send({ email, password: PASSWORD, full_name: `E2E Character ${label}` })
      .expect(201);
    const res = await request(server())
      .post('/api/auth/login')
      .set('X-Forwarded-For', ip)
      .send({ email, password: PASSWORD })
      .expect(200);
    const body = res.body as { accessToken: string; user: { id: string } };
    return { token: body.accessToken, userId: body.user.id };
  }

  beforeAll(async () => {
    ({ app } = await createE2eApp());
    dataSource = app.get(DataSource);
  });

  afterAll(async () => {
    // Cascades into user_character_preferences.
    await dataSource.query('DELETE FROM users WHERE email = ANY($1)', [emails]);
    await app.close();
  });

  it('401 without a token', async () => {
    await request(server()).get('/api/users/me/character').expect(401);
    await request(server())
      .put('/api/users/me/character')
      .send({ gender: 'perempuan', skinTone: 2 })
      .expect(401);
  });

  it('nulls before the first choice, then the stored choice; a second PUT replaces it', async () => {
    const { token, userId } = await login('a');
    const auth = { Authorization: `Bearer ${token}` };
    const first = await request(server())
      .get('/api/users/me/character')
      .set(auth)
      .expect(200);
    expect(first.body).toEqual({ gender: null, skinTone: null });
    const put = await request(server())
      .put('/api/users/me/character')
      .set(auth)
      .send({ gender: 'perempuan', skinTone: 4 })
      .expect(200);
    expect(put.body).toEqual({ gender: 'perempuan', skinTone: 4 });
    await request(server())
      .put('/api/users/me/character')
      .set(auth)
      .send({ gender: 'laki-laki', skinTone: 1 })
      .expect(200);
    const again = await request(server())
      .get('/api/users/me/character')
      .set(auth)
      .expect(200);
    expect(again.body).toEqual({ gender: 'laki-laki', skinTone: 1 });
    const rows: { n: string }[] = await dataSource.query(
      'SELECT count(*) AS n FROM user_character_preferences WHERE user_id = $1',
      [userId],
    );
    expect(Number(rows[0].n)).toBe(1);
  });

  it('400 for invalid bodies (unknown keys too) and nothing is stored', async () => {
    const { token, userId } = await login('b');
    const auth = { Authorization: `Bearer ${token}` };
    for (const body of [
      { gender: 'x', skinTone: 3 },
      { gender: 'perempuan', skinTone: 6 },
      { gender: 'perempuan', skinTone: 3, userId: randomUUID() },
      {},
    ]) {
      await request(server())
        .put('/api/users/me/character')
        .set(auth)
        .send(body)
        .expect(400);
    }
    const rows: { n: string }[] = await dataSource.query(
      'SELECT count(*) AS n FROM user_character_preferences WHERE user_id = $1',
      [userId],
    );
    expect(Number(rows[0].n)).toBe(0);
  });

  it('each user sees only their own choice', async () => {
    const a = await login('c');
    const b = await login('d');
    await request(server())
      .put('/api/users/me/character')
      .set({ Authorization: `Bearer ${a.token}` })
      .send({ gender: 'perempuan', skinTone: 5 })
      .expect(200);
    const other = await request(server())
      .get('/api/users/me/character')
      .set({ Authorization: `Bearer ${b.token}` })
      .expect(200);
    expect(other.body).toEqual({ gender: null, skinTone: null });
  });
});
