import { Test, TestingModule } from '@nestjs/testing';
import { INestApplication, ValidationPipe } from '@nestjs/common';
import request from 'supertest';
import { DataSource } from 'typeorm';
import { v4 as uuidv4 } from 'uuid';
import { AppModule } from '../src/app.module';
import { MembershipRenewalScheduler } from '../src/domain/athlete-membership-plan/membership-renewal.scheduler';
import { addCycle } from '../src/domain/athlete-membership-plan/billing-cycle';
import { MembershipPaymentEntity } from '../src/domain/membership-payment/entities/membership-payment.entity';
import { generateTestToken } from './helpers/jwt.helper';
import { listenOnEphemeralPort } from './helpers/listen';

/**
 * Payment tracking (e2e): mark paid, batch, void, history and the monthly
 * list, against a real database. The unit specs mock the database, so this is
 * the first proof of the SQL: the idempotent insert under concurrency, the
 * all-or-nothing batch, the one-active-row index and the gym-local month
 * boundaries.
 *
 * Tenant note: GymOwnershipGuard compares the token's gymId to the route and
 * RolesGuard asks the database whether the caller owns the route gym. Both are
 * exercised: a token for the other gym, and a token whose gymId claim is
 * forged to the route gym (so only the database check can refuse it).
 */

const DAY = 24 * 60 * 60 * 1000;
const PRICE = 4500;

interface Seeded {
  userId: string;
  membershipId: string;
  planRowId: string | null;
}

interface PlanRow {
  id: string;
  status: string;
  expiresAt: Date | null;
  autoRoll: boolean;
  autoRollCount: number;
}

