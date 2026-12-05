import { Test, TestingModule } from '@nestjs/testing';
import { INestApplication, ValidationPipe } from '@nestjs/common';
import request from 'supertest';
import { AppModule } from '../src/app.module';
import { DataSource } from 'typeorm';
import { v4 as uuidv4 } from 'uuid';
import { generateTestToken } from './helpers/jwt.helper';
import { listenOnEphemeralPort } from './helpers/listen';

/**
 * Athlete Schedule E2E Tests (GET /api/gyms/:gymId/classes)
 *
 * Tests staff implicit athlete access: owners and coaches see the unfiltered schedule
 * without requiring a gym_membership row. Verifies tenant isolation with cross-gym scenarios.
 *
 * Covers:
 * 1. Owner (no membership) → 200, all non-archived classes, planExpiresAt=null
 * 2. Active coach (no membership) → 200, all non-archived classes, planExpiresAt=null
 * 3. Staff of gym A requesting gym B (no membership in B) → 403 (falls through to membership check)
 * 4. Disabled coach → 403 (status not 'active', falls through to membership check)
 */
describe('Athlete Schedule (e2e) — staff as implicit athletes', () => {
  let app: INestApplication;
  let dataSource: DataSource | undefined;

  // Gym A setup
  const gymAId = uuidv4();
  const ownerAUserId = uuidv4();
  const coachAUserId = uuidv4();
  const disabledCoachUserId = uuidv4();

  // Gym B setup (for cross-gym test)
  const gymBId = uuidv4();
  const ownerBUserId = uuidv4();

  const spaceAId = uuidv4();
  const classTypeAId = uuidv4();

  let classAId: string;

  // JWTs for each actor (all for Gym A)
  const ownerAToken = generateTestToken({
    id: ownerAUserId,
    email: 'owner-a@athlete-schedule.test',
    gymId: gymAId,
    role: 'owner',
  });
  const coachAToken = generateTestToken({
    id: coachAUserId,
    email: 'coach-a@athlete-schedule.test',
    gymId: gymAId,
    role: 'coach',
  });
  const disabledCoachToken = generateTestToken({
    id: disabledCoachUserId,
    email: 'disabled-coach@athlete-schedule.test',
    gymId: gymAId,
    role: 'coach',
  });

  // Cross-gym token: ownerA trying to access gym B
  const ownerAOnGymBToken = generateTestToken({
    id: ownerAUserId,
    email: 'owner-a@athlete-schedule.test',
    gymId: gymBId,
    role: 'athlete', // role doesn't matter; authorization comes from JWT gymId vs route gymId
  });

  beforeAll(async () => {
    const moduleFixture: TestingModule = await Test.createTestingModule({
      imports: [AppModule],
    }).compile();

    app = moduleFixture.createNestApplication();
    app.useGlobalPipes(new ValidationPipe({ whitelist: true }));
    await listenOnEphemeralPort(app);

    dataSource = moduleFixture.get(DataSource);
    if (dataSource && dataSource.isInitialized) {
      await setupTestData();
    }
  }, 30000);

  afterAll(async () => {
    if (dataSource && dataSource.isInitialized) {
      await cleanupTestData();
    }
    if (app) {
      await app.close();
    }
  }, 30000);

  async function setupTestData() {
    if (!dataSource) throw new Error('DataSource not initialized');

    // 1. Create users
    await dataSource.query(
      `INSERT INTO users (id, email, name, status, "createdAt") VALUES
        ($1, $2, 'Owner A', 'active', NOW()),
        ($3, $4, 'Coach A', 'active', NOW()),
        ($5, $6, 'Disabled Coach', 'active', NOW()),
        ($7, $8, 'Owner B', 'active', NOW())`,
      [
        ownerAUserId,
        `owner-a-${uuidv4()}@test.local`,
        coachAUserId,
        `coach-a-${uuidv4()}@test.local`,
        disabledCoachUserId,
        `disabled-coach-${uuidv4()}@test.local`,
        ownerBUserId,
        `owner-b-${uuidv4()}@test.local`,
      ],
    );

    // 2. Create Gym A
    await dataSource.query(
      `INSERT INTO gyms (id, name, description, location, "ownerUserId", status, "createdAt", "lastModifiedAt")
       VALUES ($1, $2, $3, $4, $5, $6, NOW(), NOW())`,
      [gymAId, 'Athlete Schedule Test Gym A', 'Test', 'Lisbon', ownerAUserId, 'active'],
    );

    // 3. Create Gym B
    await dataSource.query(
      `INSERT INTO gyms (id, name, description, location, "ownerUserId", status, "createdAt", "lastModifiedAt")
       VALUES ($1, $2, $3, $4, $5, $6, NOW(), NOW())`,
      [gymBId, 'Athlete Schedule Test Gym B', 'Test', 'Porto', ownerBUserId, 'active'],
    );

    // 4. Gym A staff: ownerA (active)
    await dataSource.query(
      `INSERT INTO gym_staff (id, "gymId", "userId", role, status, "assignedAt")
       VALUES ($1, $2, $3, $4, $5, NOW())`,
      [uuidv4(), gymAId, ownerAUserId, 'owner', 'active'],
    );

    // 5. Gym A staff: coachA (active)
    await dataSource.query(
      `INSERT INTO gym_staff (id, "gymId", "userId", role, status, "assignedAt")
       VALUES ($1, $2, $3, $4, $5, NOW())`,
      [uuidv4(), gymAId, coachAUserId, 'coach', 'active'],
    );

    // 6. Gym A staff: disabledCoach (inactive)
    await dataSource.query(
      `INSERT INTO gym_staff (id, "gymId", "userId", role, status, "assignedAt")
       VALUES ($1, $2, $3, $4, $5, NOW())`,
      [uuidv4(), gymAId, disabledCoachUserId, 'coach', 'inactive'],
    );

    // 7. Gym B staff: ownerB (active)
    await dataSource.query(
      `INSERT INTO gym_staff (id, "gymId", "userId", role, status, "assignedAt")
       VALUES ($1, $2, $3, $4, $5, NOW())`,
      [uuidv4(), gymBId, ownerBUserId, 'owner', 'active'],
    );

    // 8. Create space in Gym A
    await dataSource.query(
      `INSERT INTO spaces (id, "gymId", name, "baseCapacity")
       VALUES ($1, $2, $3, $4)`,
      [spaceAId, gymAId, 'Main Box', 20],
    );

    // 9. Create class type in Gym A
    await dataSource.query(
      `INSERT INTO class_types (id, "gymId", name, "resultMetrics", loggable)
       VALUES ($1, $2, $3, $4, $5)`,
      [classTypeAId, gymAId, 'CrossFit WOD', 'none', true],
    );

    // 10. Create published class in Gym A
    classAId = uuidv4();
    const scheduledDate = new Date();
    scheduledDate.setFullYear(scheduledDate.getFullYear() + 1);
    const dateStr = scheduledDate.toISOString().split('T')[0];

    await dataSource.query(
      `INSERT INTO classes (
        id, "gymId", "classTypeId", "coachUserId", "spaceId",
        "scheduledDate", "scheduledTime", capacity, state, loggable, "startsAt", "createdAt", "lastModifiedAt"
      ) VALUES ($1, $2, $3, $4, $5, $6, $7, $8, $9, $10, ($6::date::text || ' ' || $7::time::text)::timestamp AT TIME ZONE 'Europe/Lisbon', NOW(), NOW())`,
      [
        classAId,
        gymAId,
        classTypeAId,
        coachAUserId,
        spaceAId,
        dateStr,
        '09:00:00',
        15,
        'published',
        true,
      ],
    );
  }

  // Scoped to this suite's own ids: whole-table deletes race any suite running beside this one.
  async function cleanupTestData() {
    if (!dataSource) throw new Error('DataSource not initialized');
    const gymIds = [gymAId, gymBId];
    const userIds = [ownerAUserId, coachAUserId, disabledCoachUserId, ownerBUserId];
    await dataSource.query(
      `DELETE FROM bookings WHERE "classId" IN (SELECT id FROM classes WHERE "gymId" = ANY($1))`,
      [gymIds],
    );
    await dataSource.query(`DELETE FROM classes WHERE "gymId" = ANY($1)`, [gymIds]);
    await dataSource.query(`DELETE FROM class_types WHERE "gymId" = ANY($1)`, [gymIds]);
    await dataSource.query(`DELETE FROM spaces WHERE "gymId" = ANY($1)`, [gymIds]);
    await dataSource.query(`DELETE FROM gym_staff WHERE "gymId" = ANY($1)`, [gymIds]);
    await dataSource.query(`DELETE FROM gyms WHERE id = ANY($1)`, [gymIds]);
    await dataSource.query(`DELETE FROM users WHERE id = ANY($1)`, [userIds]);
  }

  it('GET /api/gyms/:gymId/classes → 200: owner with no membership gets all classes', async () => {
    const response = await request(app.getHttpServer())
      .get(`/api/gyms/${gymAId}/classes`)
      .set('Authorization', `Bearer ${ownerAToken}`);

    expect(response.status).toBe(200);
    expect(response.body.planExpiresAt).toBeNull();
    expect(response.body.classes).toHaveLength(1);
    expect(response.body.classes[0].id).toBe(classAId);
  });

  it('GET /api/gyms/:gymId/classes → 200: active coach with no membership gets all classes', async () => {
    const response = await request(app.getHttpServer())
      .get(`/api/gyms/${gymAId}/classes`)
      .set('Authorization', `Bearer ${coachAToken}`);

    expect(response.status).toBe(200);
    expect(response.body.planExpiresAt).toBeNull();
    expect(response.body.classes).toHaveLength(1);
    expect(response.body.classes[0].id).toBe(classAId);
  });

  it('GET /api/gyms/:gymId/classes → 403: staff of gym A requesting gym B (no membership)', async () => {
    // ownerA is owner of gym A but tries to request gym B schedule
    // Even though the token has gymId=gymBId, ownerA is not staff of gym B
    // GymOwnershipGuard should allow (token gymId matches route gymId)
    // but service falls through to membership check -> 403
    const response = await request(app.getHttpServer())
      .get(`/api/gyms/${gymBId}/classes`)
      .set('Authorization', `Bearer ${ownerAOnGymBToken}`);

    expect(response.status).toBe(403);
  });

  it('GET /api/gyms/:gymId/classes → 403: disabled coach gets 403', async () => {
    // disabledCoach has role='coach' but status='inactive', so not an active coach
    // Should fall through to membership check and 403
    const response = await request(app.getHttpServer())
      .get(`/api/gyms/${gymAId}/classes`)
      .set('Authorization', `Bearer ${disabledCoachToken}`);

    expect(response.status).toBe(403);
  });
});
