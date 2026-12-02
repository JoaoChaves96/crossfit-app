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
 * E2E tests for POST /api/gyms/:gymId/announcements
 *
 * An owner's message fans out as one `announcement` notification per active
 * member and active coach of THAT gym. Nothing compares the JWT gymId to the
 * route gymId (guards read the database), so the cross-gym cases use a real
 * second gym with its own members.
 */
describe('POST /api/gyms/:gymId/announcements', () => {
  let app: INestApplication<App>;
  let dataSource: DataSource;

  const gymId = uuid();
  const otherGymId = uuid();
  const suspendedGymId = uuid();
  const emptyGymId = uuid();

  const ownerId = uuid();
  const otherOwnerId = uuid();
  const suspendedOwnerId = uuid();
  const emptyOwnerId = uuid();
  const athleteId = uuid();
  const inactiveAthleteId = uuid();
  const coachId = uuid();
  const disabledCoachId = uuid();
  const bothId = uuid(); // athlete member AND active coach of gym A
  const otherAthleteId = uuid();

  const userIds = [
    ownerId,
    otherOwnerId,
    suspendedOwnerId,
    emptyOwnerId,
    athleteId,
    inactiveAthleteId,
    coachId,
    disabledCoachId,
    bothId,
    otherAthleteId,
  ];
  const gymIds = [gymId, otherGymId, suspendedGymId, emptyGymId];

  const tok = (id: string, role: 'owner' | 'coach' | 'athlete', gym = gymId) =>
    generateTestToken({ id, email: `${id}@ann.test`, gymId: gym, role });

  const endpoint = (g: string) => `/api/gyms/${g}/announcements`;
  const MESSAGE = 'Open box Friday at noon: bench press class, no benches.';

  const post = (g: string, token: string, message: unknown) =>
    request(app.getHttpServer())
      .post(endpoint(g))
      .set('Authorization', `Bearer ${token}`)
      .send({ message });

  async function notificationsFor(userId: string) {
    return dataSource.query(
      `SELECT type, title, body, "gymId", read FROM notifications WHERE "userId" = $1`,
      [userId],
    );
  }

  beforeAll(async () => {
    const moduleFixture: TestingModule = await Test.createTestingModule({
      imports: [AppModule],
    }).compile();
    app = moduleFixture.createNestApplication();
    await listenOnEphemeralPort(app);
    dataSource = moduleFixture.get(DataSource);

    for (const id of userIds) {
      await dataSource.query(
        `INSERT INTO users (id, email, name, status, "createdAt")
         VALUES ($1, $2, $3, 'active', NOW())`,
        [id, `${id}@ann.test`, `ANN ${id.slice(0, 6)}`],
      );
    }

    await dataSource.query(
      `INSERT INTO gyms (id, name, description, location, "ownerUserId", status, "createdAt", "lastModifiedAt")
       VALUES ($1, 'ANN Iron Box', NULL, 'Lisbon', $2, 'active', NOW(), NOW()),
              ($3, 'ANN Other Box', NULL, 'Porto', $4, 'active', NOW(), NOW()),
              ($5, 'ANN Suspended Box', NULL, 'Faro', $6, 'suspended', NOW(), NOW()),
              ($7, 'ANN Empty Box', NULL, 'Braga', $8, 'active', NOW(), NOW())`,
      [
        gymId,
        ownerId,
        otherGymId,
        otherOwnerId,
        suspendedGymId,
        suspendedOwnerId,
        emptyGymId,
        emptyOwnerId,
      ],
    );

    const staff: Array<[string, string, string, string]> = [
      [gymId, ownerId, 'owner', 'active'],
      [otherGymId, otherOwnerId, 'owner', 'active'],
      [suspendedGymId, suspendedOwnerId, 'owner', 'active'],
      [emptyGymId, emptyOwnerId, 'owner', 'active'],
      [gymId, coachId, 'coach', 'active'],
      [gymId, disabledCoachId, 'coach', 'inactive'],
      [gymId, bothId, 'coach', 'active'],
    ];
    for (const [g, u, role, status] of staff) {
      await dataSource.query(
        `INSERT INTO gym_staff (id, "gymId", "userId", role, status, "assignedAt")
         VALUES ($1, $2, $3, $4, $5, NOW())`,
        [uuid(), g, u, role, status],
      );
    }

    const members: Array<[string, string, string]> = [
      [gymId, athleteId, 'active'],
      [gymId, inactiveAthleteId, 'inactive'],
      [gymId, bothId, 'active'],
      [otherGymId, otherAthleteId, 'active'],
    ];
    for (const [g, u, status] of members) {
      await dataSource.query(
        `INSERT INTO gym_memberships (id, "gymId", "userId", status, "joinedAt")
         VALUES ($1, $2, $3, $4, NOW())`,
        [uuid(), g, u, status],
      );
    }
  });

  afterAll(async () => {
    await dataSource.query(`DELETE FROM notifications WHERE "gymId" = ANY($1)`, [
      gymIds,
    ]);
    await dataSource.query(`DELETE FROM gym_memberships WHERE "gymId" = ANY($1)`, [
      gymIds,
    ]);
    await dataSource.query(`DELETE FROM gym_staff WHERE "gymId" = ANY($1)`, [
      gymIds,
    ]);
    await dataSource.query(`DELETE FROM gyms WHERE id = ANY($1)`, [gymIds]);
    await dataSource.query(`DELETE FROM users WHERE id = ANY($1)`, [userIds]);
    await app.close();
  });

  describe('fan-out', () => {
    let status: number;
    let body: { recipientCount: number };

    beforeAll(async () => {
      const res = await post(gymId, tok(ownerId, 'owner'), `  ${MESSAGE}  `);
      status = res.status;
      body = res.body;
    });

    it('returns 201 and the number of people notified', () => {
      expect(status).toBe(201);
      // active athlete + active coach + the athlete-and-coach (once)
      expect(body.recipientCount).toBe(3);
    });

    it('notifies active members and active coaches with the trimmed text and the gym name', async () => {
      for (const id of [athleteId, coachId, bothId]) {
        const rows = await notificationsFor(id);
        expect(rows).toHaveLength(1);
        expect(rows[0]).toMatchObject({
          type: 'announcement',
          title: 'ANN Iron Box',
          body: MESSAGE,
          gymId,
          read: false,
        });
      }
    });

    it('does not notify the author, an inactive member or a disabled coach', async () => {
      for (const id of [ownerId, inactiveAthleteId, disabledCoachId]) {
        expect(await notificationsFor(id)).toHaveLength(0);
      }
    });

    it("does not notify another gym's members", async () => {
      expect(await notificationsFor(otherAthleteId)).toHaveLength(0);
    });
  });

  describe('authorization', () => {
    it('403 for an athlete', async () => {
      const res = await post(gymId, tok(athleteId, 'athlete'), MESSAGE);
      expect(res.status).toBe(403);
    });

    it('403 for a coach', async () => {
      const res = await post(gymId, tok(coachId, 'coach'), MESSAGE);
      expect(res.status).toBe(403);
    });

    it("403 for another gym's owner posting to this gym", async () => {
      const before = await notificationsFor(athleteId);
      const res = await post(
        gymId,
        tok(otherOwnerId, 'owner', otherGymId),
        MESSAGE,
      );
      expect(res.status).toBe(403);
      expect(await notificationsFor(athleteId)).toHaveLength(before.length);
    });

    it('401 without a token', async () => {
      const res = await request(app.getHttpServer())
        .post(endpoint(gymId))
        .send({ message: MESSAGE });
      expect(res.status).toBe(401);
    });

    it('403 when the gym is suspended', async () => {
      const res = await post(
        suspendedGymId,
        tok(suspendedOwnerId, 'owner', suspendedGymId),
        MESSAGE,
      );
      expect(res.status).toBe(403);
    });
  });

  describe('validation', () => {
    const owner = () => tok(ownerId, 'owner');

    it.each([
      ['empty', ''],
      ['whitespace only', '   \n\t '],
      ['1001 characters', 'x'.repeat(1001)],
      ['not a string', 42],
      ['missing', undefined],
    ])('400 for a message that is %s', async (_label, message) => {
      const res = await post(gymId, owner(), message);
      expect(res.status).toBe(400);
    });

    it('accepts exactly 1000 characters', async () => {
      const res = await post(gymId, owner(), 'y'.repeat(1000));
      expect(res.status).toBe(201);
    });
  });

  describe('an empty gym', () => {
    it('201 with recipientCount 0 and writes nothing', async () => {
      const res = await post(
        emptyGymId,
        tok(emptyOwnerId, 'owner', emptyGymId),
        MESSAGE,
      );
      expect(res.status).toBe(201);
      expect(res.body).toEqual({ recipientCount: 0 });
      const rows = await dataSource.query(
        `SELECT 1 FROM notifications WHERE "gymId" = $1`,
        [emptyGymId],
      );
      expect(rows).toHaveLength(0);
    });
  });
});
