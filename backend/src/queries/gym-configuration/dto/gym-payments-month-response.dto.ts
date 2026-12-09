import { ApiProperty } from '@nestjs/swagger';
import { MembershipPaymentItemDto } from './membership-payment-item.dto';

export class GymPaymentsMonthResponseDto {
  @ApiProperty({ example: '2026-12', description: 'Calendar month in the gym timezone' })
  month: string;

  @ApiProperty({ example: 13500, description: 'Sum of non-voided payments, euro cents' })
  totalCents: number;

  @ApiProperty({ type: [MembershipPaymentItemDto], description: 'Payments in the month, newest first, voided included' })
  payments: MembershipPaymentItemDto[];
}
