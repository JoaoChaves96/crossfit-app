import {
  Entity,
  PrimaryColumn,
  Column,
  ManyToOne,
  JoinColumn,
  CreateDateColumn,
  Index,
} from 'typeorm';
import { GymEntity } from '../../gym/entities/gym.entity';
import { GymMembershipEntity } from '../../gym-membership/entities/gym-membership.entity';

export const PAYMENT_METHODS = [
  'cash',
  'mbway',
  'revolut',
  'transfer',
  'other',
] as const;
export type PaymentMethod = (typeof PAYMENT_METHODS)[number];

/**
 * One recorded payment for a member's plan. Euro only, integer cents.
 * Append-only: a mistake is voided, never edited or deleted.
 */
@Entity('membership_payments')
@Index(['gymId', 'idempotencyKey'], { unique: true })
@Index(['gymMembershipId'])
@Index(['gymId', 'paidAt'])
export class MembershipPaymentEntity {
  @PrimaryColumn('uuid')
  id: string;

  @Column('uuid')
  gymId: string;

  @Column('uuid')
  gymMembershipId: string;

  @Column('uuid')
  athleteMembershipPlanId: string;

  @Column('uuid')
  membershipPlanId: string;

  @Column('integer')
  amountCents: number;

  @Column({ type: 'varchar', enum: PAYMENT_METHODS })
  method: PaymentMethod;

  @Column('timestamp')
  paidAt: Date;

  /** Expiry before and after this payment; null for an unlimited plan. */
  @Column('timestamp', { nullable: true })
  periodStart: Date | null;

  @Column('timestamp', { nullable: true })
  periodEnd: Date | null;

  @Column({ type: 'varchar', default: 'manual' })
  source: string;

  @Column('uuid')
  recordedByUserId: string;

  @CreateDateColumn()
  createdAt: Date;

  @Column('varchar')
  idempotencyKey: string;

  @Column('timestamp', { nullable: true })
  voidedAt: Date | null;

  @Column('uuid', { nullable: true })
  voidedByUserId: string | null;

  @Column('varchar', { nullable: true })
  voidReason: string | null;

  @ManyToOne(() => GymEntity)
  @JoinColumn({ name: 'gymId' })
  gym: GymEntity;

  @ManyToOne(() => GymMembershipEntity)
  @JoinColumn({ name: 'gymMembershipId' })
  gymMembership: GymMembershipEntity;
}
