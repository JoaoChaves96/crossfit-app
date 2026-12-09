import {
  BadRequestException,
  ForbiddenException,
  NotFoundException,
} from '@nestjs/common';
import { EntityManager } from 'typeorm';
import { MembershipPaymentService } from './membership-payment.service';
import { MembershipPaymentEntity } from './entities/membership-payment.entity';
import { GymMembershipEntity } from '../gym-membership/entities/gym-membership.entity';
import { AthleteMembershipPlanEntity } from '../athlete-membership-plan/entities/athlete-membership-plan.entity';
import { MembershipPlanEntity } from '../membership-plan/entities/membership-plan.entity';

const NOW = new Date('2026-12-09T10:00:00.000Z');

/** In-memory EntityManager covering only the calls markPaid makes. */
function fakeManager(opts: {
  membership?: Partial<GymMembershipEntity> | null;
  plan?: Partial<AthleteMembershipPlanEntity> | null;
  billingCycle?: 'monthly' | 'annual';
}) {
  const payments: MembershipPaymentEntity[] = [];
  const plan = opts.plan
    ? ({
        id: 'amp-1',
        gymMembershipId: 'gm-1',
        membershipPlanId: 'plan-1',
        status: 'expired',
        autoRoll: true,
        autoRollCount: 3,
        ...opts.plan,
      } as AthleteMembershipPlanEntity)
    : null;
  const manager = {
    findOne: jest.fn((entity: unknown, q: { where: Record<string, string> }) => {
      if (entity === MembershipPaymentEntity) {
        return Promise.resolve(
          payments.find(
            (p) =>
              p.gymId === q.where.gymId &&
              p.idempotencyKey === q.where.idempotencyKey,
          ) ?? null,
        );
      }
      if (entity === GymMembershipEntity)
        return Promise.resolve(opts.membership ?? null);
      return Promise.resolve(plan);
    }),
    findOneOrFail: jest.fn((entity: unknown, q: { where: { id: string } }) =>
      Promise.resolve(
        entity === MembershipPlanEntity
          ? {
              id: 'plan-1',
              pricing: 4500,
              billingCycle: opts.billingCycle ?? 'monthly',
            }
          : payments.find((p) => p.id === q.where.id),
      ),
    ),
    create: jest.fn((_e: unknown, v: MembershipPaymentEntity) => v),
    save: jest.fn((_e: unknown, v: unknown) => Promise.resolve(v)),
    createQueryBuilder: jest.fn(() => {
      let row: MembershipPaymentEntity;
      const qb = {
        insert: () => qb,
        into: () => qb,
        values: (v: MembershipPaymentEntity) => ((row = v), qb),
        orIgnore: () => qb,
        returning: () => qb,
        execute: () => {
          payments.push(row);
          return Promise.resolve({ raw: [{ id: row.id }] });
        },
      };
      return qb;
    }),
  };
  return { manager: manager as unknown as EntityManager, payments, plan };
}

const input = {
  gymId: 'gym-1',
  gymMembershipId: 'gm-1',
  recordedByUserId: 'owner-1',
  method: 'cash' as const,
  paidAt: new Date('2026-12-05T00:00:00.000Z'),
  idempotencyKey: 'key-1',
};
const member = { id: 'gm-1', gymId: 'gym-1' };

describe('MembershipPaymentService.markPaid', () => {
  const service = new MembershipPaymentService();

  beforeEach(() => {
    jest.useFakeTimers();
    jest.setSystemTime(NOW);
  });
  afterEach(() => jest.useRealTimers());

  it('revives a lapsed plan and records the old and new expiry', async () => {
    const oldExpiry = new Date('2026-11-20T00:00:00.000Z');
    const { manager, payments, plan } = fakeManager({
      membership: member,
      plan: { expiresAt: oldExpiry },
    });

    const result = await service.markPaid(manager, input);

    expect(plan).toMatchObject({
      status: 'active',
      autoRoll: false,
      autoRollCount: 0,
      expiresAt: new Date('2027-01-05T00:00:00.000Z'),
    });
    expect(result).toMatchObject({
      amountCents: 4500,
      periodStart: oldExpiry,
      periodEnd: new Date('2027-01-05T00:00:00.000Z'),
      source: 'manual',
    });
    expect(payments).toHaveLength(1);
  });

  it('records a payment for an unlimited plan and leaves the expiry null', async () => {
    const { manager, plan } = fakeManager({
      membership: member,
      plan: { expiresAt: null },
    });

    const result = await service.markPaid(manager, input);

    expect(plan?.expiresAt).toBeNull();
    expect(result.periodStart).toBeNull();
    expect(result.periodEnd).toBeNull();
  });

  it('moves the expiry once when the same key is sent twice', async () => {
    const { manager, payments, plan } = fakeManager({
      membership: member,
      plan: { expiresAt: new Date('2026-12-20T00:00:00.000Z') },
    });

    const first = await service.markPaid(manager, input);
    const second = await service.markPaid(manager, input);

    expect(second).toBe(first);
    expect(payments).toHaveLength(1);
    expect(plan?.expiresAt).toEqual(new Date('2027-01-20T00:00:00.000Z'));
  });

  it('rejects a paidAt in the future', async () => {
    const { manager } = fakeManager({ membership: member, plan: {} });
    await expect(
      service.markPaid(manager, {
        ...input,
        paidAt: new Date('2026-12-10T00:00:00.000Z'),
      }),
    ).rejects.toBeInstanceOf(BadRequestException);
  });

  it('rejects a payment too old to buy cover', async () => {
    const { manager, payments } = fakeManager({
      membership: member,
      plan: { expiresAt: new Date('2026-01-01T00:00:00.000Z') },
    });
    await expect(
      service.markPaid(manager, {
        ...input,
        paidAt: new Date('2026-01-05T00:00:00.000Z'),
      }),
    ).rejects.toBeInstanceOf(BadRequestException);
    expect(payments).toHaveLength(0);
  });

  it('is 404 for a member with no plan row', async () => {
    const { manager } = fakeManager({ membership: member, plan: null });
    await expect(service.markPaid(manager, input)).rejects.toBeInstanceOf(
      NotFoundException,
    );
  });

  it('is 404 for an unknown membership', async () => {
    const { manager } = fakeManager({ membership: null, plan: {} });
    await expect(service.markPaid(manager, input)).rejects.toBeInstanceOf(
      NotFoundException,
    );
  });

  it('is 403 for a membership of another gym and writes nothing', async () => {
    const { manager, payments, plan } = fakeManager({
      membership: { id: 'gm-1', gymId: 'gym-2' },
      plan: { expiresAt: new Date('2026-11-20T00:00:00.000Z') },
    });
    await expect(service.markPaid(manager, input)).rejects.toBeInstanceOf(
      ForbiddenException,
    );
    expect(payments).toHaveLength(0);
    expect(plan?.status).toBe('expired');
  });
});
