import {
  BadRequestException,
  ForbiddenException,
  Injectable,
  NotFoundException,
} from '@nestjs/common';
import { EntityManager } from 'typeorm';
import { v4 as uuid } from 'uuid';
import { GymMembershipEntity } from '../gym-membership/entities/gym-membership.entity';
import { AthleteMembershipPlanEntity } from '../athlete-membership-plan/entities/athlete-membership-plan.entity';
import { MembershipPlanEntity } from '../membership-plan/entities/membership-plan.entity';
import { expiryAfterPayment } from '../athlete-membership-plan/billing-cycle';
import {
  MembershipPaymentEntity,
  PaymentMethod,
} from './entities/membership-payment.entity';

export interface MarkPaidInput {
  gymId: string;
  gymMembershipId: string;
  recordedByUserId: string;
  amountCents?: number;
  method: PaymentMethod;
  paidAt: Date;
  idempotencyKey: string;
}

/**
 * The only place that moves a plan's expiry for a payment. Every method runs
 * inside the caller's transaction, so a batch is all-or-nothing.
 */
@Injectable()
export class MembershipPaymentService {
  async markPaid(
    manager: EntityManager,
    input: MarkPaidInput,
  ): Promise<MembershipPaymentEntity> {
    const now = new Date();
    if (input.paidAt.getTime() > now.getTime()) {
      throw new BadRequestException('paidAt cannot be in the future');
    }

    const existing = await this.findByKey(manager, input);
    if (existing) return existing;

    const membership = await manager.findOne(GymMembershipEntity, {
      where: { id: input.gymMembershipId },
    });
    if (!membership) throw new NotFoundException('Gym membership not found');
    if (membership.gymId !== input.gymId) {
      throw new ForbiddenException('Membership does not belong to this gym');
    }

    // Locked so two payments racing on one member cannot both extend from the same expiry.
    const plan = await manager.findOne(AthleteMembershipPlanEntity, {
      where: { gymMembershipId: input.gymMembershipId },
      order: { startedAt: 'DESC' },
      lock: { mode: 'pessimistic_write' },
    });
    if (!plan) throw new NotFoundException('Member has no membership plan');
    const catalogPlan = await manager.findOneOrFail(MembershipPlanEntity, {
      where: { id: plan.membershipPlanId },
    });

    const result = expiryAfterPayment(
      plan.expiresAt,
      input.paidAt,
      now,
      catalogPlan.billingCycle,
    );
    if (result.outcome === 'too_old') {
      throw new BadRequestException(
        'paidAt is too long ago to cover any period',
      );
    }

    const payment = manager.create(MembershipPaymentEntity, {
      id: uuid(),
      gymId: input.gymId,
      gymMembershipId: input.gymMembershipId,
      athleteMembershipPlanId: plan.id,
      membershipPlanId: plan.membershipPlanId,
      amountCents: input.amountCents ?? catalogPlan.pricing,
      method: input.method,
      paidAt: input.paidAt,
      periodStart: plan.expiresAt,
      periodEnd: result.outcome === 'moved' ? result.next : null,
      source: 'manual',
      recordedByUserId: input.recordedByUserId,
      idempotencyKey: input.idempotencyKey,
    });

    // ON CONFLICT DO NOTHING: a concurrent request with the same key must not
    // abort the caller's transaction with a unique violation.
    const insert = await manager
      .createQueryBuilder()
      .insert()
      .into(MembershipPaymentEntity)
      .values(payment)
      .orIgnore()
      .returning('id')
      .execute();
    if (insert.raw.length === 0) {
      return (await this.findByKey(manager, input))!;
    }

    if (result.outcome === 'moved') plan.expiresAt = result.next;
    plan.status = 'active';
    plan.autoRoll = false;
    plan.autoRollCount = 0;
    await manager.save(AthleteMembershipPlanEntity, plan);

    return (await manager.findOneOrFail(MembershipPaymentEntity, {
      where: { id: payment.id },
    }));
  }

  private findByKey(manager: EntityManager, input: MarkPaidInput) {
    return manager.findOne(MembershipPaymentEntity, {
      where: { gymId: input.gymId, idempotencyKey: input.idempotencyKey },
    });
  }
}
