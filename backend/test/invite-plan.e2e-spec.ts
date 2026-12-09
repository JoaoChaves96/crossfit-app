import { Test, TestingModule } from '@nestjs/testing';
import { INestApplication, ValidationPipe } from '@nestjs/common';
import request from 'supertest';
import { DataSource } from 'typeorm';
import { v4 as uuidv4 } from 'uuid';
import { AppModule } from '../src/app.module';
import { generateTestToken } from './helpers/jwt.helper';
import { listenOnEphemeralPort } from './helpers/listen';

/**
 * Plan chosen at invite time: owner-only, validated against the gym, activated
 * when the athlete accepts.
 */
describe('Invite with a membership plan (e2e)', () => {
  let app: INestApplication;
  let dataSource: DataSource;

  const gymId = uuidv4();
  const otherGymId = uuidv4();
  const ownerId = uuidv4();
  const otherOwnerId = uuidv4();
  const coachId = uuidv4();
  const athleteId = uuidv4();
  const athleteEmail = `invite-plan-${uuidv4()}@test.local`;
  const planId = uuidv4();
  const otherGymPlanId = uuidv4();

  const token = (id: string, role: string, gym = gymId) =>
    generateTestToken({ id, email: `${id}@test.local`, gymId: gym, role });
  const ownerToken = token(ownerId, 'owner');
  const coachToken = token(coachId, 'coach');
  const athleteToken = generateTestToken({
    id: athleteId,
    email: athleteEmail,
    gymId,
    role: 'athlete',
  });

  beforeAll(async () => {
    const moduleFixture: TestingModule = await Test.createTestingModule({
      imports: [AppModule],
    }).compile();
    app = moduleFixture.createNestApplication();
    app.useGlobalPipes(new ValidationPipe({ whitelist: true }));
    await listenOnEphemeralPort(app);
    dataSource = moduleFixture.get(DataSource);

    for (const [id, email] of [
      [ownerId, `${ownerId}@test.local`],
      [otherOwnerId, `${otherOwnerId}@test.local`],
      [coachId, `${coachId}@test.local`],
      [athleteId, athleteEmail],
    ]) {
      await dataSource.query(
        `INSERT INTO users (id, email, name, status, "createdAt") VALUES ($1, $2, 'T', 'active', NOW())`,
        [id, email],
      );
    }
    for (const [g, o] of [
      [gymId, ownerId],
      [otherGymId, otherOwnerId],
    ]) {
      await dataSource.query(
        `INSERT INTO gyms (id, name, description, location, "ownerUserId", status, "createdAt", "lastModifiedAt")
         VALUES ($1, 'Invite Plan Gym', 'd', 'Lisbon', $2, 'active', NOW(), NOW())`,
        [g, o],
      );
      await dataSource.query(
        `INSERT INTO gym_staff (id, "gymId", "userId", role, status, "assignedAt") VALUES ($1, $2, $3, 'owner', 'active', NOW())`,
        [uuidv4(), g, o],
      );
    }
    await dataSource.query(
      `INSERT INTO gym_staff (id, "gymId", "userId", role, status, "assignedAt") VALUES ($1, $2, $3, 'coach', 'active', NOW())`,
      [uuidv4(), gymId, coachId],
    );
    for (const [p, g] of [
      [planId, gymId],
      [otherGymPlanId, otherGymId],
    ]) {
      await dataSource.query(
        `INSERT INTO membership_plans (id, "gymId", name, pricing, "billingCycle", "classTypes", status)
         VALUES ($1, $2, 'Unlimited', 99, 'monthly', '{}', 'active')`,
        [p, g],
      );
    }
  }, 30000);

  afterAll(async () => {
    if (dataSource?.isInitialized) {
      const gyms = [gymId, otherGymId];
      await dataSource.query(
        'DELETE FROM athlete_membership_plans WHERE "membershipPlanId" IN (SELECT id FROM membership_plans WHERE "gymId" = ANY($1))',
        [gyms],
      );
      await dataSource.query('DELETE FROM invites WHERE "gymId" = ANY($1)', [
        gyms,
      ]);
      await dataSource.query(
        'DELETE FROM gym_memberships WHERE "gymId" = ANY($1)',
        [gyms],
      );
      await dataSource.query(
        'DELETE FROM membership_plans WHERE "gymId" = ANY($1)',
        [gyms],
      );
      await dataSource.query('DELETE FROM gym_staff WHERE "gymId" = ANY($1)', [
        gyms,
      ]);
      await dataSource.query('DELETE FROM gyms WHERE id = ANY($1)', [gyms]);
      await dataSource.query('DELETE FROM users WHERE id = ANY($1)', [
        [ownerId, otherOwnerId, coachId, athleteId],
      ]);
    }
    await app?.close();
  }, 30000);

  const invite = (bearer: string, body: Record<string, unknown>) =>
    request(app.getHttpServer())
      .post(`/api/gyms/${gymId}/invites`)
      .set('Authorization', `Bearer ${bearer}`)
      .send(body);

  it('403s a coach who sends membershipPlanId, and writes no invite', async () => {
    await invite(coachToken, {
      inviteeEmail: athleteEmail,
      membershipPlanId: planId,
    }).expect(403);
    const rows = await dataSource.query(
      'SELECT 1 FROM invites WHERE "gymId" = $1',
      [gymId],
    );
    expect(rows).toHaveLength(0);
  });

  it('404s a plan that belongs to another gym', async () => {
    await invite(ownerToken, {
      inviteeEmail: athleteEmail,
      membershipPlanId: otherGymPlanId,
    }).expect(404);
  });

  it('owner invites with a plan; accepting activates it', async () => {
    const created = await invite(ownerToken, {
      inviteeEmail: athleteEmail,
      membershipPlanId: planId,
    }).expect(201);

    const listed = await request(app.getHttpServer())
      .get(`/api/gyms/${gymId}/invites`)
      .set('Authorization', `Bearer ${ownerToken}`)
      .expect(200);
    expect(listed.body[0]).toMatchObject({
      inviteToken: created.body.inviteToken,
      membershipPlanName: 'Unlimited',
    });

    await request(app.getHttpServer())
      .post(`/api/invites/${created.body.inviteToken}/accept`)
      .set('Authorization', `Bearer ${athleteToken}`)
      .expect(200);

    const plans = await dataSource.query(
      `SELECT amp."membershipPlanId", amp.status, amp."autoRoll" FROM athlete_membership_plans amp
       JOIN gym_memberships gm ON gm.id = amp."gymMembershipId"
       WHERE gm."userId" = $1 AND gm."gymId" = $2`,
      [athleteId, gymId],
    );
    expect(plans).toEqual([
      { membershipPlanId: planId, status: 'active', autoRoll: false },
    ]);
  });
});
