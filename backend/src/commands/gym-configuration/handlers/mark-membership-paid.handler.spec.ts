import { ForbiddenException } from '@nestjs/common';
import { DataSource } from 'typeorm';
import { MarkMembershipPaidHandler } from './mark-membership-paid.handler';
import { MarkMembershipPaidCommand } from '../mark-membership-paid.command';
import { GymStaffService } from '../../../domain/gym-staff/gym-staff.service';
import { MembershipPaymentService } from '../../../domain/membership-payment/membership-payment.service';

describe('MarkMembershipPaidHandler', () => {
  const command = new MarkMembershipPaidCommand(
    'user-1',
    'gym-1',
    'gm-1',
    'cash',
    'key-1',
  );

  function build(isOwner: boolean) {
    const transaction = jest.fn();
    const markPaid = jest.fn();
    const handler = new MarkMembershipPaidHandler(
      { isGymOwner: jest.fn().mockResolvedValue(isOwner) } as unknown as GymStaffService,
      { transaction } as unknown as DataSource,
      { markPaid } as unknown as MembershipPaymentService,
    );
    return { handler, transaction, markPaid };
  }

  it('is 403 for a non-owner and writes nothing', async () => {
    const { handler, transaction, markPaid } = build(false);
    await expect(handler.execute(command)).rejects.toBeInstanceOf(
      ForbiddenException,
    );
    expect(transaction).not.toHaveBeenCalled();
    expect(markPaid).not.toHaveBeenCalled();
  });

  it('runs markPaid inside the transaction for an owner', async () => {
    const { handler, transaction, markPaid } = build(true);
    const manager = {};
    const paidAt = new Date('2026-12-01T00:00:00.000Z');
    markPaid.mockResolvedValue({ id: 'p-1', paidAt, voidedAt: null });
    transaction.mockImplementation((fn: (m: object) => unknown) => fn(manager));

    const result = await handler.execute(command);

    expect(markPaid).toHaveBeenCalledWith(
      manager,
      expect.objectContaining({
        gymId: 'gym-1',
        gymMembershipId: 'gm-1',
        recordedByUserId: 'user-1',
        idempotencyKey: 'key-1',
      }),
    );
    expect(result.id).toBe('p-1');
  });
});
