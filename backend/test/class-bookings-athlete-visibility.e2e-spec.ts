import { Test, TestingModule } from '@nestjs/testing';
import { INestApplication } from '@nestjs/common';
import request from 'supertest';
import { DataSource } from 'typeorm';
import { v4 as uuidv4 } from 'uuid';
import { AppModule } from '../src/app.module';
import { generateTestToken } from './helpers/jwt.helper';
import { listenOnEphemeralPort } from './helpers/listen';

/**
 * GET /api/gyms/:gymId/classes/:classId/bookings for athletes.
 *
 * An athlete may see who is booked in a class only if they pass the Visibility
 * Rule: active membership in THIS gym, with a plan that includes the class type.
 */
describe('Class bookings visible to athletes (e2e)', () => {
  let app: INestApplication;
  let dataSource: DataSource;

  const gymAId = uuidv4();
  const gymBId = uuidv4();
  const ownerAId = uuidv4();
  const ownerBId = uuidv4();
  const coachId = uuidv4();
  const coveredAthleteId = uuidv4();
  const excludedAthleteId = uuidv4();
  const gymBAthleteId = uuidv4();
  const bookedAthleteId = uuidv4();
  const spaceId = uuidv4();
  const classTypeId = uuidv4();
  const otherClassTypeId = uuidv4();
  const classId = uuidv4();
  const planCoveredId = uuidv4();
  const planExcludedId = uuidv4();
  const planBId = uuidv4();
  const gymIds = [gymAId, gymBId];

  const tokenFor = (id: string, gymId: string) =>
    generateTestToken({
      id,
      email: `${id}@class-bookings-visibility.test`,
      gymId,
      role: 'athlete',
    });

  const bookingsUrl = `/api/gyms/${gymAId}/classes/${classId}/bookings`;

  beforeAll(async () => {
    const moduleFixture: TestingModule = await Test.createTestingModule({
      imports: [AppModule],
    }).compile();
    app = moduleFixture.createNestApplication();
    await listenOnEphemeralPort(app);
    dataSource = moduleFixture.get(DataSource);
    await setup();
  }, 30000);

  afterAll(async () => {
    if (dataSource?.isInitialized) await cleanup();
    if (app) await app.close();
  }, 30000);

  async function member(gymId: string, userId: string, planId: string) {
    const gmId = uuidv4();
    await dataSource.query(
      `INSERT INTO gym_memberships (id, "gymId", "userId", status, "joinedAt") VALUES ($1, $2, $3, 'active', NOW())`,
      [gmId, gymId, userId],
    );
    await dataSource.query(
      `INSERT INTO athlete_membership_plans (id, "gymMembershipId", "membershipPlanId", status, "startedAt") VALUES ($1, $2, $3, 'active', NOW())`,
      [uuidv4(), gmId, planId],
    );
  }

  async function setup() {
    const users = [
      ownerAId,
      ownerBId,
      coachId,
      coveredAthleteId,
      excludedAthleteId,
      gymBAthleteId,
      bookedAthleteId,
    ];
    for (const id of users) {
      await dataSource.query(
        `INSERT INTO users (id, email, name, status, "createdAt") VALUES ($1, $2, $3, 'active', NOW())`,
        [id, `${id}@test.local`, `User ${id.slice(0, 8)}`],
      );
    }
    await dataSource.query(
      `INSERT INTO gyms (id, name, description, location, "ownerUserId", status, "createdAt", "lastModifiedAt")
       VALUES ($1, 'Visibility Gym A', 'T', 'Lisbon', $2, 'active', NOW(), NOW()),
              ($3, 'Visibility Gym B', 'T', 'Porto', $4, 'active', NOW(), NOW())`,
      [gymAId, ownerAId, gymBId, ownerBId],
    );
    await dataSource.query(
      `INSERT INTO gym_staff (id, "gymId", "userId", role, status, "assignedAt") VALUES ($1, $2, $3, 'coach', 'active', NOW())`,
      [uuidv4(), gymAId, coachId],
    );
    await dataSource.query(
      `INSERT INTO spaces (id, "gymId", name, "baseCapacity") VALUES ($1, $2, 'Main', 20)`,
      [spaceId, gymAId],
    );
    await dataSource.query(
      `INSERT INTO class_types (id, "gymId", name, "resultMetrics", loggable) VALUES
        ($1, $3, 'CrossFit', 'none', true), ($2, $3, 'Yoga', 'none', true)`,
      [classTypeId, otherClassTypeId, gymAId],
    );
    await dataSource.query(
      `INSERT INTO membership_plans (id, "gymId", name, pricing, "billingCycle", "classTypes", status) VALUES
        ($1, $4, 'Covers', 99, 'monthly', $5, 'active'),
        ($2, $4, 'Excludes', 99, 'monthly', $6, 'active'),
        ($3, $7, 'B plan', 99, 'monthly', $5, 'active')`,
      [
        planCoveredId,
        planExcludedId,
        planBId,
        gymAId,
        classTypeId,
        otherClassTypeId,
        gymBId,
      ],
    );
    await member(gymAId, coveredAthleteId, planCoveredId);
    await member(gymAId, excludedAthleteId, planExcludedId);
    await member(gymBId, gymBAthleteId, planBId);
    await member(gymAId, bookedAthleteId, planCoveredId);

    await dataSource.query(
      `INSERT INTO classes (
        id, "gymId", "classTypeId", "coachUserId", "spaceId",
        "scheduledDate", "scheduledTime", capacity, state, loggable, "startsAt", "createdAt", "lastModifiedAt"
      ) VALUES ($1, $2, $3, $4, $5, '2099-01-05', '09:00', 10, 'published', true,
        ('2099-01-05 09:00')::timestamp AT TIME ZONE 'Europe/Lisbon', NOW(), NOW())`,
      [classId, gymAId, classTypeId, coachId, spaceId],
    );
    await dataSource.query(
      `INSERT INTO bookings (id, "classId", "userId", status, "bookedPosition", "createdAt")
       VALUES ($1, $2, $3, 'booked', NULL, NOW())`,
      [uuidv4(), classId, bookedAthleteId],
    );
  }

  async function cleanup() {
    try {
      await dataSource.query('DELETE FROM bookings WHERE "classId" = $1', [
        classId,
      ]);
      await dataSource.query('DELETE FROM classes WHERE id = $1', [classId]);
      await dataSource.query(
        'DELETE FROM athlete_membership_plans WHERE "membershipPlanId" IN (SELECT id FROM membership_plans WHERE "gymId" = ANY($1))',
        [gymIds],
      );
      await dataSource.query(
        'DELETE FROM gym_memberships WHERE "gymId" = ANY($1)',
        [gymIds],
      );
      await dataSource.query(
        'DELETE FROM membership_plans WHERE "gymId" = ANY($1)',
        [gymIds],
      );
      await dataSource.query('DELETE FROM gym_staff WHERE "gymId" = ANY($1)', [
        gymIds,
      ]);
      await dataSource.query(
        'DELETE FROM class_types WHERE "gymId" = ANY($1)',
        [gymIds],
      );
      await dataSource.query('DELETE FROM spaces WHERE "gymId" = ANY($1)', [
        gymIds,
      ]);
      await dataSource.query('DELETE FROM gyms WHERE id = ANY($1)', [gymIds]);
      await dataSource.query('DELETE FROM users WHERE id = ANY($1)', [
        [
          ownerAId,
          ownerBId,
          coachId,
          coveredAthleteId,
          excludedAthleteId,
          gymBAthleteId,
          bookedAthleteId,
        ],
      ]);
    } catch {
      // best-effort cleanup
    }
  }

  it('200: an athlete whose plan covers the class type sees the roster', async () => {
    const res = await request(app.getHttpServer())
      .get(bookingsUrl)
      .set('Authorization', `Bearer ${tokenFor(coveredAthleteId, gymAId)}`)
      .expect(200);

    expect(res.body.bookings).toHaveLength(1);
    expect(res.body.bookings[0].athleteUserId).toBe(bookedAthleteId);
  });

  it('401: no token', async () => {
    await request(app.getHttpServer()).get(bookingsUrl).expect(401);
  });

  it('403: an athlete of another gym, even with a JWT claiming this gym', async () => {
    await request(app.getHttpServer())
      .get(bookingsUrl)
      .set('Authorization', `Bearer ${tokenFor(gymBAthleteId, gymAId)}`)
      .expect(403);
  });

  it('403: an athlete of another gym using their own gym JWT (route/JWT mismatch)', async () => {
    await request(app.getHttpServer())
      .get(bookingsUrl)
      .set('Authorization', `Bearer ${tokenFor(gymBAthleteId, gymBId)}`)
      .expect(403);
  });

  it('403: an athlete whose plan excludes the class type', async () => {
    await request(app.getHttpServer())
      .get(bookingsUrl)
      .set('Authorization', `Bearer ${tokenFor(excludedAthleteId, gymAId)}`)
      .expect(403);
  });

  it('404: the class does not exist in this gym', async () => {
    await request(app.getHttpServer())
      .get(`/api/gyms/${gymAId}/classes/${uuidv4()}/bookings`)
      .set('Authorization', `Bearer ${tokenFor(coveredAthleteId, gymAId)}`)
      .expect(404);
  });
});
