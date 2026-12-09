import { BadRequestException, NotFoundException } from '@nestjs/common';
import { Test } from '@nestjs/testing';
import { getRepositoryToken } from '@nestjs/typeorm';
import { MembershipPaymentsQueryService } from './membership-payments.service';
import { MembershipPaymentEntity } from '../../domain/membership-payment/entities/membership-payment.entity';
import { GymMembershipEntity } from '../../domain/gym-membership/entities/gym-membership.entity';
import { MembershipPlanEntity } from '../../domain/membership-plan/entities/membership-plan.entity';
import { UserEntity } from '../../domain/user/entities/user.entity';
import { GymEntity } from '../../domain/gym/entities/gym.entity';

function payment(overrides: Record<string, unknown> = {}) {
  return {
    id: 'p-1',
    gymId: 'gym-1',
    gymMembershipId: 'gm-1',
    membershipPlanId: 'plan-1',
    amountCents: 4500,
    method: 'cash',
    paidAt: new Date('2026-12-05T10:00:00.000Z'),
    periodStart: null,
    periodEnd: null,
    voidedAt: null,
    recordedByUserId: 'owner-1',
    ...overrides,
  } as unknown as MembershipPaymentEntity;
}

describe('MembershipPaymentsQueryService', () => {
  let service: MembershipPaymentsQueryService;
  const paymentFind = jest.fn();
  const membershipFind = jest.fn();
  const planFind = jest.fn();
  const userFind = jest.fn();
  const gymFindOne = jest.fn();

  beforeEach(async () => {
    [paymentFind, membershipFind, planFind, userFind, gymFindOne].forEach((m) => m.mockReset());
    membershipFind.mockResolvedValue([
      { id: 'gm-1', user: { name: 'Jane Doe' } },
    ]);
    planFind.mockResolvedValue([{ id: 'plan-1', name: 'Unlimited' }]);
    userFind.mockResolvedValue([{ id: 'owner-1', name: 'Olive Owner' }]);
    gymFindOne.mockResolvedValue({ id: 'gym-1', timezone: 'Pacific/Auckland' });

    const moduleRef = await Test.createTestingModule({
      providers: [
        MembershipPaymentsQueryService,
        { provide: getRepositoryToken(MembershipPaymentEntity), useValue: { find: paymentFind } },
        { provide: getRepositoryToken(GymMembershipEntity), useValue: { find: membershipFind } },
        { provide: getRepositoryToken(MembershipPlanEntity), useValue: { find: planFind } },
        { provide: getRepositoryToken(UserEntity), useValue: { find: userFind } },
        { provide: getRepositoryToken(GymEntity), useValue: { findOne: gymFindOne } },
      ],
    }).compile();
    service = moduleRef.get(MembershipPaymentsQueryService);
  });

  describe('getMemberPayments', () => {
    it('lists voided rows too, mapped with names, scoped to the gym', async () => {
      const voidedAt = new Date('2026-12-06T10:00:00.000Z');
      paymentFind.mockResolvedValue([payment({ id: 'p-2', voidedAt }), payment()]);
      membershipFind.mockResolvedValue([{ id: 'gm-1', user: { name: 'Jane Doe' } }]);

      const result = await service.getMemberPayments('gym-1', 'gm-1');

      expect(result).toHaveLength(2);
      expect(result[0]).toEqual({
        id: 'p-2',
        gymMembershipId: 'gm-1',
        memberName: 'Jane Doe',
        planName: 'Unlimited',
        amountCents: 4500,
        method: 'cash',
        paidAt: new Date('2026-12-05T10:00:00.000Z'),
        periodStart: null,
        periodEnd: null,
        voidedAt,
        recordedByName: 'Olive Owner',
      });
      expect(paymentFind).toHaveBeenCalledWith({
        where: { gymId: 'gym-1', gymMembershipId: 'gm-1' },
        order: { paidAt: 'DESC', createdAt: 'DESC' },
      });
    });

    it('404s when the membership is not in this gym', async () => {
      membershipFind.mockResolvedValue([]);
      await expect(service.getMemberPayments('gym-1', 'gm-other')).rejects.toBeInstanceOf(NotFoundException);
      expect(membershipFind).toHaveBeenCalledWith(
        expect.objectContaining({ where: { gymId: 'gym-1', id: 'gm-other' } }),
      );
      expect(paymentFind).not.toHaveBeenCalled();
    });
  });

  describe('getMonth', () => {
    it('excludes voided rows from the total but lists them', async () => {
      paymentFind.mockResolvedValue([
        payment({ id: 'a', amountCents: 4500 }),
        payment({ id: 'b', amountCents: 3000, voidedAt: new Date() }),
        payment({ id: 'c', amountCents: 6000 }),
      ]);
      const result = await service.getMonth('gym-1', '2026-12');
      expect(result.month).toBe('2026-12');
      expect(result.totalCents).toBe(10500);
      expect(result.payments.map((p) => p.id)).toEqual(['a', 'b', 'c']);
    });

    it('bounds the month by the gym timezone, so late 31 Dec local is December', async () => {
      paymentFind.mockResolvedValue([]);
      await service.getMonth('gym-1', '2026-12');

      // Auckland is UTC+13 in December: local 00:00 1 Dec is 11:00Z 30 Nov.
      const { where } = paymentFind.mock.calls[0][0] as {
        where: { gymId: string; paidAt: { _type: string; _value: unknown[] } };
      };
      expect(where.gymId).toBe('gym-1');
      const [lower, upper] = (where.paidAt as unknown as { _value: { _value: Date }[] })._value;
      expect(lower._value.toISOString()).toBe('2026-11-30T11:00:00.000Z');
      // 2026-12-31T10:59Z = 23:59 on 31 Dec in Auckland: inside; 11:00Z is January.
      expect(upper._value.toISOString()).toBe('2026-12-31T11:00:00.000Z');
    });

    it.each(['2026-13', '2026-00', '2026-1', 'abc', '2026-12-01', ''])(
      'rejects month %p with 400',
      async (month) => {
        await expect(service.getMonth('gym-1', month)).rejects.toBeInstanceOf(BadRequestException);
        expect(paymentFind).not.toHaveBeenCalled();
      },
    );
  });
});
