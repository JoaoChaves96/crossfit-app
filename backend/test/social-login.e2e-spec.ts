import { Test, TestingModule } from '@nestjs/testing';
import {
  INestApplication,
  UnauthorizedException,
  ValidationPipe,
} from '@nestjs/common';
import request from 'supertest';
import { DataSource } from 'typeorm';
import { v4 as uuidv4 } from 'uuid';
import * as bcrypt from 'bcrypt';
import { AppModule } from '../src/app.module';
import { GoogleTokenVerifier } from '../src/domain/auth/google-token-verifier';
import { listenOnEphemeralPort } from './helpers/listen';

/**
 * Social login E2E. Google is never called: the verifier is replaced by a stub
 * that reads the "token" as JSON describing the identity (and throws the real
 * 401 for anything else). What this suite proves is what only a real database
 * can: the merge rules, the password clearing, the unique constraints and the
 * first-sign-in race.
 */
describe('Social login (e2e)', () => {
  let app: INestApplication;
  let dataSource: DataSource;

  const verifierStub = {
    verify: jest.fn((idToken: string) => {
      try {
        return Promise.resolve(JSON.parse(idToken));
      } catch {
        return Promise.reject(new UnauthorizedException('Sign-in failed.'));
      }
    }),
  };

  const emails: string[] = [];
  const newEmail = () => {
    const e = `social-${uuidv4()}@test.local`;
    emails.push(e);
    return e;
  };
  const token = (id: object) => JSON.stringify(id);
  const identity = (email: string, sub = `g-${uuidv4()}`, extra = {}) => ({
    sub,
    email,
    emailVerified: true,
    name: 'Gia Google',
    ...extra,
  });

  const http = () => request(app.getHttpServer());
  const social = (idToken: string, extra: object = {}) =>
    http()
      .post('/api/auth/social')
      .send({ provider: 'google', idToken, ...extra });
  const login = (email: string, password: string) =>
    http().post('/api/auth/login').send({ email, password });
  const userRows = (email: string) =>
    dataSource.query(`SELECT * FROM users WHERE lower(email) = lower($1)`, [
      email,
    ]);

  beforeAll(async () => {
    const moduleFixture: TestingModule = await Test.createTestingModule({
      imports: [AppModule],
    })
      .overrideProvider(GoogleTokenVerifier)
      .useValue(verifierStub)
      .compile();
    app = moduleFixture.createNestApplication();
    app.useGlobalPipes(new ValidationPipe({ whitelist: true }));
    await listenOnEphemeralPort(app);
    dataSource = moduleFixture.get(DataSource);
  }, 30000);

  afterAll(async () => {
    if (dataSource?.isInitialized) {
      await dataSource.query(
        `DELETE FROM email_verification_tokens WHERE "userId" IN
           (SELECT id FROM users WHERE lower(email) = ANY($1))`,
        [emails.map((e) => e.toLowerCase())],
      );
      await dataSource.query(`DELETE FROM users WHERE lower(email) = ANY($1)`, [
        emails.map((e) => e.toLowerCase()),
      ]);
    }
    if (app) await app.close();
  }, 30000);

  it('a new Google user gets a working JWT, no password, and a verified address', async () => {
    const email = newEmail();
    const res = await social(token(identity(email)), { locale: 'pt-PT' });
    expect(res.status).toBe(200);

    const me = await http()
      .get('/api/me/gyms')
      .set('Authorization', `Bearer ${res.body.accessToken}`);
    expect(me.status).toBe(200);

    const [row] = await userRows(email);
    expect(row.passwordHash).toBeNull();
    expect(row.emailVerifiedAt).not.toBeNull();
    expect(row.locale).toBe('pt-PT');
    expect(row.socialLoginId).toMatch(/^google:/);
    expect((await login(email, 'anything')).status).toBe(401);
  });

  it('an existing verified password user merges and can still log in with the password', async () => {
    const email = newEmail();
    await dataSource.query(
      `INSERT INTO users (id, email, name, "passwordHash", status, "createdAt", "emailVerifiedAt")
       VALUES ($1, $2, 'Vera', $3, 'active', NOW(), NOW())`,
      [uuidv4(), email, await bcrypt.hash('password123', 10)],
    );

    // Google reports the same address in a different case.
    const res = await social(token(identity(email.toUpperCase())));
    expect(res.status).toBe(200);

    expect(await userRows(email)).toHaveLength(1);
    expect((await login(email, 'password123')).status).toBe(200);
  });

  it("an unverified squatter's password stops working after the real owner signs in with Google", async () => {
    const email = newEmail();
    await http()
      .post('/api/auth/register')
      .send({ email, password: 'squatter-pw', name: 'Squatter' });
    expect((await login(email, 'squatter-pw')).status).toBe(403);

    const res = await social(token(identity(email)));
    expect(res.status).toBe(200);

    const [row] = await userRows(email);
    expect(row.emailVerifiedAt).not.toBeNull();
    expect(row.passwordHash).toBeNull();
    expect((await login(email, 'squatter-pw')).status).toBe(401);
  });

  it('the same Google account finds the same user even after its email changed', async () => {
    const email = newEmail();
    const sub = `g-${uuidv4()}`;
    const first = await social(token(identity(email, sub)));
    const second = await social(token(identity(newEmail(), sub)));
    expect(second.status).toBe(200);

    const idOf = (jwt: string) =>
      JSON.parse(Buffer.from(jwt.split('.')[1], 'base64url').toString()).sub;
    expect(idOf(second.body.accessToken)).toBe(idOf(first.body.accessToken));
  });

  it('another Google account on a linked email is refused with 409', async () => {
    const email = newEmail();
    await social(token(identity(email, 'g-owner')));
    const res = await social(token(identity(email, 'g-impostor')));
    expect(res.status).toBe(409);
    const [row] = await userRows(email);
    expect(row.socialLoginId).toBe('google:g-owner');
  });

  it('an unverified Google email and a bad token are the same 401', async () => {
    const email = newEmail();
    const unverified = await social(
      token(identity(email, 'g-x', { emailVerified: false })),
    );
    const bad = await social('not-json');
    expect(unverified.status).toBe(401);
    expect(bad.status).toBe(401);
    expect(unverified.body.message).toBe(bad.body.message);
    expect(await userRows(email)).toHaveLength(0);
  });

  it('rejects an unknown provider with 400', async () => {
    const res = await http()
      .post('/api/auth/social')
      .send({ provider: 'facebook', idToken: 'x' });
    expect(res.status).toBe(400);
  });

  it('simultaneous first sign-ins create one user and all succeed (smoke: the unique-violation retry itself is unit-tested)', async () => {
    const email = newEmail();
    const t = token(identity(email, `g-${uuidv4()}`));
    const results = await Promise.all(
      Array.from({ length: 4 }, () => social(t)),
    );
    expect(results.map((r) => r.status)).toEqual(Array(4).fill(200));
    expect(await userRows(email)).toHaveLength(1);
  });
});
