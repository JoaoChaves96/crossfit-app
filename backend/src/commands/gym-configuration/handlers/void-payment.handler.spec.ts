import { ConflictException, ForbiddenException } from '@nestjs/common';
import { DataSource } from 'typeorm';
import { VoidPaymentHandler } from './void-payment.handler';
import { VoidPaymentCommand } from '../void-payment.command';
import { GymStaffService } from '../../../domain/gym-staff/gym-staff.service';
import { MembershipPaymentService } from '../../../domain/membership-payment/membership-payment.service';

describe('VoidPaymentHandler', () => {
  const command = new VoidPaymentCommand('user-1', 'gym-1', 'pay-1', 'oops');

  function build(isOwner: boolean) {
    const manager = {};
    const transaction = jest.fn((fn: (m: object) => unknown) => fn(manager));
    const voidPayment = jest.fn().mockResolvedValue({ id: 'pay-1', voidedAt: new Date() });
    const handler = new VoidPaymentHandler(
      { isGymOwner: jest.fn().mockResolvedValue(isOwner) } as unknown as GymStaffService,
      { transaction } as unknown as DataSource,
      { voidPayment } as unknown as MembershipPaymentService,
    );
    return { handler, transaction, voidPayment, manager };
  }

  it('is 403 for a non-owner and writes nothing', async () => {
    const { handler, transaction, voidPayment } = build(false);
    await expect(handler.execute(command)).rejects.toBeInstanceOf(ForbiddenException);
    expect(transaction).not.toHaveBeenCalled();
    expect(voidPayment).not.toHaveBeenCalled();
  });

  it('voids inside one transaction with the caller as voider', async () => {
    const { handler, voidPayment, manager } = build(true);
    const result = await handler.execute(command);
    expect(result.id).toBe('pay-1');
    expect(voidPayment).toHaveBeenCalledWith(manager, {
      gymId: 'gym-1',
      paymentId: 'pay-1',
      voidedByUserId: 'user-1',
      reason: 'oops',
    });
  });

  it('propagates a service conflict unchanged', async () => {
    const { handler, voidPayment } = build(true);
    const err = new ConflictException('x');
    voidPayment.mockRejectedValue(err);
    await expect(handler.execute(command)).rejects.toBe(err);
  });
});
