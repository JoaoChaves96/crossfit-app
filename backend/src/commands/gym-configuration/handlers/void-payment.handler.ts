import { CommandHandler, ICommandHandler } from '@nestjs/cqrs';
import { ForbiddenException, Inject } from '@nestjs/common';
import { DataSource } from 'typeorm';
import { VoidPaymentCommand } from '../void-payment.command';
import { GymStaffService } from '../../../domain/gym-staff/gym-staff.service';
import { MembershipPaymentService } from '../../../domain/membership-payment/membership-payment.service';
import { MembershipPaymentResponseDto } from '../dto/membership-payment-response.dto';

/** VoidPaymentHandler: an owner voids a recorded payment and rewinds the plan expiry. */
@CommandHandler(VoidPaymentCommand)
export class VoidPaymentHandler implements ICommandHandler<VoidPaymentCommand> {
  constructor(
    @Inject(GymStaffService) private readonly gymStaffService: GymStaffService,
    @Inject(DataSource) private readonly dataSource: DataSource,
    @Inject(MembershipPaymentService)
    private readonly paymentService: MembershipPaymentService,
  ) {}

  async execute(command: VoidPaymentCommand): Promise<MembershipPaymentResponseDto> {
    const isOwner = await this.gymStaffService.isGymOwner(
      command.userId,
      command.gymId,
    );
    if (!isOwner) {
      throw new ForbiddenException('User is not a gym owner for this gym');
    }

    const payment = await this.dataSource.transaction((manager) =>
      this.paymentService.voidPayment(manager, {
        gymId: command.gymId,
        paymentId: command.paymentId,
        voidedByUserId: command.userId,
        reason: command.reason,
      }),
    );

    return {
      id: payment.id,
      gymMembershipId: payment.gymMembershipId,
      membershipPlanId: payment.membershipPlanId,
      amountCents: payment.amountCents,
      method: payment.method,
      paidAt: payment.paidAt,
      periodStart: payment.periodStart,
      periodEnd: payment.periodEnd,
      voidedAt: payment.voidedAt,
    };
  }
}