describe('Membership payments (e2e)', () => {
  let app: INestApplication;
  let dataSource: DataSource;
  let scheduler: MembershipRenewalScheduler;

  // Gym A (Pacific/Auckland) and gym B (Europe/Lisbon): the tenant pair.
  const gymA = uuidv4();
  const gymB = uuidv4();
  // Gyms C (Auckland) and D (Lisbon) exist only for the month-boundary tests,
  // so the payments the other tests make today cannot land in their months.
  const gymC = uuidv4();
  const gymD = uuidv4();
  const ownerA = uuidv4();
  const ownerB = uuidv4();
  const ownerC = uuidv4();
  const ownerD = uuidv4();
  const planA = uuidv4();
  const planB = uuidv4();
  const planC = uuidv4();
  const planD = uuidv4();

  const userIds: string[] = [ownerA, ownerB, ownerC, ownerD];
  const gymIds = [gymA, gymB, gymC, gymD];

  const token = (id: string, gymId: string, role = 'owner') =>
    generateTestToken({ id, email: `${id}@payments.test`, gymId, role });
  const ownerAToken = token(ownerA, gymA);
  const ownerBToken = token(ownerB, gymB);
  // ownerB's identity, claiming to be in gym A: only the DB owner check stops it.
  const ownerBForgedAToken = token(ownerB, gymA);
  const ownerCToken = token(ownerC, gymC);
  const ownerDToken = token(ownerD, gymD);

  const api = () => request(app.getHttpServer());
  const body = (extra: Record<string, unknown> = {}) => ({
    method: 'cash',
    idempotencyKey: uuidv4(),
    ...extra,
  });
  const pay = (
    gymId: string,
    membershipId: string,
    tok: string,
    extra: Record<string, unknown> = {},
  ) =>
    api()
      .post(`/api/gyms/${gymId}/members/${membershipId}/payments`)
      .set('Authorization', `Bearer ${tok}`)
      .send(body(extra));

  async function seedMember(
    gymId: string,
    catalogPlanId: string,
    opts: {
      expiresAt: Date | null;
      status?: 'active' | 'expired';
      autoRoll?: boolean;
      noPlan?: boolean;
    },
  ): Promise<Seeded> {
    const userId = uuidv4();
    const membershipId = uuidv4();
    userIds.push(userId);
    await dataSource.query(
      `INSERT INTO users (id, email, name, status, "createdAt") VALUES ($1, $2, $3, 'active', NOW())`,
      [userId, `m-${userId}@payments.test`, `Member ${userId.slice(0, 6)}`],
    );
    await dataSource.query(
      `INSERT INTO gym_memberships (id, "gymId", "userId", status, "joinedAt") VALUES ($1, $2, $3, 'active', NOW())`,
      [membershipId, gymId, userId],
    );
    if (opts.noPlan) return { userId, membershipId, planRowId: null };
    const planRowId = uuidv4();
    await dataSource.query(
      `INSERT INTO athlete_membership_plans
         (id, "gymMembershipId", "membershipPlanId", status, "startedAt", "expiresAt", "autoRoll", "autoRollCount")
       VALUES ($1, $2, $3, $4, NOW() - interval '60 days', $5, $6, 0)`,
      [
        planRowId,
        membershipId,
        catalogPlanId,
        opts.status ?? 'active',
        opts.expiresAt,
        opts.autoRoll ?? false,
      ],
    );
    return { userId, membershipId, planRowId };
  }

  const lapsed = (gymId = gymA, planId = planA) =>
    seedMember(gymId, planId, {
      expiresAt: new Date(Date.now() - 10 * DAY),
      autoRoll: false,
    });
  const covered = (days = 10) =>
    seedMember(gymA, planA, {
      expiresAt: new Date(Date.now() + days * DAY),
      autoRoll: true,
    });

  async function planRows(membershipId: string): Promise<PlanRow[]> {
    return dataSource.query(
      `SELECT id, status, "expiresAt", "autoRoll", "autoRollCount"
         FROM athlete_membership_plans WHERE "gymMembershipId" = $1
         ORDER BY "startedAt" DESC`,
      [membershipId],
    );
  }
  async function latestPlan(membershipId: string): Promise<PlanRow> {
    return (await planRows(membershipId))[0];
  }
  async function paymentRows(membershipIds: string[]) {
    return dataSource.query(
      `SELECT id, "gymMembershipId", "voidedAt", "periodStart", "periodEnd"
         FROM membership_payments WHERE "gymMembershipId" = ANY($1)`,
      [membershipIds],
    );
  }
  const time = (d: Date | null) => (d ? new Date(d).getTime() : null);

  async function seedGym(
    id: string,
    ownerId: string,
    catalogPlanId: string,
    name: string,
    timezone: string,
  ) {
    await dataSource.query(
      `INSERT INTO gyms (id, name, description, location, "ownerUserId", status, timezone, "createdAt", "lastModifiedAt")
       VALUES ($1, $2, 'Payments e2e', 'Test', $3, 'active', $4, NOW(), NOW())`,
      [id, name, ownerId, timezone],
    );
    await dataSource.query(
      `INSERT INTO gym_staff (id, "gymId", "userId", role, status, "assignedAt") VALUES ($1, $2, $3, 'owner', 'active', NOW())`,
      [uuidv4(), id, ownerId],
    );
    await dataSource.query(
      `INSERT INTO membership_plans (id, "gymId", name, pricing, "billingCycle", "classTypes", status)
       VALUES ($1, $2, 'Monthly', $3, 'monthly', '', 'active')`,
      [catalogPlanId, id, PRICE],
    );
  }

  beforeAll(async () => {
    const moduleFixture: TestingModule = await Test.createTestingModule({
      imports: [AppModule],
    }).compile();
    app = moduleFixture.createNestApplication();
    app.useGlobalPipes(new ValidationPipe({ whitelist: true }));
    await listenOnEphemeralPort(app);
    dataSource = moduleFixture.get(DataSource);
    scheduler = moduleFixture.get(MembershipRenewalScheduler);

    await dataSource.query(
      `INSERT INTO users (id, email, name, status, "createdAt") VALUES
        ($1, $5, 'Owner A', 'active', NOW()), ($2, $6, 'Owner B', 'active', NOW()),
        ($3, $7, 'Owner C', 'active', NOW()), ($4, $8, 'Owner D', 'active', NOW())`,
      [
        ownerA,
        ownerB,
        ownerC,
        ownerD,
        ...[ownerA, ownerB, ownerC, ownerD].map((id) => `o-${id}@payments.test`),
      ],
    );
    await seedGym(gymA, ownerA, planA, 'Payments Gym A', 'Pacific/Auckland');
    await seedGym(gymB, ownerB, planB, 'Payments Gym B', 'Europe/Lisbon');
    await seedGym(gymC, ownerC, planC, 'Payments Gym C', 'Pacific/Auckland');
    await seedGym(gymD, ownerD, planD, 'Payments Gym D', 'Europe/Lisbon');
  }, 30000);

  afterAll(async () => {
    if (dataSource?.isInitialized) {
      try {
        await dataSource.query(`DELETE FROM membership_payments WHERE "gymId" = ANY($1)`, [gymIds]);
        await dataSource.query(
          `DELETE FROM athlete_membership_plans WHERE "gymMembershipId" IN (SELECT id FROM gym_memberships WHERE "gymId" = ANY($1))`,
          [gymIds],
        );
        await dataSource.query(`DELETE FROM gym_memberships WHERE "gymId" = ANY($1)`, [gymIds]);
        await dataSource.query(`DELETE FROM membership_plans WHERE "gymId" = ANY($1)`, [gymIds]);
        await dataSource.query(`DELETE FROM gym_staff WHERE "gymId" = ANY($1)`, [gymIds]);
        await dataSource.query(`DELETE FROM gyms WHERE id = ANY($1)`, [gymIds]);
        await dataSource.query(`DELETE FROM users WHERE id = ANY($1)`, [userIds]);
      } catch (error) {
        console.warn('[membership-payments.e2e-spec] cleanup failed:', error);
      }
    }
    await app?.close();
  }, 30000);

  // ---------------------------------------------------------------- 1. tenant
  describe('tenant isolation', () => {
    let target: Seeded;
    let targetPaymentId: string;
    let targetExpiry: number | null;
    let foreignMember: Seeded;

    beforeAll(async () => {
      target = await covered();
      foreignMember = await covered(); // lives in gym A
      const res = await pay(gymA, target.membershipId, ownerAToken);
      expect(res.status).toBe(201);
      targetPaymentId = res.body.id;
      targetExpiry = time((await latestPlan(target.membershipId)).expiresAt);
    });

    const cases: [string, (tok: string) => request.Test][] = [
      ['mark paid', (t) => api().post(`/api/gyms/${gymA}/members/${target.membershipId}/payments`).set('Authorization', `Bearer ${t}`).send(body())],
      ['batch', (t) => api().post(`/api/gyms/${gymA}/payments/batch`).set('Authorization', `Bearer ${t}`).send(body({ membershipIds: [target.membershipId] }))],
      ['void', (t) => api().post(`/api/gyms/${gymA}/payments/${targetPaymentId}/void`).set('Authorization', `Bearer ${t}`).send({})],
      ['member history', (t) => api().get(`/api/gyms/${gymA}/members/${target.membershipId}/payments`).set('Authorization', `Bearer ${t}`)],
      ['monthly list', (t) => api().get(`/api/gyms/${gymA}/payments?month=2026-12`).set('Authorization', `Bearer ${t}`)],
    ];

    it.each(cases)('owner of gym B (own token) gets 403 on %s for gym A', async (_n, call) => {
      expect((await call(ownerBToken)).status).toBe(403);
    });

    it.each(cases)('owner of gym B with a gym-A claim gets 403 on %s (database owner check)', async (_n, call) => {
      expect((await call(ownerBForgedAToken)).status).toBe(403);
    });

    it('gym B routes with gym A ids are refused and write nothing', async () => {
      const markPaid = await pay(gymB, foreignMember.membershipId, ownerBToken);
      expect(markPaid.status).toBe(403);

      const batch = await api()
        .post(`/api/gyms/${gymB}/payments/batch`)
        .set('Authorization', `Bearer ${ownerBToken}`)
        .send(body({ membershipIds: [foreignMember.membershipId] }));
      expect(batch.status).toBe(403);

      const voidRes = await api()
        .post(`/api/gyms/${gymB}/payments/${targetPaymentId}/void`)
        .set('Authorization', `Bearer ${ownerBToken}`)
        .send({});
      expect(voidRes.status).toBe(404);

      const history = await api()
        .get(`/api/gyms/${gymB}/members/${target.membershipId}/payments`)
        .set('Authorization', `Bearer ${ownerBToken}`);
      expect(history.status).toBe(404);

      expect(await paymentRows([foreignMember.membershipId])).toHaveLength(0);
      const rows = await paymentRows([target.membershipId]);
      expect(rows).toHaveLength(1);
      expect(rows[0].voidedAt).toBeNull();
      expect(time((await latestPlan(target.membershipId)).expiresAt)).toBe(targetExpiry);
    });
  });

  // ---------------------------------------------------------------- 2-3. mark paid
  describe('mark paid', () => {
    it('lapsed, auto-renew off: one cycle from the payment date, active, one record, schedule visible again', async () => {
      const m = await lapsed();
      const athleteToken = token(m.userId, gymA, 'athlete');
      const schedule = () =>
        api().get(`/api/gyms/${gymA}/classes`).set('Authorization', `Bearer ${athleteToken}`);

      expect((await schedule()).status).toBe(403);

      const res = await pay(gymA, m.membershipId, ownerAToken);
      expect(res.status).toBe(201);
      expect(res.body.amountCents).toBe(PRICE);

      const expected = addCycle(new Date(res.body.paidAt), 'monthly');
      const plan = await latestPlan(m.membershipId);
      expect(plan.status).toBe('active');
      expect(plan.autoRoll).toBe(false);
      expect(time(plan.expiresAt)).toBe(expected.getTime());
      expect(time(res.body.periodEnd)).toBe(expected.getTime());
      expect(await paymentRows([m.membershipId])).toHaveLength(1);

      expect((await schedule()).status).toBe(200);
    });

    it('a lapsed member the scheduler already expired still lists with plan and expiry, and can be paid', async () => {
      const expiredAt = new Date(Date.now() - 10 * DAY);
      const m = await seedMember(gymA, planA, {
        expiresAt: expiredAt,
        status: 'expired',
        autoRoll: false,
      });
      const list = async () =>
        (
          await api()
            .get(`/api/gyms/${gymA}/members`)
            .set('Authorization', `Bearer ${ownerAToken}`)
        ).body.members.find((x: { id: string }) => x.id === m.membershipId);

      const before = await list();
      expect(before.planName).toBeTruthy();
      expect(before.planId).toBe(planA);
      expect(time(before.expiresAt)).toBe(expiredAt.getTime());
      expect(before.membershipStatus).toBe('expired');

      expect((await pay(gymA, m.membershipId, ownerAToken)).status).toBe(201);

      const after = await list();
      expect(after.membershipStatus).not.toBe('expired');
      expect((await latestPlan(m.membershipId)).status).toBe('active');
    });

    it('an early payer keeps the due day', async () => {
      const m = await covered(10);
      const before = time((await latestPlan(m.membershipId)).expiresAt)!;
      const res = await pay(gymA, m.membershipId, ownerAToken);
      expect(res.status).toBe(201);
      const plan = await latestPlan(m.membershipId);
      expect(time(plan.expiresAt)).toBe(addCycle(new Date(before), 'monthly').getTime());
      expect(plan.autoRoll).toBe(false);
    });

    it('an unlimited plan records a payment and keeps a null expiry', async () => {
      const m = await seedMember(gymA, planA, { expiresAt: null, autoRoll: true });
      const res = await pay(gymA, m.membershipId, ownerAToken);
      expect(res.status).toBe(201);
      expect(res.body.periodEnd).toBeNull();
      expect((await latestPlan(m.membershipId)).expiresAt).toBeNull();
      expect(await paymentRows([m.membershipId])).toHaveLength(1);
    });
  });

  // ---------------------------------------------------------------- 4. idempotency
  describe('idempotency', () => {
    it('the same key twice (sequential) makes one row and moves the expiry once', async () => {
      const m = await lapsed();
      const key = uuidv4();
      const first = await pay(gymA, m.membershipId, ownerAToken, { idempotencyKey: key });
      const afterFirst = time((await latestPlan(m.membershipId)).expiresAt);
      const second = await pay(gymA, m.membershipId, ownerAToken, { idempotencyKey: key });
      expect([first.status, second.status]).toEqual([201, 201]);
      expect(second.body).toEqual(first.body);
      expect(await paymentRows([m.membershipId])).toHaveLength(1);
      expect(time((await latestPlan(m.membershipId)).expiresAt)).toBe(afterFirst);
    });

    it('two concurrent requests with one key end with one row, one cycle, equal successful responses', async () => {
      const m = await lapsed();
      const key = uuidv4();
      const [a, b] = await Promise.all([
        pay(gymA, m.membershipId, ownerAToken, { idempotencyKey: key }),
        pay(gymA, m.membershipId, ownerAToken, { idempotencyKey: key }),
      ]);
      expect([a.status, b.status]).toEqual([201, 201]);
      expect(a.body).toEqual(b.body);
      expect(await paymentRows([m.membershipId])).toHaveLength(1);
      expect(time((await latestPlan(m.membershipId)).expiresAt)).toBe(
        addCycle(new Date(a.body.paidAt), 'monthly').getTime(),
      );
    });

    it('a key reused for another member of the same gym is 409 and writes nothing for them', async () => {
      const first = await lapsed();
      const other = await lapsed();
      const otherBefore = time((await latestPlan(other.membershipId)).expiresAt);
      const key = uuidv4();
      const a = await pay(gymA, first.membershipId, ownerAToken, { idempotencyKey: key });
      const b = await pay(gymA, other.membershipId, ownerAToken, { idempotencyKey: key });
      expect(a.status).toBe(201);
      expect(b.status).toBe(409);
      expect(await paymentRows([other.membershipId])).toHaveLength(0);
      expect(time((await latestPlan(other.membershipId)).expiresAt)).toBe(otherBefore);
    });
  });

  // ---------------------------------------------------------------- 5. batch
  describe('batch', () => {
    const batch = (gymId: string, tok: string, extra: Record<string, unknown>) =>
      api().post(`/api/gyms/${gymId}/payments/batch`).set('Authorization', `Bearer ${tok}`).send(body(extra));

    it('a good batch moves each member one cycle with one method and date', async () => {
      const [x, y] = [await covered(5), await covered(8)];
      const before = await Promise.all([x, y].map((m) => latestPlan(m.membershipId)));
      const paidAt = new Date(Date.now() - DAY).toISOString();
      const res = await batch(gymA, ownerAToken, {
        method: 'mbway',
        paidAt,
        membershipIds: [x.membershipId, y.membershipId],
      });
      expect(res.status).toBe(201);
      expect(res.body).toHaveLength(2);
      for (const p of res.body) {
        expect(p.method).toBe('mbway');
        expect(time(p.paidAt)).toBe(new Date(paidAt).getTime());
      }
      const after = await Promise.all([x, y].map((m) => latestPlan(m.membershipId)));
      after.forEach((plan, i) =>
        expect(time(plan.expiresAt)).toBe(addCycle(new Date(before[i].expiresAt!), 'monthly').getTime()),
      );
    });

    it('a foreign-gym id (403) rolls back every member of the batch', async () => {
      const [x, y] = [await covered(), await covered()];
      const foreign = await covered();
      await dataSource.query(`UPDATE gym_memberships SET "gymId" = $1 WHERE id = $2`, [gymB, foreign.membershipId]);
      const all = [x, y, foreign];
      const before = await Promise.all(all.map((m) => latestPlan(m.membershipId)));

      const res = await batch(gymA, ownerAToken, {
        membershipIds: [x.membershipId, y.membershipId, foreign.membershipId],
      });
      expect(res.status).toBe(403);
      expect(await paymentRows(all.map((m) => m.membershipId))).toHaveLength(0);
      const after = await Promise.all(all.map((m) => latestPlan(m.membershipId)));
      after.forEach((plan, i) => {
        expect(time(plan.expiresAt)).toBe(time(before[i].expiresAt));
        expect(plan.autoRoll).toBe(before[i].autoRoll);
      });
    });

    it('a member with no plan (404) rolls back every member of the batch', async () => {
      const [x, y] = [await covered(), await covered()];
      const noPlan = await seedMember(gymA, planA, { expiresAt: null, noPlan: true });
      const all = [x, y, noPlan];
      const before = await Promise.all([x, y].map((m) => latestPlan(m.membershipId)));

      const res = await batch(gymA, ownerAToken, {
        membershipIds: [x.membershipId, y.membershipId, noPlan.membershipId],
      });
      expect(res.status).toBe(404);
      expect(await paymentRows(all.map((m) => m.membershipId))).toHaveLength(0);
      const after = await Promise.all([x, y].map((m) => latestPlan(m.membershipId)));
      after.forEach((plan, i) => expect(time(plan.expiresAt)).toBe(time(before[i].expiresAt)));
    });
  });

  // ---------------------------------------------------------------- 6. void
  describe('void', () => {
    const voidPay = (paymentId: string, extra: Record<string, unknown> = {}) =>
      api()
        .post(`/api/gyms/${gymA}/payments/${paymentId}/void`)
        .set('Authorization', `Bearer ${ownerAToken}`)
        .send(extra);

    it('restores the expiry and status, and the response carries voidedAt', async () => {
      const m = await lapsed();
      const original = time((await latestPlan(m.membershipId)).expiresAt);
      const paid = await pay(gymA, m.membershipId, ownerAToken);
      expect((await latestPlan(m.membershipId)).status).toBe('active');

      const res = await voidPay(paid.body.id, { reason: 'wrong member' });
      expect(res.status).toBe(201);
      expect(res.body.voidedAt).not.toBeNull();
      const plan = await latestPlan(m.membershipId);
      expect(time(plan.expiresAt)).toBe(original);
      expect(plan.status).toBe('expired');

      const early = await covered();
      const earlyOriginal = time((await latestPlan(early.membershipId)).expiresAt);
      const earlyPaid = await pay(gymA, early.membershipId, ownerAToken);
      expect((await voidPay(earlyPaid.body.id)).status).toBe(201);
      const earlyPlan = await latestPlan(early.membershipId);
      expect(time(earlyPlan.expiresAt)).toBe(earlyOriginal);
      expect(earlyPlan.status).toBe('active');
    });

    it('is refused (409) after a later payment moved the expiry', async () => {
      const m = await covered();
      const first = await pay(gymA, m.membershipId, ownerAToken);
      await pay(gymA, m.membershipId, ownerAToken);
      const expiry = time((await latestPlan(m.membershipId)).expiresAt);
      expect((await voidPay(first.body.id)).status).toBe(409);
      expect(time((await latestPlan(m.membershipId)).expiresAt)).toBe(expiry);
      const rows = await paymentRows([m.membershipId]);
      expect(rows.every((r: { voidedAt: Date | null }) => r.voidedAt === null)).toBe(true);
    });

    it('is refused (409) for a payment on a superseded plan row, keeping one active row', async () => {
      const m = await covered();
      const paid = await pay(gymA, m.membershipId, ownerAToken);
      const assign = await api()
        .put(`/api/gyms/${gymA}/members/${m.membershipId}/membership/plan`)
        .set('Authorization', `Bearer ${ownerAToken}`)
        .send({ membershipPlanId: planA });
      expect(assign.status).toBe(200);
      expect((await planRows(m.membershipId)).filter((r) => r.status === 'active')).toHaveLength(1);

      const res = await voidPay(paid.body.id);
      expect(res.status).toBe(409);

      const rows = await planRows(m.membershipId);
      expect(rows).toHaveLength(2);
      expect(rows.filter((r) => r.status === 'active')).toHaveLength(1);
      expect((await paymentRows([m.membershipId]))[0].voidedAt).toBeNull();
    });

    it('a double void is refused (409)', async () => {
      const m = await covered();
      const paid = await pay(gymA, m.membershipId, ownerAToken);
      expect((await voidPay(paid.body.id)).status).toBe(201);
      expect((await voidPay(paid.body.id)).status).toBe(409);
    });
  });

  // ---------------------------------------------------------------- 7. monthly list
  describe('monthly list', () => {
    const list = (gymId: string, tok: string, month: string) =>
      api().get(`/api/gyms/${gymId}/payments?month=${month}`).set('Authorization', `Bearer ${tok}`);

    // Written through the repository so the driver serialises paidAt exactly as
    // the app does (a naive timestamp from a Date).
    async function insertPayment(
      gymId: string,
      catalogPlanId: string,
      seeded: Seeded,
      owner: string,
      paidAtIso: string,
      amountCents: number,
      voided = false,
    ) {
      const id = uuidv4();
      await dataSource.getRepository(MembershipPaymentEntity).insert({
        id,
        gymId,
        gymMembershipId: seeded.membershipId,
        athleteMembershipPlanId: seeded.planRowId!,
        membershipPlanId: catalogPlanId,
        amountCents,
        method: 'cash',
        paidAt: new Date(paidAtIso),
        periodStart: null,
        periodEnd: null,
        source: 'manual',
        recordedByUserId: owner,
        idempotencyKey: uuidv4(),
        ...(voided ? { voidedAt: new Date(), voidedByUserId: owner } : {}),
      });
      return id;
    }

    it('the suite runs in a pinned, non-UTC zone', () => {
      expect(process.env.TZ).toBe('America/New_York');
      expect(new Date('2031-12-31T12:00:00Z').getTimezoneOffset()).toBeGreaterThan(0);
    });

    it('Pacific/Auckland: 23:59 on 31 Dec is December, 00:00 on 1 Jan is January', async () => {
      const m = await seedMember(gymC, planC, { expiresAt: null });
      const dec1 = await insertPayment(gymC, planC, m, ownerC, '2031-11-30T11:00:00Z', 1000); // 1 Dec 00:00 local
      const dec31 = await insertPayment(gymC, planC, m, ownerC, '2031-12-31T10:59:00Z', 2000); // 31 Dec 23:59 local
      const jan1 = await insertPayment(gymC, planC, m, ownerC, '2031-12-31T11:00:00Z', 4000); // 1 Jan 00:00 local
      const nov30 = await insertPayment(gymC, planC, m, ownerC, '2031-11-30T10:59:59Z', 8000); // 30 Nov 23:59:59 local
      const voided = await insertPayment(gymC, planC, m, ownerC, '2031-12-15T00:00:00Z', 16000, true);

      const dec = await list(gymC, ownerCToken, '2031-12');
      expect(dec.status).toBe(200);
      expect(dec.body.payments.map((p: { id: string }) => p.id).sort()).toEqual([dec1, dec31, voided].sort());
      expect(dec.body.totalCents).toBe(3000);
      expect(dec.body.payments.find((p: { id: string }) => p.id === voided).voidedAt).not.toBeNull();

      const jan = await list(gymC, ownerCToken, '2032-01');
      expect(jan.body.payments.map((p: { id: string }) => p.id)).toEqual([jan1]);
      expect(jan.body.totalCents).toBe(4000);

      const nov = await list(gymC, ownerCToken, '2031-11');
      expect(nov.body.payments.map((p: { id: string }) => p.id)).toEqual([nov30]);
    });

    it('Europe/Lisbon: 23:59 on 31 Dec is December, 00:00 on 1 Jan is January', async () => {
      const m = await seedMember(gymD, planD, { expiresAt: null });
      const dec31 = await insertPayment(gymD, planD, m, ownerD, '2031-12-31T23:59:00Z', 2500);
      const jan1 = await insertPayment(gymD, planD, m, ownerD, '2032-01-01T00:00:00Z', 3500);

      const dec = await list(gymD, ownerDToken, '2031-12');
      expect(dec.body.payments.map((p: { id: string }) => p.id)).toEqual([dec31]);
      expect(dec.body.totalCents).toBe(2500);
      const jan = await list(gymD, ownerDToken, '2032-01');
      expect(jan.body.payments.map((p: { id: string }) => p.id)).toEqual([jan1]);
      expect(jan.body.totalCents).toBe(3500);
    });

    it('an empty month returns total 0 and no payments', async () => {
      const res = await list(gymC, ownerCToken, '2031-06');
      expect(res.status).toBe(200);
      expect(res.body.totalCents).toBe(0);
      expect(res.body.payments).toEqual([]);
    });

    it.each(['2026-13', '2026-00', '2026-1', 'december'])('month=%s is 400', async (month) => {
      expect((await list(gymC, ownerCToken, month)).status).toBe(400);
    });

    it('member history lists voided rows too', async () => {
      const m = await covered();
      const paid = await pay(gymA, m.membershipId, ownerAToken);
      await api().post(`/api/gyms/${gymA}/payments/${paid.body.id}/void`).set('Authorization', `Bearer ${ownerAToken}`).send({});
      const res = await api()
        .get(`/api/gyms/${gymA}/members/${m.membershipId}/payments`)
        .set('Authorization', `Bearer ${ownerAToken}`);
      expect(res.status).toBe(200);
      expect(res.body).toHaveLength(1);
      expect(res.body[0].voidedAt).not.toBeNull();
    });
  });

  // ---------------------------------------------------------------- 8. scheduler
  describe('renewal scheduler', () => {
    it('does not roll a member that mark paid left on auto-renew off', async () => {
      const m = await lapsed();
      const control = await seedMember(gymA, planA, {
        expiresAt: new Date(Date.now() - 10 * DAY),
        autoRoll: true,
      });
      expect((await pay(gymA, m.membershipId, ownerAToken)).status).toBe(201);
      // Time passes: the paid cycle ends, autoRoll still false.
      const due = new Date(Date.now() - DAY);
      await dataSource.query(`UPDATE athlete_membership_plans SET "expiresAt" = $1 WHERE id = $2`, [due, m.planRowId]);

      // The sweep is global: put every other due row back exactly as found.
      const ours = [m.planRowId, control.planRowId];
      const foreign: PlanRow[] = await dataSource.query(
        `SELECT id, status, "expiresAt", "autoRoll", "autoRollCount" FROM athlete_membership_plans
          WHERE status = 'active' AND "expiresAt" IS NOT NULL AND "expiresAt" <= NOW() AND id != ALL($1)`,
        [ours],
      );
      try {
        await scheduler.rollOrExpireMemberships();
        const plan = await latestPlan(m.membershipId);
        expect(plan.status).toBe('expired');
        expect(time(plan.expiresAt)).toBe(due.getTime());
        expect(plan.autoRollCount).toBe(0);
        // Control: the sweep did run, and rolls an auto-renew member.
        const rolled = await latestPlan(control.membershipId);
        expect(rolled.status).toBe('active');
        expect(time(rolled.expiresAt)!).toBeGreaterThan(Date.now());
      } finally {
        for (const row of foreign) {
          await dataSource.query(
            `UPDATE athlete_membership_plans SET status = $2, "expiresAt" = $3, "autoRoll" = $4, "autoRollCount" = $5 WHERE id = $1`,
            [row.id, row.status, row.expiresAt, row.autoRoll, row.autoRollCount],
          );
        }
      }
    });
  });
});
