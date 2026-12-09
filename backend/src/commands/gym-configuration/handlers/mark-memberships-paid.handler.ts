import { CommandHandler, ICommandHandler } from '@nestjs/cqrs';
import { ForbiddenException, Inject } from '@nestjs/common';
import { DataSource } from 'typeorm';
import { MarkMembershipsPaidCommand } from '../mark-memberships-paid.command';
import { GymStaffService } from '../../../domain/gym-staff/gym-staff.service';
import { MembershipPaymentService } from '../../../domain/membership-payment/membership-payment.service';
import { MembershipPaymentEntity } from '../../../domain/membership-payment/entities/membership-payment.entity';
import { MembershipPaymentResponseDto } from '../dto/membership-payment-response.dto';

/**
 * MarkMembershipsPaidHandler: an owner records one payment run for several
 * members. One transaction, so any member failing rolls the whole batch back.
 */
@CommandHandler(MarkMembershipsPaidCommand)
export class MarkMembershipsPaidHandler
  implements ICommandHandler<MarkMembershipsPaidCommand>
{
  constructor(
    @Inject(GymStaffService) private readonly gymStaffService: GymStaffService,
    @Inject(DataSource) private readonly dataSource: DataSource,
    @Inject(MembershipPaymentService)
    private readonly paymentService: MembershipPaymentService,
  ) {}

  async execute(
    command: MarkMembershipsPaidCommand,
  ): Promise<MembershipPaymentResponseDto[]> {
    const isOwner = await this.gymStaffService.isGymOwner(
      command.userId,
      command.gymId,
    );
    if (!isOwner) {
      throw new ForbiddenException('User is not a gym owner for this gym');
    }

    const paidAt = command.paidAt ?? new Date();
    const payments = await this.dataSource.transaction(async (manager) => {
      const rows: MembershipPaymentEntity[] = [];
      // Sequential on purpose: one connection, and sorted ids so overlapping batches lock rows in one order.
      for (const gymMembershipId of [...command.membershipIds].sort()) {
        rows.push(
          await this.paymentService.markPaid(manager, {
            gymId: command.gymId,
            gymMembershipId,
            recordedByUserId: command.userId,
            method: command.method,
            paidAt,
            idempotencyKey: `${command.idempotencyKey}:${gymMembershipId}`,
          }),
        );
      }
      return rows;
    });

    return payments.map((payment) => ({
      id: payment.id,
      gymMembershipId: payment.gymMembershipId,
      membershipPlanId: payment.membershipPlanId,
      amountCents: payment.amountCents,
      method: payment.method,
      paidAt: payment.paidAt,
      periodStart: payment.periodStart,
      periodEnd: payment.periodEnd,
      voidedAt: payment.voidedAt,
    }));
  }
}
