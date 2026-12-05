import { Test, TestingModule } from '@nestjs/testing';
import { INestApplication, ValidationPipe } from '@nestjs/common';
import request from 'supertest';
import { DataSource } from 'typeorm';
import { v4 as uuidv4 } from 'uuid';
import { AppModule } from '../src/app.module';
import { EmailVerificationMailer } from '../src/infrastructure/mail/email-verification-mailer';
import { listenOnEphemeralPort } from './helpers/listen';

/**
 * Email verification E2E — what only a real database can prove:
 * a registered account cannot get a token by any path until its link is opened,
 * the link is single-use, and the 2-minute resend throttle really throttles
 * (the app zone is pinned to America/New_York, which is what broke the reset
 * throttle once — see password-reset.e2e-spec.ts).
 *
 * The mailer is overridden to capture links: the plaintext token exists nowhere
 * else, the row holds only its sha256.
 */
describe('Email verification (e2e)', () => {
  let app: INestApplication;
  let dataSource: DataSource;

  const sent: { email: string; locale: string; verifyLink: string }[] = [];
  const mailerStub = {
    sendVerificationEmail: jest.fn(
      (m: { email: string; locale: string; verifyLink: string }) => {
        sent.push(m);
        return Promise.resolve();
      },
    ),
  };

  const emails: string[] = [];
  const newEmail = () => {
    const e = `verify-${uuidv4()}@test.local`;
    emails.push(e);
    return e;
  };
  // A JS Date, never SQL NOW(): these are naive `timestamp` columns the app
  // reads in its own zone (pinned to America/New_York), and NOW() writes the
  // database's UTC wall clock — hours off from what the app compares against.
  const ago = (minutes: number) => new Date(Date.now() - minutes * 60_000);
  const tokenOf = (link: string) => link.split('/').pop() as string;
  const sentTo = (email: string) => sent.filter((m) => m.email === email);

  const http = () => request(app.getHttpServer());
  const register = (email: string, extra: object = {}) =>
    http()
      .post('/api/auth/register')
      .send({ email, password: 'password123', name: 'Vera', ...extra });
  const login = (email: string, password = 'password123') =>
    http().post('/api/auth/login').send({ email, password });

  beforeAll(async () => {
    const moduleFixture: TestingModule = await Test.createTestingModule({
      imports: [AppModule],
    })
      .overrideProvider(EmailVerificationMailer)
      .useValue(mailerStub)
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
           (SELECT id FROM users WHERE email = ANY($1))`,
        [emails],
      );
      await dataSource.query(`DELETE FROM users WHERE email = ANY($1)`, [
        emails,
      ]);
    }
    if (app) await app.close();
  }, 30000);

  it('register returns an empty 200 with no token and mails one link', async () => {
    const email = newEmail();
    const res = await register(email);
    expect(res.status).toBe(200);
    expect(res.body).toEqual({});
    expect(sentTo(email)).toHaveLength(1);
  });

  it('login with the right password is refused until verified (403 EMAIL_NOT_VERIFIED)', async () => {
    const email = newEmail();
    await register(email);
    const res = await login(email);
    expect(res.status).toBe(403);
    expect(res.body.code).toBe('EMAIL_NOT_VERIFIED');
    expect(res.body.accessToken).toBeUndefined();
  });

  it('login with a WRONG password on an unverified account is the plain 401', async () => {
    const email = newEmail();
    await register(email);
    const res = await login(email, 'wrong-password');
    expect(res.status).toBe(401);
  });

  it('opening the link verifies, signs the user in, and login then works', async () => {
    const email = newEmail();
    await register(email);
    const token = tokenOf(sentTo(email)[0].verifyLink);

    const res = await http().post('/api/auth/verify-email').send({ token });
    expect(res.status).toBe(200);
    expect(typeof res.body.accessToken).toBe('string');

    const me = await http()
      .get('/api/me/gyms')
      .set('Authorization', `Bearer ${res.body.accessToken}`);
    expect(me.status).toBe(200);
    expect((await login(email)).status).toBe(200);
  });

  it('a used link cannot be replayed (400), and unknown tokens get the same 400', async () => {
    const email = newEmail();
    await register(email);
    const token = tokenOf(sentTo(email)[0].verifyLink);
    await http().post('/api/auth/verify-email').send({ token });

    const replay = await http().post('/api/auth/verify-email').send({ token });
    const unknown = await http()
      .post('/api/auth/verify-email')
      .send({ token: 'nope' });
    expect(replay.status).toBe(400);
    expect(unknown.status).toBe(400);
    expect(replay.body.message).toBe(unknown.body.message);
  });

  it('an expired link is refused', async () => {
    const email = newEmail();
    await register(email);
    const token = tokenOf(sentTo(email)[0].verifyLink);
    await dataSource.query(
      `UPDATE email_verification_tokens SET "expiresAt" = $2
        WHERE "userId" = (SELECT id FROM users WHERE email = $1)`,
      [email, ago(60)],
    );
    const res = await http().post('/api/auth/verify-email').send({ token });
    expect(res.status).toBe(400);
  });

  it('registering an unverified address again is still 409', async () => {
    const email = newEmail();
    await register(email);
    expect((await register(email)).status).toBe(409);
  });

  it('a second resend inside 2 minutes sends nothing; after the window it sends', async () => {
    const email = newEmail();
    await register(email); // mail 1
    await http().post('/api/auth/resend-verification').send({ email });
    expect(sentTo(email)).toHaveLength(1); // throttled by register's own row

    await dataSource.query(
      `UPDATE email_verification_tokens SET "createdAt" = $2
        WHERE "userId" = (SELECT id FROM users WHERE email = $1)`,
      [email, ago(3)],
    );
    await http().post('/api/auth/resend-verification').send({ email });
    expect(sentTo(email)).toHaveLength(2);
    await http().post('/api/auth/resend-verification').send({ email });
    expect(sentTo(email)).toHaveLength(2);
  });

  it('resend answers identically for unknown, verified and unverified addresses', async () => {
    const verified = newEmail();
    await register(verified);
    await http()
      .post('/api/auth/verify-email')
      .send({ token: tokenOf(sentTo(verified)[0].verifyLink) });
    const before = sentTo(verified).length;

    const responses = await Promise.all(
      [`ghost-${uuidv4()}@test.local`, verified, newEmail()].map((email) =>
        http().post('/api/auth/resend-verification').send({ email }),
      ),
    );
    for (const r of responses) {
      expect(r.status).toBe(200);
      expect(r.body).toEqual({});
    }
    expect(sentTo(verified)).toHaveLength(before);
  });

  it("mails in the registrant's locale", async () => {
    const email = newEmail();
    await register(email, { locale: 'pt-PT' });
    expect(sentTo(email)[0].locale).toBe('pt-PT');
  });
});
