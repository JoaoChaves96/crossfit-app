import { ApiProperty } from '@nestjs/swagger';
import { PAYMENT_METHODS } from '../../../domain/membership-payment/entities/membership-payment.entity';

export class MembershipPaymentResponseDto {
  @ApiProperty({ format: 'uuid' })
  id: string;

  @ApiProperty({ format: 'uuid' })
  gymMembershipId: string;

  @ApiProperty({ format: 'uuid' })
  membershipPlanId: string;

  @ApiProperty({ example: 4500, description: 'Euro cents' })
  amountCents: number;

  @ApiProperty({ enum: PAYMENT_METHODS })
  method: string;

  @ApiProperty({ example: '2026-12-01T00:00:00.000Z' })
  paidAt: Date;

  @ApiProperty({
    type: Date,
    nullable: true,
    description: 'Plan expiry before this payment; null for an unlimited plan',
  })
  periodStart: Date | null;

  @ApiProperty({
    type: Date,
    nullable: true,
    description: 'Plan expiry after this payment; null for an unlimited plan',
  })
  periodEnd: Date | null;

  @ApiProperty({
    type: Date,
    nullable: true,
    description: 'Set when the payment was voided',
  })
  voidedAt: Date | null;
}
