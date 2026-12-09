import { ICommand } from '@nestjs/cqrs';

export class VoidPaymentCommand implements ICommand {
  constructor(
    readonly userId: string,
    readonly gymId: string,
    readonly paymentId: string,
    readonly reason?: string,
  ) {}
}
