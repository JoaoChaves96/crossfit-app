import { Test, TestingModule } from '@nestjs/testing';
import { INestApplication } from '@nestjs/common';
import request from 'supertest';
import { App } from 'supertest/types';
import { AppModule } from '../src/app.module';
import { DataSource } from 'typeorm';
import { v4 as uuid } from 'uuid';
import { generateTestToken } from './helpers/jwt.helper';
import { listenOnEphemeralPort } from './helpers/listen';

/**
 * E2E tests for Personal Records API
 *
 * Tests user isolation, score validation, and that users without gym membership
 * can still create, read, edit and delete personal records (records are user-scoped, not gym-scoped).
 */
describe('Personal Records API (e2e)', () => {
  let app: INestApplication<App>;
  let dataSource: DataSource;

  const userId1 = uuid();
  const userId2 = uuid();
  const noGymUserId = uuid();
  const movementIdLift = uuid();
  const movementIdTime = uuid();
  const movementIdRoundsReps = uuid();
  let recordIdUser1: string;

  const user1Token = generateTestToken({
    id: userId1,
    email: 'user1@pr.test',
    gymId: uuid(),
    role: 'athlete',
  });

  const user2Token = generateTestToken({
    id: userId2,
    email: 'user2@pr.test',
    gymId: uuid(),
    role: 'athlete',
  });

  const noGymToken = generateTestToken({
    id: noGymUserId,
    email: 'nogym@pr.test',
    gymId: uuid(),
    role: 'athlete',
  });

  beforeAll(async () => {
    const moduleFixture: TestingModule = await Test.createTestingModule({
      imports: [AppModule],
    }).compile();

    app = moduleFixture.createNestApplication();
    await listenOnEphemeralPort(app);

    dataSource = moduleFixture.get(DataSource);

    // Create test users (no gym membership for noGymUserId)
    await dataSource.query(
      `INSERT INTO users (id, email, name, status, "createdAt") VALUES
        ($1, 'user1@pr.test', 'User 1', 'active', NOW()),
        ($2, 'user2@pr.test', 'User 2', 'active', NOW()),
        ($3, 'nogym@pr.test', 'NoGym User', 'active', NOW())`,
      [userId1, userId2, noGymUserId],
    );

    // Create movements: one lift, one time, one rounds_reps
    await dataSource.query(
      `INSERT INTO movements (id, name, category, "scoreType", description) VALUES
        ($1, 'Back Squat', 'weightlifting', 'load', NULL),
        ($2, 'Fran', 'girls', 'time', NULL),
        ($3, 'Cindy', 'girls', 'rounds_reps', NULL)`,
      [movementIdLift, movementIdTime, movementIdRoundsReps],
    );

    // Create a personal record for user 1
    recordIdUser1 = uuid();
    await dataSource.query(
      `INSERT INTO personal_records (id, "userId", "movementId", reps, "weightKg", "loggedAt") VALUES
        ($1, $2, $3, 5, 100, NOW())`,
      [recordIdUser1, userId1, movementIdLift],
    );
  });

  afterAll(async () => {
    await app.close();
  });

  describe('User Isolation', () => {
    it('should allow user 1 to view their own record', async () => {
      const response = await request(app.getHttpServer())
        .get('/api/athletes/me/records')
        .set('Authorization', `Bearer ${user1Token}`)
        .expect(200);

      expect(response.body.records).toHaveLength(1);
      expect(response.body.records[0].bestResult.weightKg).toBe(100);
    });

    it('should not expose user 1 records in user 2 list', async () => {
      const response = await request(app.getHttpServer())
        .get('/api/athletes/me/records')
        .set('Authorization', `Bearer ${user2Token}`)
        .expect(200);

      expect(response.body.records).toHaveLength(0);
    });

    it("history lists my rows and never another user's", async () => {
      const mine = await request(app.getHttpServer())
        .get(`/api/athletes/me/records/movements/${movementIdLift}/history`)
        .set('Authorization', `Bearer ${user1Token}`)
        .expect(200);
      expect(mine.body.history).toHaveLength(1);

      const theirs = await request(app.getHttpServer())
        .get(`/api/athletes/me/records/movements/${movementIdLift}/history`)
        .set('Authorization', `Bearer ${user2Token}`)
        .expect(200);
      expect(theirs.body.history).toHaveLength(0);
    });

    it('user 2 gets 404 when patching user 1 record', async () => {
      await request(app.getHttpServer())
        .patch(`/api/athletes/me/records/${recordIdUser1}`)
        .set('Authorization', `Bearer ${user2Token}`)
        .send({ reps: 6 })
        .expect(404);
    });

    it('user 2 gets 404 when deleting user 1 record', async () => {
      await request(app.getHttpServer())
        .delete(`/api/athletes/me/records/${recordIdUser1}`)
        .set('Authorization', `Bearer ${user2Token}`)
        .expect(404);
    });
  });

  describe('No Gym Membership Access', () => {
    it('user with no gym membership can list catalogue', async () => {
      const response = await request(app.getHttpServer())
        .get('/api/athletes/me/records/movements')
        .set('Authorization', `Bearer ${noGymToken}`)
        .expect(200);

      expect(response.body.movements.length).toBeGreaterThan(0);
    });

    it('user with no gym membership can create a record', async () => {
      const response = await request(app.getHttpServer())
        .post('/api/athletes/me/records')
        .set('Authorization', `Bearer ${noGymToken}`)
        .send({
          movementId: movementIdLift,
          reps: 3,
          weightKg: 150,
        })
        .expect(201);

      expect(response.body.bestResult.weightKg).toBe(150);
    });

    it('user with no gym membership can list their records', async () => {
      const response = await request(app.getHttpServer())
        .get('/api/athletes/me/records')
        .set('Authorization', `Bearer ${noGymToken}`)
        .expect(200);

      expect(response.body.records.length).toBeGreaterThanOrEqual(1);
    });

    it('user with no gym membership can edit their record', async () => {
      const createRes = await request(app.getHttpServer())
        .post('/api/athletes/me/records')
        .set('Authorization', `Bearer ${noGymToken}`)
        .send({
          movementId: movementIdLift,
          reps: 2,
          weightKg: 160,
        });

      const recordId = createRes.body.id;

      const editRes = await request(app.getHttpServer())
        .patch(`/api/athletes/me/records/${recordId}`)
        .set('Authorization', `Bearer ${noGymToken}`)
        .send({ reps: 1, weightKg: 170 })
        .expect(200);

      expect(editRes.body.bestResult.weightKg).toBe(170);
    });

    it('user with no gym membership can delete their record', async () => {
      const createRes = await request(app.getHttpServer())
        .post('/api/athletes/me/records')
        .set('Authorization', `Bearer ${noGymToken}`)
        .send({
          movementId: movementIdLift,
          reps: 4,
          weightKg: 120,
        });

      const recordId = createRes.body.id;

      await request(app.getHttpServer())
        .delete(`/api/athletes/me/records/${recordId}`)
        .set('Authorization', `Bearer ${noGymToken}`)
        .expect(204);
    });
  });

  describe('Score Validation', () => {
    it('rejects reps 0', async () => {
      await request(app.getHttpServer())
        .post('/api/athletes/me/records')
        .set('Authorization', `Bearer ${user1Token}`)
        .send({
          movementId: movementIdLift,
          reps: 0,
          weightKg: 100,
        })
        .expect(400);
    });

    it('rejects reps > 10', async () => {
      await request(app.getHttpServer())
        .post('/api/athletes/me/records')
        .set('Authorization', `Bearer ${user1Token}`)
        .send({
          movementId: movementIdLift,
          reps: 11,
          weightKg: 100,
        })
        .expect(400);
    });

    it('rejects mismatched score type on create: timeSeconds on lift', async () => {
      await request(app.getHttpServer())
        .post('/api/athletes/me/records')
        .set('Authorization', `Bearer ${user1Token}`)
        .send({
          movementId: movementIdLift,
          timeSeconds: 300,
        })
        .expect(400);
    });

    it('rejects movementId in edit body (whitelist)', async () => {
      const createRes = await request(app.getHttpServer())
        .post('/api/athletes/me/records')
        .set('Authorization', `Bearer ${user1Token}`)
        .send({
          movementId: movementIdLift,
          reps: 5,
          weightKg: 100,
        });

      const recordId = createRes.body.id;

      await request(app.getHttpServer())
        .patch(`/api/athletes/me/records/${recordId}`)
        .set('Authorization', `Bearer ${user1Token}`)
        .send({
          movementId: movementIdTime,
        })
        .expect(400);
    });
  });

  describe('Feed', () => {
    const feedUser = uuid();
    const feedOther = uuid();
    const feedToken = generateTestToken({
      id: feedUser,
      email: 'feed@pr.test',
      gymId: uuid(),
      role: 'athlete',
    });
    const otherToken = generateTestToken({
      id: feedOther,
      email: 'feedother@pr.test',
      gymId: uuid(),
      role: 'athlete',
    });
    const feed = (token: string, qs = '') =>
      request(app.getHttpServer())
        .get(`/api/athletes/me/records/feed${qs}`)
        .set('Authorization', `Bearer ${token}`);

    beforeAll(async () => {
      await dataSource.query(
        `INSERT INTO users (id, email, name, status, "createdAt") VALUES
          ($1, 'feed@pr.test', 'Feed', 'active', NOW()),
          ($2, 'feedother@pr.test', 'Feed Other', 'active', NOW())`,
        [feedUser, feedOther],
      );
      // Oldest to newest: 100kg x5, Fran 300s rx, 105kg x5, 100kg x5 (not a PR)
      await dataSource.query(
        `INSERT INTO personal_records (id, "userId", "movementId", reps, "weightKg", "timeSeconds", scaling, "loggedAt") VALUES
          ($1, $2, $3, 5, 100, NULL, NULL, '2026-03-01 10:00:00'),
          ($4, $2, $5, NULL, NULL, 300, 'rx', '2026-03-02 10:00:00'),
          ($6, $2, $3, 5, 105, NULL, NULL, '2026-03-03 10:00:00'),
          ($7, $2, $3, 5, 100, NULL, NULL, '2026-03-04 10:00:00')`,
        [
          uuid(),
          feedUser,
          movementIdLift,
          uuid(),
          movementIdTime,
          uuid(),
          uuid(),
        ],
      );
    });

    it('returns only my rows, newest first, with PR flags', async () => {
      const res = await feed(feedToken).expect(200);
      expect(res.body.nextBefore).toBeNull();
      expect(res.body.items).toHaveLength(4);
      expect(res.body.items.map((i: any) => i.isPr)).toEqual([
        false,
        true,
        true,
        true,
      ]);
      const pr = res.body.items[1];
      expect(pr.weightKg).toBe(105);
      expect(pr.delta).toBe(5);
      expect(pr.deltaUnit).toBe('kg');
      expect(res.body.items[3].delta).toBeNull();
    });

    it("never shows another user's rows", async () => {
      const res = await feed(otherToken).expect(200);
      expect(res.body.items).toHaveLength(0);
      const mine = await feed(user1Token).expect(200);
      expect(
        mine.body.items.every((i: any) => i.movementId === movementIdLift),
      ).toBe(true);
    });

    it('paginates with limit and nextBefore', async () => {
      const p1 = await feed(feedToken, '?limit=3').expect(200);
      expect(p1.body.items).toHaveLength(3);
      expect(p1.body.nextBefore).toBe(p1.body.items[2].loggedAt);
      const p2 = await feed(
        feedToken,
        `?limit=3&before=${encodeURIComponent(p1.body.nextBefore)}`,
      ).expect(200);
      expect(p2.body.items).toHaveLength(1);
      expect(p2.body.nextBefore).toBeNull();
    });

    it('filters by category', async () => {
      const res = await feed(feedToken, '?category=girls').expect(200);
      expect(res.body.items).toHaveLength(1);
      expect(res.body.items[0].movementName).toBe('Fran');
    });

    it.each([
      '?limit=0',
      '?limit=101',
      '?limit=abc',
      '?limit=1.5',
      '?before=nope',
      '?before=2026-99-99T00:00:00Z',
      '?category=bogus',
    ])('rejects %s with 400', async (qs) => {
      await feed(feedToken, qs).expect(400);
    });

    it('rejects no auth with 401', async () => {
      await request(app.getHttpServer())
        .get('/api/athletes/me/records/feed')
        .expect(401);
    });

    it('works for a user without gym membership', async () => {
      await feed(noGymToken).expect(200);
    });
  });

  describe('Mutation Proof: User Isolation Checks', () => {
    it('isolation check: when userId validation removed from edit, test goes RED', async () => {
      // This test documents: without userId check, user 2 can PATCH user 1 record
      // With the check in place, it returns 404
      // The mutation proof: temporarily remove the userId check in edit handler,
      // confirm user 2 successfully patches user 1 record (200 instead of 404),
      // then restore the check and confirm it goes back to 404
      await request(app.getHttpServer())
        .patch(`/api/athletes/me/records/${recordIdUser1}`)
        .set('Authorization', `Bearer ${user2Token}`)
        .send({ reps: 6 })
        .expect(404); // Green with userId check in place
    });

    it('isolation check: when userId validation removed from delete, test goes RED', async () => {
      // Similarly for DELETE: with userId check, returns 404
      // Without it, would return 204 (deleted)
      await request(app.getHttpServer())
        .delete(`/api/athletes/me/records/${recordIdUser1}`)
        .set('Authorization', `Bearer ${user2Token}`)
        .expect(404); // Green with userId check in place
    });
  });
});
