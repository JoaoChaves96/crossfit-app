import { Test, TestingModule } from '@nestjs/testing';
import { INestApplication, ValidationPipe } from '@nestjs/common';
import request from 'supertest';
import { AppModule } from '../src/app.module';
import { DataSource } from 'typeorm';
import { v4 as uuidv4 } from 'uuid';
import { generateTestToken } from './helpers/jwt.helper';
import { listenOnEphemeralPort } from './helpers/listen';

describe('Class Series Cancel-Following (e2e)', () => {
  let app: INestApplication;
  let dataSource: DataSource;

  // All date math is UTC (getUTC*/setUTC*/toISOString) so results do not depend on the host timezone.
  function oneYearAhead(): Date {
    const d = new Date();
    d.setUTCFullYear(d.getUTCFullYear() + 1);
    return d;
  }

  function computeStartDate(weekday: number): Date {
    const d = oneYearAhead();
    while (d.getUTCDay() !== weekday) {
      d.setUTCDate(d.getUTCDate() + 1);
    }
    return d;
  }

  function dateToString(d: Date): string {
    return d.toISOString().slice(0, 10);
  }

  function futureDateString(weeksOffset = 0): string {
    const d = oneYearAhead();
    d.setUTCDate(d.getUTCDate() + weeksOffset * 7);
    return dateToString(d);
  }

  // Shared gym setup (used by all tests)
  const extraUserIds: string[] = [];
  const gymAId = uuidv4();
  const gymAOwnerId = uuidv4();
  const gymACoachId = uuidv4();
  const gymASpaceId = uuidv4();
  const gymAClassTypeId = uuidv4();

  const gymBId = uuidv4();
  const gymBOwnerId = uuidv4();
  const gymBSpaceId = uuidv4();
  const gymBClassTypeId = uuidv4();

  const gymAOwnerToken = generateTestToken({
    id: gymAOwnerId,
    email: `owner-a-${uuidv4()}@test.local`,
    gymId: gymAId,
    role: 'owner',
  });

  const gymBOwnerToken = generateTestToken({
    id: gymBOwnerId,
    email: `owner-b-${uuidv4()}@test.local`,
    gymId: gymBId,
    role: 'owner',
  });

  async function notificationsFor(userId: string) {
    if (!dataSource) throw new Error('DataSource not initialized');
    return dataSource.query(
      `SELECT type, data FROM notifications WHERE "userId" = $1 ORDER BY "createdAt" DESC`,
      [userId],
    );
  }

  async function pollNotificationsUntilCount(
    userId: string,
    expectedType: string,
    expectedCount: number,
    timeoutMs: number = 5000,
  ) {
    const startTime = Date.now();
    while (Date.now() - startTime < timeoutMs) {
      const notifs = await notificationsFor(userId);
      const filtered = notifs.filter((n) => n.type === expectedType);
      if (filtered.length >= expectedCount) {
        return filtered;
      }
      await new Promise((resolve) => setTimeout(resolve, 100));
    }
    const notifs = await notificationsFor(userId);
    return notifs.filter((n) => n.type === expectedType);
  }

  beforeAll(async () => {
    const moduleFixture: TestingModule = await Test.createTestingModule({
      imports: [AppModule],
    }).compile();

    app = moduleFixture.createNestApplication();
    app.useGlobalPipes(new ValidationPipe({ whitelist: true }));
    await listenOnEphemeralPort(app);

    dataSource = moduleFixture.get(DataSource);
    if (dataSource && dataSource.isInitialized) {
      await setupSharedGymData();
    }
  }, 30000);

  afterAll(async () => {
    if (dataSource && dataSource.isInitialized) {
      await cleanupSharedData();
    }
    if (app) {
      await app.close();
    }
  }, 30000);

  async function setupSharedGymData() {
    if (!dataSource) throw new Error('DataSource not initialized');

    const defaultNotifPrefs = {
      booking_confirmations: true,
      waitlist_updates: true,
      class_changes: true,
      class_reminders: true,
    };

    // Create users
    await dataSource.query(
      `INSERT INTO users (id, email, name, status, "notificationPreferences", "createdAt") VALUES
        ($1, $2, 'Gym A Owner', 'active', $3, NOW()),
        ($4, $5, 'Gym A Coach', 'active', $3, NOW()),
        ($6, $7, 'Gym B Owner', 'active', $3, NOW())`,
      [
        gymAOwnerId,
        `owner-a-${uuidv4()}@test.local`,
        JSON.stringify(defaultNotifPrefs),
        gymACoachId,
        `coach-a-${uuidv4()}@test.local`,
        gymBOwnerId,
        `owner-b-${uuidv4()}@test.local`,
      ],
    );

    // Create gyms
    await dataSource.query(
      `INSERT INTO gyms (id, name, description, location, "ownerUserId", status, timezone, "createdAt", "lastModifiedAt")
       VALUES ($1, $2, $3, $4, $5, $6, $7, NOW(), NOW()),
              ($8, $9, $10, $11, $12, $13, $14, NOW(), NOW())`,
      [
        gymAId,
        'Gym A',
        'Primary test gym',
        'Lisbon',
        gymAOwnerId,
        'active',
        'Europe/Lisbon',
        gymBId,
        'Gym B',
        'Secondary test gym',
        'Porto',
        gymBOwnerId,
        'active',
        'Europe/Lisbon',
      ],
    );

    // Add staff
    await dataSource.query(
      `INSERT INTO gym_staff (id, "gymId", "userId", role, status)
       VALUES ($1, $2, $3, $4, $5), ($6, $7, $8, $9, $10)`,
      [
        uuidv4(),
        gymAId,
        gymAOwnerId,
        'owner',
        'active',
        uuidv4(),
        gymAId,
        gymACoachId,
        'coach',
        'active',
      ],
    );

    await dataSource.query(
      `INSERT INTO gym_staff (id, "gymId", "userId", role, status) VALUES ($1, $2, $3, $4, $5)`,
      [uuidv4(), gymBId, gymBOwnerId, 'owner', 'active'],
    );

    // Create class types
    await dataSource.query(
      `INSERT INTO class_types (id, "gymId", name, "resultMetrics", loggable)
       VALUES ($1, $2, $3, $4, $5), ($6, $7, $8, $9, $10)`,
      [
        gymAClassTypeId,
        gymAId,
        'WOD',
        'none',
        true,
        gymBClassTypeId,
        gymBId,
        'WOD',
        'none',
        true,
      ],
    );

    // Create spaces
    await dataSource.query(
      `INSERT INTO spaces (id, "gymId", name, "baseCapacity")
       VALUES ($1, $2, $3, $4), ($5, $6, $7, $8)`,
      [
        gymASpaceId,
        gymAId,
        'Main Floor',
        20,
        gymBSpaceId,
        gymBId,
        'Main Floor',
        20,
      ],
    );
  }

  async function cleanupSharedData() {
    if (!dataSource) throw new Error('DataSource not initialized');
    const gymIds = [gymAId, gymBId];
    const userIds = [gymAOwnerId, gymACoachId, gymBOwnerId, ...extraUserIds];
    const classScope = `SELECT id FROM classes WHERE "gymId" = ANY($1)`;
    await dataSource.query(
      `DELETE FROM attendance WHERE "classId" IN (${classScope})`,
      [gymIds],
    );
    await dataSource.query(
      `DELETE FROM bookings WHERE "classId" IN (${classScope})`,
      [gymIds],
    );
    await dataSource.query(
      `DELETE FROM notifications WHERE "userId" = ANY($1)`,
      [userIds],
    );
    await dataSource.query(`DELETE FROM classes WHERE "gymId" = ANY($1)`, [
      gymIds,
    ]);
    await dataSource.query(
      `DELETE FROM gym_memberships WHERE "gymId" = ANY($1)`,
      [gymIds],
    );
    await dataSource.query(`DELETE FROM spaces WHERE "gymId" = ANY($1)`, [
      gymIds,
    ]);
    await dataSource.query(`DELETE FROM class_types WHERE "gymId" = ANY($1)`, [
      gymIds,
    ]);
    await dataSource.query(`DELETE FROM gym_staff WHERE "gymId" = ANY($1)`, [
      gymIds,
    ]);
    await dataSource.query(`DELETE FROM gyms WHERE id = ANY($1)`, [gymIds]);
    await dataSource.query(`DELETE FROM users WHERE id = ANY($1)`, [userIds]);
  }

  describe('POST /api/gyms/:gymId/classes/:classId/series/cancel-following', () => {
    it('should cancel from mid-series: earlier classes survive, later ones are soft-deleted', async () => {
      // Test fixture: create series via API, then cancel from mid-point
      const startDateObj = computeStartDate(1); // Monday
      const startDate = dateToString(startDateObj);
      const endDateObj = new Date(startDateObj);
      endDateObj.setUTCDate(endDateObj.getUTCDate() + 4 * 7); // 4 more weeks = 5 Mondays total
      const endDate = dateToString(endDateObj);

      // Create recurring series with computed dates
      const seriesRes = await request(app.getHttpServer())
        .post(`/api/gyms/${gymAId}/classes/recurring`)
        .set('Authorization', `Bearer ${gymAOwnerToken}`)
        .send({
          classTypeId: gymAClassTypeId,
          coachUserId: gymACoachId,
          spaceId: gymASpaceId,
          weekdays: [1], // Monday
          startDate,
          endDate,
          scheduledTime: '09:00',
          capacity: 20,
          duration: 60,
        })
        .expect(201);

      const { seriesId } = seriesRes.body;
      // Query DB for class IDs
      const classRows = await dataSource.query(
        `SELECT id FROM classes WHERE "seriesId" = $1 ORDER BY "scheduledDate" ASC`,
        [seriesId],
      );
      const classIds = classRows.map((c: any) => c.id);

      // Cancel from class 2 (mid-series)
      const response = await request(app.getHttpServer())
        .post(
          `/api/gyms/${gymAId}/classes/${classIds[2]}/series/cancel-following`,
        )
        .set('Authorization', `Bearer ${gymAOwnerToken}`)
        .expect(201);

      expect(response.body.cancelled).toBe(3);
      expect(response.body.skipped).toHaveLength(0);

      // Verify: classes 0,1 survive; 2,3,4 are deleted
      const survivingClasses = await dataSource.query(
        `SELECT id, "deletedAt" FROM classes WHERE id = ANY($1)`,
        [classIds.slice(0, 2)],
      );
      expect(survivingClasses).toHaveLength(2);
      expect(survivingClasses.every((c: any) => c.deletedAt === null)).toBe(
        true,
      );

      const deletedClasses = await dataSource.query(
        `SELECT id, "deletedAt" FROM classes WHERE id = ANY($1)`,
        [classIds.slice(2)],
      );
      expect(deletedClasses).toHaveLength(3);
      expect(deletedClasses.every((c: any) => c.deletedAt !== null)).toBe(true);
    });

    it('should send class_cancelled notifications to booked and waitlisted athletes', async () => {
      // Test fixture: own athletes, own series
      const bookedAthleteId = uuidv4();
      const waitlistedAthleteId = uuidv4();
      extraUserIds.push(bookedAthleteId, waitlistedAthleteId);
      const startDateObj = computeStartDate(2); // Tuesday
      const startDate = dateToString(startDateObj);
      const endDateObj = new Date(startDateObj);
      endDateObj.setUTCDate(endDateObj.getUTCDate() + 2 * 7); // 2 more weeks = 3 Tuesdays total
      const endDate = dateToString(endDateObj);

      // Create users with notification prefs
      const notifPrefs = {
        booking_confirmations: true,
        waitlist_updates: true,
        class_changes: true,
        class_reminders: true,
      };
      await dataSource.query(
        `INSERT INTO users (id, email, name, status, "notificationPreferences", "createdAt") VALUES
          ($1, $2, 'Booked', 'active', $3, NOW()),
          ($4, $5, 'Waitlisted', 'active', $3, NOW())`,
        [
          bookedAthleteId,
          `booked-${uuidv4()}@test.local`,
          JSON.stringify(notifPrefs),
          waitlistedAthleteId,
          `waitlisted-${uuidv4()}@test.local`,
        ],
      );

      // Add memberships
      await dataSource.query(
        `INSERT INTO gym_memberships (id, "gymId", "userId", status, "joinedAt")
         VALUES ($1, $2, $3, $4, NOW()), ($5, $6, $7, $8, NOW())`,
        [
          uuidv4(),
          gymAId,
          bookedAthleteId,
          'active',
          uuidv4(),
          gymAId,
          waitlistedAthleteId,
          'active',
        ],
      );

      // Create series
      const seriesRes = await request(app.getHttpServer())
        .post(`/api/gyms/${gymAId}/classes/recurring`)
        .set('Authorization', `Bearer ${gymAOwnerToken}`)
        .send({
          classTypeId: gymAClassTypeId,
          coachUserId: gymACoachId,
          spaceId: gymASpaceId,
          weekdays: [2],
          startDate,
          endDate,
          scheduledTime: '10:00',
          capacity: 20,
          duration: 60,
        })
        .expect(201);

      const { seriesId: happySeriesId } = seriesRes.body;
      const happyRows = await dataSource.query(
        `SELECT id FROM classes WHERE "seriesId" = $1 ORDER BY "scheduledDate" ASC`,
        [happySeriesId],
      );
      const classIds = happyRows.map((c: any) => c.id);

      // Create bookings
      await dataSource.query(
        `INSERT INTO bookings (id, "classId", "userId", status, "createdAt")
         VALUES ($1, $2, $3, $4, NOW()),
                 ($5, $6, $7, $8, NOW()),
                 ($9, $10, $11, $12, NOW())`,
        [
          uuidv4(),
          classIds[0],
          bookedAthleteId,
          'booked',
          uuidv4(),
          classIds[1],
          bookedAthleteId,
          'booked',
          uuidv4(),
          classIds[2],
          waitlistedAthleteId,
          'waitlisted',
        ],
      );

      // Cancel all 3
      await request(app.getHttpServer())
        .post(
          `/api/gyms/${gymAId}/classes/${classIds[0]}/series/cancel-following`,
        )
        .set('Authorization', `Bearer ${gymAOwnerToken}`)
        .expect(201);

      // Poll for notifications by class ID (isolate by our test's classes, not by time)
      const bookedNotifs = await pollNotificationsUntilCount(
        bookedAthleteId,
        'class_cancelled',
        2,
      );
      const bookedNotifClassIds = bookedNotifs
        .map((n: any) => (n.data || {}).classId)
        .sort();
      expect(bookedNotifClassIds).toEqual([classIds[0], classIds[1]].sort());

      const waitlistedNotifs = await pollNotificationsUntilCount(
        waitlistedAthleteId,
        'class_cancelled',
        1,
      );
      const waitlistedNotifClassIds = waitlistedNotifs.map(
        (n: any) => (n.data || {}).classId,
      );
      expect(waitlistedNotifClassIds).toEqual([classIds[2]]);
    });

    it('should skip a non-published class with reason not_published', async () => {
      // Test fixture: mix published + non-published. Exactly two Wednesdays, whatever
      // weekday the suite runs on: the start is itself a Wednesday and the end is a week on.
      const startDateObj = computeStartDate(3); // Wednesday
      const startDate = dateToString(startDateObj);
      const endDateObj = new Date(startDateObj);
      endDateObj.setUTCDate(endDateObj.getUTCDate() + 7);

      // Create a series
      const seriesRes = await request(app.getHttpServer())
        .post(`/api/gyms/${gymAId}/classes/recurring`)
        .set('Authorization', `Bearer ${gymAOwnerToken}`)
        .send({
          classTypeId: gymAClassTypeId,
          coachUserId: gymACoachId,
          spaceId: gymASpaceId,
          weekdays: [3],
          startDate,
          endDate: dateToString(endDateObj),
          scheduledTime: '11:00',
          capacity: 20,
          duration: 60,
        })
        .expect(201);

      const { seriesId } = seriesRes.body;
      // Query DB for class IDs
      const notPubRows = await dataSource.query(
        `SELECT id FROM classes WHERE "seriesId" = $1 ORDER BY "scheduledDate" ASC`,
        [seriesId],
      );
      const classIds = notPubRows.map((c: any) => c.id);

      // Update second class to in_progress
      await dataSource.query(`UPDATE classes SET state = $1 WHERE id = $2`, [
        'in_progress',
        classIds[1],
      ]);

      // Cancel from first class
      const response = await request(app.getHttpServer())
        .post(
          `/api/gyms/${gymAId}/classes/${classIds[0]}/series/cancel-following`,
        )
        .set('Authorization', `Bearer ${gymAOwnerToken}`)
        .expect(201);

      expect(response.body.cancelled).toBe(1);
      expect(response.body.skipped).toHaveLength(1);
      expect(response.body.skipped[0]).toMatchObject({
        classId: classIds[1],
        reason: 'not_published',
      });
      const [skippedRow] = await dataSource.query(
        `SELECT "scheduledDate"::text AS d FROM classes WHERE id = $1`,
        [classIds[1]],
      );
      expect(response.body.skipped[0].scheduledDate).toBe(skippedRow.d);

      // Verify DB state
      const publishedClass = await dataSource.query(
        `SELECT "deletedAt" FROM classes WHERE id = $1`,
        [classIds[0]],
      );
      expect(publishedClass[0].deletedAt).not.toBeNull();

      const skippedClass = await dataSource.query(
        `SELECT "deletedAt" FROM classes WHERE id = $1`,
        [classIds[1]],
      );
      expect(skippedClass[0].deletedAt).toBeNull();
    });

    it('should return 403 when a coach (non-owner) attempts to cancel', async () => {
      const startDate = futureDateString();

      const seriesRes = await request(app.getHttpServer())
        .post(`/api/gyms/${gymAId}/classes/recurring`)
        .set('Authorization', `Bearer ${gymAOwnerToken}`)
        .send({
          classTypeId: gymAClassTypeId,
          coachUserId: gymACoachId,
          spaceId: gymASpaceId,
          weekdays: [4],
          startDate,
          endDate: futureDateString(1),
          scheduledTime: '12:00',
          capacity: 20,
          duration: 60,
        })
        .expect(201);

      const { seriesId: coachSeriesId } = seriesRes.body;
      const coachRows = await dataSource.query(
        `SELECT id FROM classes WHERE "seriesId" = $1 ORDER BY "scheduledDate" ASC LIMIT 1`,
        [coachSeriesId],
      );
      const classId = coachRows[0].id;

      // Before
      const beforeDelete = await dataSource.query(
        `SELECT "deletedAt" FROM classes WHERE id = $1`,
        [classId],
      );
      expect(beforeDelete[0].deletedAt).toBeNull();

      // Coach tries to cancel
      const coachToken = generateTestToken({
        id: gymACoachId,
        email: `coach-${uuidv4()}@test.local`,
        gymId: gymAId,
        role: 'coach',
      });

      await request(app.getHttpServer())
        .post(`/api/gyms/${gymAId}/classes/${classId}/series/cancel-following`)
        .set('Authorization', `Bearer ${coachToken}`)
        .expect(403);

      // After: class unchanged
      const afterDelete = await dataSource.query(
        `SELECT "deletedAt" FROM classes WHERE id = $1`,
        [classId],
      );
      expect(afterDelete[0].deletedAt).toBeNull();
    });

    it('should return 400 when anchor is a single class (not part of a series)', async () => {
      // Create single class (not via recurring)
      const singleClassId = uuidv4();
      await dataSource.query(
        `INSERT INTO classes (id, "gymId", "classTypeId", "coachUserId", "spaceId", "scheduledDate", "scheduledTime", capacity, duration, loggable, state, "startsAt", "createdAt", "lastModifiedAt")
         VALUES ($1, $2, $3, $4, $5, $6, $7, $8, $9, $10, $11, ($6::date::text || ' ' || $7::time::text)::timestamp AT TIME ZONE 'Europe/Lisbon', NOW(), NOW())`,
        [
          singleClassId,
          gymAId,
          gymAClassTypeId,
          gymACoachId,
          gymASpaceId,
          futureDateString(),
          '13:00',
          20,
          60,
          true,
          'published',
        ],
      );

      await request(app.getHttpServer())
        .post(
          `/api/gyms/${gymAId}/classes/${singleClassId}/series/cancel-following`,
        )
        .set('Authorization', `Bearer ${gymAOwnerToken}`)
        .expect(400);
    });

    it('should return 404 when attempting to cancel a non-existent class in the gym', async () => {
      const fakeClassId = uuidv4();

      await request(app.getHttpServer())
        .post(
          `/api/gyms/${gymAId}/classes/${fakeClassId}/series/cancel-following`,
        )
        .set('Authorization', `Bearer ${gymAOwnerToken}`)
        .expect(404);
    });

    describe('Tenant isolation', () => {
      it('should return 404 when gym B owner tries to cancel gym A series using gym A classId', async () => {
        const startDate = futureDateString();

        const seriesRes = await request(app.getHttpServer())
          .post(`/api/gyms/${gymAId}/classes/recurring`)
          .set('Authorization', `Bearer ${gymAOwnerToken}`)
          .send({
            classTypeId: gymAClassTypeId,
            coachUserId: gymACoachId,
            spaceId: gymASpaceId,
            weekdays: [5],
            startDate,
            endDate: futureDateString(1),
            scheduledTime: '14:00',
            capacity: 20,
            duration: 60,
          })
          .expect(201);

        const { seriesId: tenant404SeriesId } = seriesRes.body;
        const tenant404Rows = await dataSource.query(
          `SELECT id FROM classes WHERE "seriesId" = $1 ORDER BY "scheduledDate" ASC LIMIT 1`,
          [tenant404SeriesId],
        );
        const gymAClassId = tenant404Rows[0].id;

        // Gym B owner tries to access via gym B route
        await request(app.getHttpServer())
          .post(
            `/api/gyms/${gymBId}/classes/${gymAClassId}/series/cancel-following`,
          )
          .set('Authorization', `Bearer ${gymBOwnerToken}`)
          .expect(404);

        // Verify gym A classes unchanged
        const allClasses = await dataSource.query(
          `SELECT "deletedAt" FROM classes WHERE "seriesId" = $1`,
          [seriesRes.body.seriesId],
        );
        expect(allClasses.every((c: any) => c.deletedAt === null)).toBe(true);
      });

      it('should not cross-cancel when series shares seriesId across gyms (Mutation test 6a)', async () => {
        const startDate = futureDateString();
        const sharedSeriesId = uuidv4();

        // Create series in gym A
        const gymARes = await request(app.getHttpServer())
          .post(`/api/gyms/${gymAId}/classes/recurring`)
          .set('Authorization', `Bearer ${gymAOwnerToken}`)
          .send({
            classTypeId: gymAClassTypeId,
            coachUserId: gymACoachId,
            spaceId: gymASpaceId,
            weekdays: [6],
            startDate,
            endDate: futureDateString(1),
            scheduledTime: '15:00',
            capacity: 20,
            duration: 60,
          })
          .expect(201);

        const gymASeriesId = gymARes.body.seriesId;
        // Query DB for class IDs
        const gymARows = await dataSource.query(
          `SELECT id FROM classes WHERE "seriesId" = $1 ORDER BY "scheduledDate" ASC`,
          [gymASeriesId],
        );
        const gymAClassIds = gymARows.map((c: any) => c.id);

        // Insert a gym B class with SAME seriesId (simulate the cross-gym scenario)
        const gymBClassId = uuidv4();
        const gymBClassDate = futureDateString(2);
        await dataSource.query(
          `INSERT INTO classes (id, "gymId", "classTypeId", "coachUserId", "spaceId", "scheduledDate", "scheduledTime", capacity, duration, loggable, state, "seriesId", "startsAt", "createdAt", "lastModifiedAt")
           VALUES ($1, $2, $3, $4, $5, $6, $7, $8, $9, $10, $11, $12, ($6::date::text || ' ' || $7::time::text)::timestamp AT TIME ZONE 'Europe/Lisbon', NOW(), NOW())`,
          [
            gymBClassId,
            gymBId,
            gymBClassTypeId,
            gymBOwnerId,
            gymBSpaceId,
            gymBClassDate,
            '15:00',
            20,
            60,
            true,
            'published',
            gymASeriesId, // SAME seriesId
          ],
        );

        // Gym A owner cancels: should NOT affect gym B class
        const cancelRes = await request(app.getHttpServer())
          .post(
            `/api/gyms/${gymAId}/classes/${gymAClassIds[0]}/series/cancel-following`,
          )
          .set('Authorization', `Bearer ${gymAOwnerToken}`)
          .expect(201);

        // Assert response: cancelled count equals gym A classes, skipped is empty
        expect(cancelRes.body.cancelled).toBe(gymAClassIds.length);
        expect(cancelRes.body.skipped).toEqual([]);

        // Verify gym A classes deleted
        const gymADeleted = await dataSource.query(
          `SELECT COUNT(*) FROM classes WHERE "seriesId" = $1 AND "gymId" = $2 AND "deletedAt" IS NOT NULL`,
          [gymASeriesId, gymAId],
        );
        expect(parseInt(gymADeleted[0].count, 10)).toBe(gymAClassIds.length);

        // Verify gym B class UNCHANGED
        const gymBClass = await dataSource.query(
          `SELECT "deletedAt" FROM classes WHERE id = $1`,
          [gymBClassId],
        );
        expect(gymBClass[0].deletedAt).toBeNull();
      });
    });

    describe('Re-run', () => {
      async function createWeeklySeries(weeks: number, time: string) {
        const startDateObj = computeStartDate(2); // Tuesday
        const endDateObj = new Date(startDateObj);
        endDateObj.setUTCDate(endDateObj.getUTCDate() + (weeks - 1) * 7);
        const res = await request(app.getHttpServer())
          .post(`/api/gyms/${gymAId}/classes/recurring`)
          .set('Authorization', `Bearer ${gymAOwnerToken}`)
          .send({
            classTypeId: gymAClassTypeId,
            coachUserId: gymACoachId,
            spaceId: gymASpaceId,
            weekdays: [2],
            startDate: dateToString(startDateObj),
            endDate: dateToString(endDateObj),
            scheduledTime: time,
            capacity: 20,
            duration: 60,
          })
          .expect(201);
        const rows = await dataSource!.query(
          `SELECT id FROM classes WHERE "seriesId" = $1 ORDER BY "scheduledDate" ASC`,
          [res.body.seriesId],
        );
        const classIds: string[] = rows.map((c: any) => c.id);
        expect(classIds).toHaveLength(weeks);
        return classIds;
      }

      const cancelFollowing = (classId: string) =>
        request(app.getHttpServer())
          .post(
            `/api/gyms/${gymAId}/classes/${classId}/series/cancel-following`,
          )
          .set('Authorization', `Bearer ${gymAOwnerToken}`);

      const deletedFlags = async (classIds: string[]) =>
        (
          await dataSource!.query(
            `SELECT id, "deletedAt" FROM classes WHERE id = ANY($1)`,
            [classIds],
          )
        ).map((c: any) => c.deletedAt !== null);

      it('should cancel only the first class when re-run from the first class after cancelling from the second', async () => {
        const classIds = await createWeeklySeries(3, '16:00');

        const res1 = await cancelFollowing(classIds[1]).expect(201);
        expect(res1.body.cancelled).toBe(2);
        expect(res1.body.skipped).toEqual([]);

        const res2 = await cancelFollowing(classIds[0]).expect(201);
        expect(res2.body.cancelled).toBe(1);
        expect(res2.body.skipped).toEqual([]);

        expect(await deletedFlags(classIds)).toEqual([true, true, true]);
      });

      it('should return 404 when cancelling again from an already-deleted class', async () => {
        const classIds = await createWeeklySeries(3, '16:30');

        await cancelFollowing(classIds[0]).expect(201);
        await cancelFollowing(classIds[0]).expect(404);
        await cancelFollowing(classIds[2]).expect(404);
      });

      it('should return 404 and leave DB state unchanged when the anchor is already deleted and nothing is left', async () => {
        const classIds = await createWeeklySeries(2, '17:00');

        await cancelFollowing(classIds[1]).expect(201);
        const before = await dataSource!.query(
          `SELECT id, "deletedAt" FROM classes WHERE id = ANY($1) ORDER BY id`,
          [classIds],
        );

        await cancelFollowing(classIds[1]).expect(404);

        const after = await dataSource!.query(
          `SELECT id, "deletedAt" FROM classes WHERE id = ANY($1) ORDER BY id`,
          [classIds],
        );
        expect(after).toEqual(before);
        expect(await deletedFlags([classIds[0]])).toEqual([false]);
      });
    });
  });

  describe('PATCH /api/gyms/:gymId/classes/:classId/series/following', () => {
    const notifPrefs = {
      booking_confirmations: true,
      waitlist_updates: true,
      class_changes: true,
      class_reminders: true,
    };

    // Creates a weekly series in gym A (3 occurrences) and reads its classes by seriesId.
    async function createSeries(weekday: number, time: string) {
      const startDateObj = computeStartDate(weekday);
      const endDateObj = new Date(startDateObj);
      endDateObj.setUTCDate(endDateObj.getUTCDate() + 2 * 7);
      const res = await request(app.getHttpServer())
        .post(`/api/gyms/${gymAId}/classes/recurring`)
        .set('Authorization', `Bearer ${gymAOwnerToken}`)
        .send({
          classTypeId: gymAClassTypeId,
          coachUserId: gymACoachId,
          spaceId: gymASpaceId,
          weekdays: [weekday],
          startDate: dateToString(startDateObj),
          endDate: dateToString(endDateObj),
          scheduledTime: time,
          capacity: 20,
          duration: 60,
        })
        .expect(201);
      const { seriesId } = res.body;
      const rows = await dataSource.query(
        `SELECT id, "scheduledDate"::text AS date FROM classes WHERE "seriesId" = $1 ORDER BY "scheduledDate" ASC`,
        [seriesId],
      );
      expect(rows).toHaveLength(3);
      return {
        seriesId,
        classIds: rows.map((r: any) => r.id) as string[],
        dates: rows.map((r: any) => r.date) as string[],
      };
    }

    // Every column of every row, so "untouched" means untouched.
    async function snapshot(classIds: string[]) {
      return dataSource.query(
        `SELECT * FROM classes WHERE id = ANY($1) ORDER BY "scheduledDate" ASC, id ASC`,
        [classIds],
      );
    }

    async function createAthlete(bookedClassIds: string[], bookings = 1) {
      const userId = uuidv4();
      extraUserIds.push(userId);
      await dataSource.query(
        `INSERT INTO users (id, email, name, status, "notificationPreferences", "createdAt")
         VALUES ($1, $2, 'Series Athlete', 'active', $3, NOW())`,
        [userId, `athlete-${uuidv4()}@test.local`, JSON.stringify(notifPrefs)],
      );
      await dataSource.query(
        `INSERT INTO gym_memberships (id, "gymId", "userId", status, "joinedAt")
         VALUES ($1, $2, $3, 'active', NOW())`,
        [uuidv4(), gymAId, userId],
      );
      for (const classId of bookedClassIds) {
        for (let i = 0; i < bookings; i++) {
          await dataSource.query(
            `INSERT INTO bookings (id, "classId", "userId", status, "createdAt")
             VALUES ($1, $2, $3, 'booked', NOW())`,
            [uuidv4(), classId, userId],
          );
        }
      }
      return userId;
    }

    async function createCoach() {
      const coachId = uuidv4();
      extraUserIds.push(coachId);
      await dataSource.query(
        `INSERT INTO users (id, email, name, status, "notificationPreferences", "createdAt")
         VALUES ($1, $2, 'Another Coach', 'active', '{}', NOW())`,
        [coachId, `anothercoach-${uuidv4()}@test.local`],
      );
      await dataSource.query(
        `INSERT INTO gym_staff (id, "gymId", "userId", role, status) VALUES ($1, $2, $3, 'coach', 'active')`,
        [uuidv4(), gymAId, coachId],
      );
      return coachId;
    }

    async function classChangedIds(
      userId: string,
      classIds: string[],
      expectedCount: number,
      timeoutMs = 5000,
    ) {
      const notifs = await pollNotificationsUntilCount(
        userId,
        'class_changed',
        expectedCount,
        timeoutMs,
      );
      return notifs
        .map((n: any) => (n.data || {}).classId as string)
        .filter((id) => classIds.includes(id))
        .sort();
    }

    function patchFollowing(
      classId: string,
      body: object,
      token = gymAOwnerToken,
    ) {
      return request(app.getHttpServer())
        .patch(`/api/gyms/${gymAId}/classes/${classId}/series/following`)
        .set('Authorization', `Bearer ${token}`)
        .send(body);
    }

    it('edit cascade updates every following class', async () => {
      const { classIds } = await createSeries(0, '09:15');

      const response = await patchFollowing(classIds[0], {
        capacity: 25,
      }).expect(200);

      expect(response.body.updated).toBe(3);
      expect(response.body.skipped).toEqual([]);
      const rows = await snapshot(classIds);
      expect(rows.map((r: any) => r.capacity)).toEqual([25, 25, 25]);
    });

    it('time cascade recomputes startsAt per class and resets reminderSentAt', async () => {
      const { classIds } = await createSeries(1, '10:00');
      await dataSource.query(
        `UPDATE classes SET "reminderSentAt" = NOW() WHERE id = ANY($1)`,
        [classIds],
      );

      const response = await patchFollowing(classIds[1], {
        scheduledTime: '14:00',
      }).expect(200);

      expect(response.body.updated).toBe(2);
      expect(response.body.skipped).toHaveLength(0);

      const updated = await dataSource.query(
        `SELECT "startsAt"::text as startsat, "reminderSentAt" FROM classes WHERE id = ANY($1) ORDER BY "scheduledDate" ASC`,
        [classIds],
      );
      expect(updated[0].startsat).toContain('10:00');
      expect(updated[0].reminderSentAt).not.toBeNull();
      for (let i = 1; i < 3; i++) {
        expect(updated[i].startsat).toContain('14:00');
        expect(updated[i].reminderSentAt).toBeNull();
      }
    });

    it('time change from the first class is applied to the whole cascade', async () => {
      const { classIds } = await createSeries(2, '11:45');

      const response = await patchFollowing(classIds[0], {
        scheduledTime: '15:00',
      }).expect(200);

      expect(response.body.updated).toBe(3);
      const rows = await dataSource.query(
        `SELECT "scheduledTime"::text as time FROM classes WHERE id = ANY($1) ORDER BY "scheduledDate" ASC`,
        [classIds],
      );
      expect(rows.map((r: any) => r.time.slice(0, 5))).toEqual([
        '15:00',
        '15:00',
        '15:00',
      ]);
    });

    it('a hand-moved occurrence keeps its time under a coach-only cascade', async () => {
      const { classIds } = await createSeries(3, '12:00');
      await dataSource.query(
        `UPDATE classes SET "scheduledTime" = '18:00', "lastModifiedAt" = NOW() WHERE id = $1`,
        [classIds[1]],
      );
      const newCoachId = await createCoach();

      const response = await patchFollowing(classIds[0], {
        coachUserId: newCoachId,
      }).expect(200);

      expect(response.body.updated).toBe(3);
      const rows = await dataSource.query(
        `SELECT "scheduledTime"::text as time, "coachUserId" FROM classes WHERE id = ANY($1) ORDER BY "scheduledDate" ASC`,
        [classIds],
      );
      expect(rows.map((r: any) => r.time.slice(0, 5))).toEqual([
        '12:00',
        '18:00',
        '12:00',
      ]);
      expect(rows.every((r: any) => r.coachUserId === newCoachId)).toBe(true);
    });

    it('coach-only cascade from the second class leaves the first class untouched', async () => {
      const { classIds } = await createSeries(5, '07:30');
      const newCoachId = await createCoach();
      const [firstBefore] = await snapshot([classIds[0]]);

      const response = await patchFollowing(classIds[1], {
        coachUserId: newCoachId,
      }).expect(200);

      expect(response.body.updated).toBe(2);
      const [firstAfter] = await snapshot([classIds[0]]);
      expect(firstAfter).toEqual(firstBefore);
      const rows = await snapshot(classIds);
      expect(rows.map((r: any) => r.coachUserId)).toEqual([
        gymACoachId,
        newCoachId,
        newCoachId,
      ]);
    });

    it('capacity below the booked count skips that class and leaves every column of it untouched', async () => {
      const { classIds } = await createSeries(4, '13:00');
      await createAthlete([classIds[1]], 15);
      const [skippedBefore] = await snapshot([classIds[1]]);

      const response = await patchFollowing(classIds[0], {
        capacity: 10,
      }).expect(200);

      expect(response.body.updated).toBe(2);
      expect(response.body.skipped).toEqual([
        expect.objectContaining({
          classId: classIds[1],
          reason: 'capacity_below_booked',
        }),
      ]);
      const [skippedAfter] = await snapshot([classIds[1]]);
      expect(skippedAfter).toEqual(skippedBefore);
      const rows = await snapshot(classIds);
      expect(rows.map((r: any) => r.capacity)).toEqual([10, 20, 10]);
    });

    describe('class.modified notifications', () => {
      it('a time cascade notifies a booked athlete once per affected class', async () => {
        const { classIds } = await createSeries(6, '08:00');
        const athleteId = await createAthlete(classIds);

        await patchFollowing(classIds[0], { scheduledTime: '09:00' }).expect(
          200,
        );

        expect(await classChangedIds(athleteId, classIds, 3)).toEqual(
          [...classIds].sort(),
        );
      });

      it('a space cascade notifies a booked athlete once per affected class', async () => {
        const { classIds } = await createSeries(0, '19:00');
        const athleteId = await createAthlete(classIds);
        const otherSpaceId = uuidv4();
        await dataSource.query(
          `INSERT INTO spaces (id, "gymId", name, "baseCapacity") VALUES ($1, $2, 'Annex', 20)`,
          [otherSpaceId, gymAId],
        );

        await patchFollowing(classIds[1], { spaceId: otherSpaceId }).expect(
          200,
        );

        const rows = await snapshot(classIds);
        expect(rows.map((r: any) => r.spaceId)).toEqual([
          gymASpaceId,
          otherSpaceId,
          otherSpaceId,
        ]);

        expect(await classChangedIds(athleteId, classIds, 2)).toEqual(
          [classIds[1], classIds[2]].sort(),
        );
      });

      it('a coach-only cascade sends no class_changed notification', async () => {
        const { classIds } = await createSeries(1, '20:00');
        const athleteId = await createAthlete(classIds);
        const newCoachId = await createCoach();

        const response = await patchFollowing(classIds[0], {
          coachUserId: newCoachId,
        }).expect(200);
        expect(response.body.updated).toBe(3);

        expect(await classChangedIds(athleteId, classIds, 1, 1500)).toEqual([]);
      });
    });

    it('should return 403 when a coach (non-owner) attempts to edit', async () => {
      const { classIds } = await createSeries(2, '14:00');
      const coachToken = generateTestToken({
        id: gymACoachId,
        email: `coach-a-${uuidv4()}@test.local`,
        gymId: gymAId,
        role: 'coach',
      });

      await patchFollowing(
        classIds[0],
        { scheduledTime: '15:00' },
        coachToken,
      ).expect(403);
    });

    it('empty body returns 400', async () => {
      const { classIds } = await createSeries(3, '15:00');

      await patchFollowing(classIds[0], {}).expect(400);
    });

    it('TENANT: gym B owner using gym A classId gets 404 and nothing in the series changes', async () => {
      const { classIds } = await createSeries(4, '10:30');
      const before = await snapshot(classIds);

      await request(app.getHttpServer())
        .patch(`/api/gyms/${gymBId}/classes/${classIds[0]}/series/following`)
        .set('Authorization', `Bearer ${gymBOwnerToken}`)
        .send({ scheduledTime: '12:00' })
        .expect(404);

      expect(await snapshot(classIds)).toEqual(before);
    });

    it('TENANT: shared seriesId across gyms - gym A edit does not affect gym B class', async () => {
      const { seriesId, classIds, dates } = await createSeries(5, '11:00');

      // A gym B class sharing the seriesId, on the second occurrence's date, so it is
      // inside the "following" window and only the gymId filter keeps it out.
      const gymBClassId = uuidv4();
      await dataSource.query(
        `INSERT INTO classes (id, "gymId", "classTypeId", "coachUserId", "spaceId", "scheduledDate", "scheduledTime", capacity, duration, loggable, state, "seriesId", "startsAt", "createdAt", "lastModifiedAt")
         VALUES ($1, $2, $3, $4, $5, $6, $7, 20, 60, true, 'published', $8, ($6::date::text || ' ' || $7::time::text)::timestamp AT TIME ZONE 'Europe/Lisbon', NOW(), NOW())`,
        [
          gymBClassId,
          gymBId,
          gymBClassTypeId,
          gymBOwnerId,
          gymBSpaceId,
          dates[1],
          '11:00',
          seriesId,
        ],
      );
      const [gymBBefore] = await snapshot([gymBClassId]);

      const response = await patchFollowing(classIds[0], {
        scheduledTime: '16:00',
      }).expect(200);

      expect(response.body.skipped).toEqual([]);
      expect(response.body.updated).toBe(classIds.length);
      const [gymBAfter] = await snapshot([gymBClassId]);
      expect(gymBAfter).toEqual(gymBBefore);
      const gymARows = await dataSource.query(
        `SELECT "scheduledTime"::text as time FROM classes WHERE id = ANY($1)`,
        [classIds],
      );
      expect(gymARows.every((r: any) => r.time.startsWith('16:00'))).toBe(true);
    });

    describe('single-class PATCH /api/gyms/:gymId/classes/:classId persists relation edits', () => {
      function patchOne(classId: string, body: object) {
        return request(app.getHttpServer())
          .patch(`/api/gyms/${gymAId}/classes/${classId}`)
          .set('Authorization', `Bearer ${gymAOwnerToken}`)
          .send(body);
      }

      it('coach, space and class type changes are persisted and named in the response', async () => {
        const { classIds, dates } = await createSeries(2, '06:45');
        const newCoachId = await createCoach();
        const newSpaceId = uuidv4();
        const newClassTypeId = uuidv4();
        await dataSource.query(
          `INSERT INTO spaces (id, "gymId", name, "baseCapacity") VALUES ($1, $2, 'Single Annex', 20)`,
          [newSpaceId, gymAId],
        );
        await dataSource.query(
          `INSERT INTO class_types (id, "gymId", name, "resultMetrics", loggable) VALUES ($1, $2, 'Single Yoga', 'none', true)`,
          [newClassTypeId, gymAId],
        );

        const res = await patchOne(classIds[0], {
          coachUserId: newCoachId,
          spaceId: newSpaceId,
          classTypeId: newClassTypeId,
        }).expect(200);

        expect(res.body.coachName).toBe('Another Coach');
        expect(res.body.spaceName).toBe('Single Annex');
        expect(res.body.classTypeName).toBe('Single Yoga');
        expect(res.body.scheduledDate).toBe(dates[0]);
        expect(res.body.scheduledTime).toMatch(/^06:45/);
        const [row] = await snapshot([classIds[0]]);
        expect(row.coachUserId).toBe(newCoachId);
        expect(row.spaceId).toBe(newSpaceId);
        expect(row.classTypeId).toBe(newClassTypeId);
        const [sibling] = await snapshot([classIds[1]]);
        expect(sibling.coachUserId).toBe(gymACoachId);
      });

      it('a time-only change does not clobber coach, space or class type', async () => {
        const { classIds } = await createSeries(3, '06:00');

        const res = await patchOne(classIds[0], {
          scheduledTime: '06:30',
        }).expect(200);

        expect(res.body.scheduledTime).toBe('06:30');
        expect(res.body.coachName).toBe('Gym A Coach');
        expect(res.body.spaceName).toBe('Main Floor');
        expect(res.body.classTypeName).toBe('WOD');
        const [row] = await snapshot([classIds[0]]);
        expect(row.coachUserId).toBe(gymACoachId);
        expect(row.spaceId).toBe(gymASpaceId);
        expect(row.classTypeId).toBe(gymAClassTypeId);
      });
    });
  });
});
