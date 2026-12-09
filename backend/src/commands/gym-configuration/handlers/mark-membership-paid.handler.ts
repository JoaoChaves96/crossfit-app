import { CommandHandler, ICommandHandler } from '@nestjs/cqrs';
import { ForbiddenException, Inject } from '@nestjs/common';
import { DataSource } from 'typeorm';
import { MarkMembershipPaidCommand } from '../mark-membership-paid.command';
import { GymStaffService } from '../../../domain/gym-staff/gym-staff.service';
import { MembershipPaymentService } from '../../../domain/membership-payment/membership-payment.service';
import { MembershipPaymentResponseDto } from '../dto/membership-payment-response.dto';

/**
 * MarkMembershipPaidHandler: an owner records that a member paid. The service
 * moves the plan expiry and writes the record in one transaction.
 */
@CommandHandler(MarkMembershipPaidCommand)
export class MarkMembershipPaidHandler
  implements ICommandHandler<MarkMembershipPaidCommand>
{
  constructor(
    @Inject(GymStaffService) private readonly gymStaffService: GymStaffService,
    @Inject(DataSource) private readonly dataSource: DataSource,
    @Inject(MembershipPaymentService)
    private readonly paymentService: MembershipPaymentService,
  ) {}

  async execute(
    command: MarkMembershipPaidCommand,
  ): Promise<MembershipPaymentResponseDto> {
    const isOwner = await this.gymStaffService.isGymOwner(
      command.userId,
      command.gymId,
    );
    if (!isOwner) {
      throw new ForbiddenException('User is not a gym owner for this gym');
    }

    const payment = await this.dataSource.transaction((manager) =>
      this.paymentService.markPaid(manager, {
        gymId: command.gymId,
        gymMembershipId: command.gymMembershipId,
        recordedByUserId: command.userId,
        amountCents: command.amountCents,
        method: command.method,
        paidAt: command.paidAt ?? new Date(),
        idempotencyKey: command.idempotencyKey,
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
