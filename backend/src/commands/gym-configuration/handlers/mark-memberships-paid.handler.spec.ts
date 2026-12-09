import { ForbiddenException, NotFoundException } from '@nestjs/common';
import { DataSource } from 'typeorm';
import { MarkMembershipsPaidHandler } from './mark-memberships-paid.handler';
import { MarkMembershipsPaidCommand } from '../mark-memberships-paid.command';
import { GymStaffService } from '../../../domain/gym-staff/gym-staff.service';
import { MembershipPaymentService } from '../../../domain/membership-payment/membership-payment.service';

describe('MarkMembershipsPaidHandler', () => {
  const command = new MarkMembershipsPaidCommand(
    'user-1',
    'gym-1',
    ['gm-1', 'gm-2', 'gm-3'],
    'cash',
    'batch-key',
  );

  function build(isOwner: boolean) {
    const manager = {};
    const transaction = jest.fn((fn: (m: object) => unknown) => fn(manager));
    const markPaid = jest.fn((_m: object, input: { gymMembershipId: string }) =>
      Promise.resolve({ id: `p-${input.gymMembershipId}`, voidedAt: null }),
    );
    const handler = new MarkMembershipsPaidHandler(
      { isGymOwner: jest.fn().mockResolvedValue(isOwner) } as unknown as GymStaffService,
      { transaction } as unknown as DataSource,
      { markPaid } as unknown as MembershipPaymentService,
    );
    return { handler, transaction, markPaid, manager };
  }

  it('is 403 for a non-owner and writes nothing', async () => {
    const { handler, transaction, markPaid } = build(false);
    await expect(handler.execute(command)).rejects.toBeInstanceOf(
      ForbiddenException,
    );
    expect(transaction).not.toHaveBeenCalled();
    expect(markPaid).not.toHaveBeenCalled();
  });

  it('moves every member in one transaction with one method, one date and per-member keys', async () => {
    const { handler, transaction, markPaid, manager } = build(true);

    const result = await handler.execute(command);

    expect(transaction).toHaveBeenCalledTimes(1);
    expect(result.map((p) => p.id)).toEqual(['p-gm-1', 'p-gm-2', 'p-gm-3']);
    expect(markPaid).toHaveBeenCalledTimes(3);
    const inputs = markPaid.mock.calls.map(([m, i]) => {
      expect(m).toBe(manager);
      return i as unknown as {
        gymId: string;
        method: string;
        paidAt: Date;
        idempotencyKey: string;
        recordedByUserId: string;
      };
    });
    expect(inputs.map((i) => i.idempotencyKey)).toEqual([
      'batch-key:gm-1',
      'batch-key:gm-2',
      'batch-key:gm-3',
    ]);
    expect(new Set(inputs.map((i) => i.paidAt.getTime())).size).toBe(1);
    expect(new Set(inputs.map((i) => i.method))).toEqual(new Set(['cash']));
    expect(inputs.every((i) => i.gymId === 'gym-1' && i.recordedByUserId === 'user-1')).toBe(true);
  });

  it('locks members in sorted id order whatever order the request used', async () => {
    const { handler, markPaid } = build(true);
    await handler.execute(
      new MarkMembershipsPaidCommand(
        'user-1',
        'gym-1',
        ['gm-3', 'gm-1', 'gm-2'],
        'cash',
        'batch-key',
      ),
    );
    expect(
      markPaid.mock.calls.map(([, i]) => (i as { gymMembershipId: string }).gymMembershipId),
    ).toEqual(['gm-1', 'gm-2', 'gm-3']);
  });

  it('propagates a failure for any member unchanged, so the transaction rolls back', async () => {
    const { handler, markPaid } = build(true);
    const err = new NotFoundException('Membership plan not found');
    markPaid
      .mockResolvedValueOnce({ id: 'p-1', voidedAt: null })
      .mockRejectedValueOnce(err);

    await expect(handler.execute(command)).rejects.toBe(err);
    expect(markPaid).toHaveBeenCalledTimes(2);
  });

  it('returns the earlier records when the same batch is resubmitted', async () => {
    const { handler, markPaid } = build(true);
    // the service is idempotent per key: a repeat returns the stored row
    markPaid.mockImplementation((_m, i) =>
      Promise.resolve({ id: `old-${i.gymMembershipId}`, voidedAt: null }),
    );
    const first = await handler.execute(command);
    const second = await handler.execute(command);
    expect(second).toEqual(first);
  });
});
