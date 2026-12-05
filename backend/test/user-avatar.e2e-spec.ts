import { Test, TestingModule } from '@nestjs/testing';
import { INestApplication, ValidationPipe } from '@nestjs/common';
import request from 'supertest';
import { DataSource } from 'typeorm';
import { v4 as uuidv4 } from 'uuid';
import * as bcrypt from 'bcrypt';
import { AppModule } from '../src/app.module';
import { listenOnEphemeralPort } from './helpers/listen';

/**
 * Profile photo E2E — /api/me/avatar. Runs on the fake storage driver (the
 * default), so nothing leaves the process. What only a real app and database show:
 * the column is written, the profile reads it back, and one user cannot point
 * their avatar at a key issued to another.
 */
describe('User avatar (e2e)', () => {
  let app: INestApplication;
  let dataSource: DataSource;

  const userAId = uuidv4();
  const userBId = uuidv4();
  const emailA = `avatar-a-${uuidv4()}@test.local`;
  const emailB = `avatar-b-${uuidv4()}@test.local`;
  const password = 'avatar-password-1';
  let tokenA: string;
  let tokenB: string;

  const login = async (email: string): Promise<string> =>
    (
      await request(app.getHttpServer())
        .post('/api/auth/login')
        .send({ email, password })
        .expect(200)
    ).body.accessToken as string;

  const keyOf = async (userId: string): Promise<string | null> => {
    const rows: { avatarKey: string | null }[] = await dataSource.query(
      `SELECT "avatarKey" FROM users WHERE id = $1`,
      [userId],
    );
    return rows[0].avatarKey;
  };

  const uploadUrl = (token: string, body: object) =>
    request(app.getHttpServer())
      .post('/api/me/avatar/upload-url')
      .set('Authorization', `Bearer ${token}`)
      .send(body);

  beforeAll(async () => {
    const moduleFixture: TestingModule = await Test.createTestingModule({
      imports: [AppModule],
    }).compile();
    app = moduleFixture.createNestApplication();
    app.useGlobalPipes(new ValidationPipe({ whitelist: true }));
    await listenOnEphemeralPort(app);
    dataSource = moduleFixture.get(DataSource);

    const hash = await bcrypt.hash(password, 10);
    await dataSource.query(
      `INSERT INTO users (id, email, name, "passwordHash", status, "createdAt", "emailVerifiedAt")
       VALUES ($1, $2, 'Avatar A', $5, 'active', NOW(), NOW()),
              ($3, $4, 'Avatar B', $5, 'active', NOW(), NOW())`,
      [userAId, emailA, userBId, emailB, hash],
    );
    tokenA = await login(emailA);
    tokenB = await login(emailB);
  }, 30000);

  afterAll(async () => {
    if (dataSource?.isInitialized) {
      await dataSource.query(`DELETE FROM users WHERE id = ANY($1)`, [
        [userAId, userBId],
      ]);
    }
    if (app) await app.close();
  }, 30000);

  it('401s without a token', async () => {
    await request(app.getHttpServer())
      .post('/api/me/avatar/upload-url')
      .send({})
      .expect(401);
  });

  it.each([
    [{ contentType: 'image/png', sizeBytes: 1000 }],
    [{ contentType: 'image/jpeg', sizeBytes: 3 * 1024 * 1024 }],
    [{ contentType: 'image/jpeg', sizeBytes: 0 }],
  ])('400s on a bad upload request %j', async (body) => {
    await uploadUrl(tokenA, body).expect(400);
  });

  it('rejects a key issued to someone else and writes nothing', async () => {
    const issuedToB = (
      await uploadUrl(tokenB, {
        contentType: 'image/jpeg',
        sizeBytes: 1000,
      }).expect(201)
    ).body.key as string;

    await request(app.getHttpServer())
      .put('/api/me/avatar')
      .set('Authorization', `Bearer ${tokenA}`)
      .send({ key: issuedToB })
      .expect(400);

    expect(await keyOf(userAId)).toBeNull();
  });

  it('sets, reads back and removes the photo', async () => {
    const { key } = (
      await uploadUrl(tokenA, {
        contentType: 'image/webp',
        sizeBytes: 5000,
      }).expect(201)
    ).body;

    const set = await request(app.getHttpServer())
      .put('/api/me/avatar')
      .set('Authorization', `Bearer ${tokenA}`)
      .send({ key })
      .expect(200);
    expect(set.body.avatarUrl).toMatch(new RegExp(`${key}$`));
    expect(await keyOf(userAId)).toBe(key);

    const me = await request(app.getHttpServer())
      .get('/api/me')
      .set('Authorization', `Bearer ${tokenA}`)
      .expect(200);
    expect(me.body.avatarUrl).toBe(set.body.avatarUrl);

    const removed = await request(app.getHttpServer())
      .delete('/api/me/avatar')
      .set('Authorization', `Bearer ${tokenA}`)
      .expect(200);
    expect(removed.body.avatarUrl).toBeNull();
    expect(await keyOf(userAId)).toBeNull();
  });
});
