import { Test, TestingModule } from '@nestjs/testing';
import { INestApplication, ValidationPipe } from '@nestjs/common';
import request from 'supertest';
import { DataSource } from 'typeorm';
import { v4 as uuidv4 } from 'uuid';
import { AppModule } from '../src/app.module';
import { generateTestToken } from './helpers/jwt.helper';
import { listenOnEphemeralPort } from './helpers/listen';

/**
 * Box avatar E2E — /api/gyms/:gymId/logo. Runs on the fake storage driver, so
 * nothing leaves the process. What only a real app and database show: the
 * column is written, the profile, the user's gym list and the public search
 * read it back, and one box's owner can neither touch another box nor point
 * their own box at a key issued for another.
 */
describe('Gym logo (e2e)', () => {
  let app: INestApplication;
  let dataSource: DataSource;

  const T = uuidv4().replace(/-/g, '').slice(0, 10);
  const ownerAId = uuidv4();
  const ownerBId = uuidv4();
  const coachAId = uuidv4();
  const gymAId = uuidv4();
  const gymBId = uuidv4();

  const token = (id: string, gymId: string, role: string) =>
    generateTestToken({ id, email: `${id}@logo.test`, gymId, role });
  const ownerA = token(ownerAId, gymAId, 'owner');
  const ownerB = token(ownerBId, gymBId, 'owner');
  const coachA = token(coachAId, gymAId, 'coach');

  const keyOf = async (gymId: string): Promise<string | null> => {
    const rows: { logoKey: string | null }[] = await dataSource.query(
      `SELECT "logoKey" FROM gyms WHERE id = $1`,
      [gymId],
    );
    return rows[0].logoKey;
  };

  const uploadUrl = (t: string, gymId: string, body: object) =>
    request(app.getHttpServer())
      .post(`/api/gyms/${gymId}/logo/upload-url`)
      .set('Authorization', `Bearer ${t}`)
      .send(body);
  const confirm = (t: string, gymId: string, key: string) =>
    request(app.getHttpServer())
      .put(`/api/gyms/${gymId}/logo`)
      .set('Authorization', `Bearer ${t}`)
      .send({ key });
  const issue = async (t: string, gymId: string): Promise<string> =>
    (
      await uploadUrl(t, gymId, {
        contentType: 'image/jpeg',
        sizeBytes: 1000,
      }).expect(201)
    ).body.key as string;

  beforeAll(async () => {
    const moduleFixture: TestingModule = await Test.createTestingModule({
      imports: [AppModule],
    }).compile();
    app = moduleFixture.createNestApplication();
    app.useGlobalPipes(new ValidationPipe({ whitelist: true }));
    await listenOnEphemeralPort(app);
    dataSource = moduleFixture.get(DataSource);

    await dataSource.query(
      `INSERT INTO users (id, email, name, status, "createdAt")
       VALUES ($1, $2, 'Logo Owner A', 'active', NOW()),
              ($3, $4, 'Logo Owner B', 'active', NOW()),
              ($5, $6, 'Logo Coach A', 'active', NOW())`,
      [
        ownerAId,
        `${ownerAId}@logo.test`,
        ownerBId,
        `${ownerBId}@logo.test`,
        coachAId,
        `${coachAId}@logo.test`,
      ],
    );
    await dataSource.query(
      `INSERT INTO gyms (id, name, description, location, "ownerUserId", status, listed, "createdAt", "lastModifiedAt")
       VALUES ($1, $3, 'A box', 'Lisboa', $2, 'active', true, NOW(), NOW()),
              ($4, $5, 'B box', 'Porto', $6, 'active', false, NOW(), NOW())`,
      [gymAId, ownerAId, `${T} Logo A`, gymBId, `${T} Logo B`, ownerBId],
    );
    await dataSource.query(
      `INSERT INTO gym_staff (id, "gymId", "userId", role, status, "assignedAt")
       VALUES ($1, $2, $3, 'owner', 'active', NOW()),
              ($4, $5, $6, 'owner', 'active', NOW()),
              ($7, $2, $8, 'coach', 'active', NOW())`,
      [
        uuidv4(),
        gymAId,
        ownerAId,
        uuidv4(),
        gymBId,
        ownerBId,
        uuidv4(),
        coachAId,
      ],
    );
  }, 30000);

  afterAll(async () => {
    try {
      await dataSource.query(`DELETE FROM gym_staff WHERE "gymId" = ANY($1)`, [
        [gymAId, gymBId],
      ]);
      await dataSource.query(`DELETE FROM gyms WHERE id = ANY($1)`, [
        [gymAId, gymBId],
      ]);
      await dataSource.query(`DELETE FROM users WHERE id = ANY($1)`, [
        [ownerAId, ownerBId, coachAId],
      ]);
    } catch {
      // best effort; the e2e database is truncated at the start of every run
    }
    if (app) await app.close();
  }, 30000);

  it('401s without a token', async () => {
    await request(app.getHttpServer())
      .post(`/api/gyms/${gymAId}/logo/upload-url`)
      .send({})
      .expect(401);
  });

  it('403s a coach, and another gym’s owner, on every logo route', async () => {
    const key = await issue(ownerA, gymAId);
    for (const t of [coachA, ownerB]) {
      await uploadUrl(t, gymAId, {
        contentType: 'image/jpeg',
        sizeBytes: 1000,
      }).expect(403);
      await confirm(t, gymAId, key).expect(403);
      await request(app.getHttpServer())
        .delete(`/api/gyms/${gymAId}/logo`)
        .set('Authorization', `Bearer ${t}`)
        .expect(403);
    }
    expect(await keyOf(gymAId)).toBeNull();
  });

  it.each([
    [{ contentType: 'image/png', sizeBytes: 1000 }],
    [{ contentType: 'image/jpeg', sizeBytes: 3 * 1024 * 1024 }],
    [{ contentType: 'image/jpeg', sizeBytes: 0 }],
  ])('400s on a bad upload request %j', async (body) => {
    await uploadUrl(ownerA, gymAId, body).expect(400);
  });

  it('rejects a key issued for another gym and writes nothing', async () => {
    const issuedForB = await issue(ownerB, gymBId);
    await confirm(ownerA, gymAId, issuedForB).expect(400);
    expect(await keyOf(gymAId)).toBeNull();
  });

  it('sets, reads back everywhere, replaces and removes the avatar', async () => {
    const first = await issue(ownerA, gymAId);
    const set = await confirm(ownerA, gymAId, first).expect(200);
    expect(set.body.logoUrl).toMatch(new RegExp(`${first}$`));
    expect(await keyOf(gymAId)).toBe(first);

    const profile = await request(app.getHttpServer())
      .get(`/api/gyms/${gymAId}/profile`)
      .set('Authorization', `Bearer ${ownerA}`)
      .expect(200);
    expect(profile.body.logoUrl).toBe(set.body.logoUrl);

    const mine = await request(app.getHttpServer())
      .get('/api/me/gyms')
      .set('Authorization', `Bearer ${ownerA}`)
      .expect(200);
    const row = (
      mine.body.gyms as { gymId: string; logoUrl: string | null }[]
    ).find((g) => g.gymId === gymAId);
    expect(row?.logoUrl).toBe(set.body.logoUrl);

    const found = await request(app.getHttpServer())
      .get('/api/gyms/search')
      .query({ q: T })
      .set('Authorization', `Bearer ${ownerB}`)
      .expect(200);
    const hit = (found.body as { id: string; logoUrl: string | null }[]).find(
      (g) => g.id === gymAId,
    );
    expect(hit?.logoUrl).toBe(set.body.logoUrl);

    const second = await issue(ownerA, gymAId);
    await confirm(ownerA, gymAId, second).expect(200);
    expect(await keyOf(gymAId)).toBe(second);

    const removed = await request(app.getHttpServer())
      .delete(`/api/gyms/${gymAId}/logo`)
      .set('Authorization', `Bearer ${ownerA}`)
      .expect(200);
    expect(removed.body.logoUrl).toBeNull();
    expect(await keyOf(gymAId)).toBeNull();
  });
});
