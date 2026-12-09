import { ICommand } from '@nestjs/cqrs';
import { PaymentMethod } from '../../domain/membership-payment/entities/membership-payment.entity';

export class MarkMembershipPaidCommand implements ICommand {
  constructor(
    readonly userId: string,
    readonly gymId: string,
    readonly gymMembershipId: string,
    readonly method: PaymentMethod,
    readonly idempotencyKey: string,
    readonly amountCents?: number,
    readonly paidAt?: Date,
  ) {}
}
