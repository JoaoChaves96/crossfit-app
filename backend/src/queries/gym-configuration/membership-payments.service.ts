import {
  BadRequestException,
  Injectable,
  NotFoundException,
} from '@nestjs/common';
import { InjectRepository } from '@nestjs/typeorm';
import { And, In, LessThan, MoreThanOrEqual, Repository } from 'typeorm';
import { MembershipPaymentEntity } from '../../domain/membership-payment/entities/membership-payment.entity';
import { GymMembershipEntity } from '../../domain/gym-membership/entities/gym-membership.entity';
import { MembershipPlanEntity } from '../../domain/membership-plan/entities/membership-plan.entity';
import { UserEntity } from '../../domain/user/entities/user.entity';
import { GymEntity } from '../../domain/gym/entities/gym.entity';
import { resolveZonedStart } from '../../domain/shared/zoned-time';
import { MembershipPaymentItemDto } from './dto/membership-payment-item.dto';
import { GymPaymentsMonthResponseDto } from './dto/gym-payments-month-response.dto';

const MONTH = /^(\d{4})-(0[1-9]|1[0-2])$/;

@Injectable()
export class MembershipPaymentsQueryService {
  constructor(
    @InjectRepository(MembershipPaymentEntity)
    private readonly paymentRepository: Repository<MembershipPaymentEntity>,
    @InjectRepository(GymMembershipEntity)
    private readonly membershipRepository: Repository<GymMembershipEntity>,
    @InjectRepository(MembershipPlanEntity)
    private readonly planRepository: Repository<MembershipPlanEntity>,
    @InjectRepository(UserEntity)
    private readonly userRepository: Repository<UserEntity>,
    @InjectRepository(GymEntity)
    private readonly gymRepository: Repository<GymEntity>,
  ) {}

  /** A member's payments, newest first, voided rows included. */
  async getMemberPayments(
    gymId: string,
    membershipId: string,
  ): Promise<MembershipPaymentItemDto[]> {
    const memberships = await this.membershipRepository.find({
      where: { gymId, id: membershipId },
      relations: ['user'],
    });
    if (memberships.length === 0) {
      throw new NotFoundException(`Membership ${membershipId} not found`);
    }
    const rows = await this.paymentRepository.find({
      where: { gymId, gymMembershipId: membershipId },
      order: { paidAt: 'DESC', createdAt: 'DESC' },
    });
    return this.toItems(gymId, rows, memberships);
  }

  /** The gym's payments for a calendar month in the gym's own timezone. */
  async getMonth(
    gymId: string,
    month: string,
  ): Promise<GymPaymentsMonthResponseDto> {
    const match = MONTH.exec(month);
    if (!match) {
      throw new BadRequestException('month must be YYYY-MM');
    }
    const gym = await this.gymRepository.findOne({ where: { id: gymId } });
    if (!gym) {
      throw new NotFoundException(`Gym ${gymId} not found`);
    }

    const next = new Date(Date.UTC(Number(match[1]), Number(match[2]), 1))
      .toISOString()
      .slice(0, 7);
    // Instants, passed as Dates: paidAt is a naive `timestamp` written from a
    // Date, and the driver serialises these bounds the same way it wrote it.
    const start = resolveZonedStart(`${month}-01`, '00:00', gym.timezone);
    const end = resolveZonedStart(`${next}-01`, '00:00', gym.timezone);

    const rows = await this.paymentRepository.find({
      where: { gymId, paidAt: And(MoreThanOrEqual(start), LessThan(end)) },
      order: { paidAt: 'DESC', createdAt: 'DESC' },
    });
    const memberships = await this.loadMemberships(gymId, rows);
    const payments = await this.toItems(gymId, rows, memberships);
    const totalCents = payments.reduce(
      (sum, p) => (p.voidedAt ? sum : sum + p.amountCents),
      0,
    );
    return { month, totalCents, payments };
  }

  private loadMemberships(gymId: string, rows: MembershipPaymentEntity[]) {
    const ids = [...new Set(rows.map((r) => r.gymMembershipId))];
    if (ids.length === 0) return Promise.resolve([]);
    return this.membershipRepository.find({
      where: { gymId, id: In(ids) },
      relations: ['user'],
    });
  }

  private async toItems(
    gymId: string,
    rows: MembershipPaymentEntity[],
    memberships: GymMembershipEntity[],
  ): Promise<MembershipPaymentItemDto[]> {
    if (rows.length === 0) return [];
    const planIds = [...new Set(rows.map((r) => r.membershipPlanId))];
    const userIds = [...new Set(rows.map((r) => r.recordedByUserId))];
    const [plans, users] = await Promise.all([
      this.planRepository.find({ where: { gymId, id: In(planIds) } }),
      this.userRepository.find({ where: { id: In(userIds) } }),
    ]);
    const memberName = new Map(memberships.map((m) => [m.id, m.user.name]));
    const planName = new Map(plans.map((p) => [p.id, p.name]));
    const userName = new Map(users.map((u) => [u.id, u.name]));

    return rows.map((r) => ({
      id: r.id,
      gymMembershipId: r.gymMembershipId,
      memberName: memberName.get(r.gymMembershipId) ?? '',
      planName: planName.get(r.membershipPlanId) ?? null,
      amountCents: r.amountCents,
      method: r.method,
      paidAt: r.paidAt,
      periodStart: r.periodStart,
      periodEnd: r.periodEnd,
      voidedAt: r.voidedAt,
      recordedByName: userName.get(r.recordedByUserId) ?? '',
    }));
  }
}
