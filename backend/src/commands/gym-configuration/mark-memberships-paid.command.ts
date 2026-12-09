import { ICommand } from '@nestjs/cqrs';
import { PaymentMethod } from '../../domain/membership-payment/entities/membership-payment.entity';

export class MarkMembershipsPaidCommand implements ICommand {
  constructor(
    readonly userId: string,
    readonly gymId: string,
    readonly membershipIds: string[],
    readonly method: PaymentMethod,
    readonly idempotencyKey: string,
    readonly paidAt?: Date,
  ) {}
}
