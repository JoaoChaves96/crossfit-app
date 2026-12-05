import { Test, TestingModule } from '@nestjs/testing';
import { INestApplication, ValidationPipe } from '@nestjs/common';
import request from 'supertest';
import { DataSource } from 'typeorm';
import { v4 as uuidv4 } from 'uuid';
import * as bcrypt from 'bcrypt';
import { AppModule } from '../src/app.module';
import { listenOnEphemeralPort } from './helpers/listen';

describe('User locale (e2e)', () => {
  let app: INestApplication;
  let dataSource: DataSource;

  const userAId = uuidv4();
  const userBId = uuidv4();
  const emailA = `locale-a-${uuidv4()}@test.local`;
  const emailB = `locale-b-${uuidv4()}@test.local`;
  const regEmails = [1, 2, 3].map(
    (i) => `locale-reg${i}-${uuidv4()}@test.local`,
  );
  const password = 'locale-password-1';
  let tokenA: string;

  const login = async (email: string): Promise<string> =>
    (
      await request(app.getHttpServer())
        .post('/api/auth/login')
        .send({ email, password })
        .expect(200)
    ).body.accessToken as string;

  const localeOf = async (where: string, val: string) => {
    const rows: { locale: string | null }[] = await dataSource.query(
      `SELECT locale FROM users WHERE ${where} = $1`,
      [val],
    );
    return rows[0].locale;
  };

  const register = (body: object) =>
    request(app.getHttpServer()).post('/api/auth/register').send(body);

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
       VALUES ($1, $2, 'Locale A', $5, 'active', NOW(), NOW()),
              ($3, $4, 'Locale B', $5, 'active', NOW(), NOW())`,
      [userAId, emailA, userBId, emailB, hash],
    );
    tokenA = await login(emailA);
  }, 30000);

  afterAll(async () => {
    if (dataSource?.isInitialized) {
      await dataSource.query(`DELETE FROM users WHERE id = ANY($1)`, [
        [userAId, userBId],
      ]);
      await dataSource.query(`DELETE FROM users WHERE email = ANY($1)`, [
        regEmails,
      ]);
    }
    if (app) await app.close();
  }, 30000);

  const patch = (body: object) =>
    request(app.getHttpServer())
      .patch('/api/me')
      .set('Authorization', `Bearer ${tokenA}`)
      .send(body);

  const getMe = async () =>
    (
      await request(app.getHttpServer())
        .get('/api/me')
        .set('Authorization', `Bearer ${tokenA}`)
        .expect(200)
    ).body as { locale: string | null };

  it('GET /api/me returns null by default', async () => {
    expect((await getMe()).locale).toBeNull();
  });

  it('reads a bad stored value back as en', async () => {
    await dataSource.query(`UPDATE users SET locale = 'ja' WHERE id = $1`, [
      userAId,
    ]);
    expect((await getMe()).locale).toBe('en');
    await dataSource.query(`UPDATE users SET locale = NULL WHERE id = $1`, [
      userAId,
    ]);
  });

  it('400s on null and leaves the stored value unchanged', async () => {
    await patch({ locale: 'pt-PT' }).expect(200);
    await patch({ locale: null }).expect(400);
    expect(await localeOf('id', userAId)).toBe('pt-PT');
    await dataSource.query(`UPDATE users SET locale = NULL WHERE id = $1`, [
      userAId,
    ]);
  });

  it('register 400s on null and empty locale', async () => {
    await register({
      email: regEmails[2],
      password,
      name: 'R',
      locale: null,
    }).expect(400);
    await register({
      email: regEmails[2],
      password,
      name: 'R',
      locale: '',
    }).expect(400);
  });

  it('stores a valid locale, GET /api/me returns it, and B is untouched', async () => {
    await patch({ locale: 'pt-PT' }).expect(200);
    const res = await request(app.getHttpServer())
      .get('/api/me')
      .set('Authorization', `Bearer ${tokenA}`)
      .expect(200);
    expect(res.body.locale).toBe('pt-PT');
    expect(await localeOf('id', userBId)).toBeNull();
  });

  it.each([['ja'], ['']])('400s on locale %j', async (locale) => {
    await patch({ locale }).expect(400);
  });

  it('register stores locale, or null when omitted, and 400s on a bad one', async () => {
    await register({
      email: regEmails[0],
      password,
      name: 'R1',
      locale: 'pt-PT',
    }).expect(200);
    await register({ email: regEmails[1], password, name: 'R2' }).expect(200);
    await register({
      email: regEmails[2],
      password,
      name: 'R3',
      locale: 'xx',
    }).expect(400);
    expect(await localeOf('email', regEmails[0])).toBe('pt-PT');
    expect(await localeOf('email', regEmails[1])).toBeNull();
  });
});
