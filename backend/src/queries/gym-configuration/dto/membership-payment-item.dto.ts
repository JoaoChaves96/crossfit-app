import { ApiProperty } from '@nestjs/swagger';
import { PAYMENT_METHODS } from '../../../domain/membership-payment/entities/membership-payment.entity';
import type { PaymentMethod } from '../../../domain/membership-payment/entities/membership-payment.entity';

export class MembershipPaymentItemDto {
  @ApiProperty({ example: 'uuid-payment-id' })
  id: string;

  @ApiProperty({ example: 'uuid-membership-id', description: 'Gym membership the payment belongs to' })
  gymMembershipId: string;

  @ApiProperty({ example: 'Jane Doe' })
  memberName: string;

  @ApiProperty({ type: String, nullable: true, example: 'Unlimited', description: 'Plan name, null if the plan no longer resolves' })
  planName: string | null;

  @ApiProperty({ example: 4500, description: 'Amount in euro cents' })
  amountCents: number;

  @ApiProperty({ enum: PAYMENT_METHODS, example: 'mbway' })
  method: PaymentMethod;

  @ApiProperty({ example: '2026-12-01T10:00:00.000Z' })
  paidAt: Date;

  @ApiProperty({ type: Date, nullable: true, description: 'Plan expiry before the payment; null for an unlimited plan' })
  periodStart: Date | null;

  @ApiProperty({ type: Date, nullable: true, description: 'Plan expiry after the payment; null for an unlimited plan' })
  periodEnd: Date | null;

  @ApiProperty({ type: Date, nullable: true, description: 'Set when the payment was voided' })
  voidedAt: Date | null;

  @ApiProperty({ example: 'Owner Name' })
  recordedByName: string;
}
