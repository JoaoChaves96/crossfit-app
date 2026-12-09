import { ApiProperty, ApiPropertyOptional } from '@nestjs/swagger';
import {
  IsDateString,
  IsEnum,
  IsInt,
  IsOptional,
  IsUUID,
  Max,
  Min,
} from 'class-validator';
import { PAYMENT_METHODS } from '../../../domain/membership-payment/entities/membership-payment.entity';
import type { PaymentMethod } from '../../../domain/membership-payment/entities/membership-payment.entity';

export class MarkPaidRequestDto {
  @ApiProperty({ enum: PAYMENT_METHODS, example: 'mbway' })
  @IsEnum(PAYMENT_METHODS)
  method: PaymentMethod;

  @ApiProperty({
    format: 'uuid',
    description:
      'Client-generated key. Repeating it for the same member returns the first record and changes nothing; using it for a different member of the gym is a 409.',
  })
  @IsUUID()
  idempotencyKey: string;

  @ApiPropertyOptional({
    type: Number,
    example: 4500,
    description: 'Amount in euro cents. Defaults to the plan price.',
  })
  @IsOptional()
  @IsInt()
  @Min(0)
  @Max(2147483647)
  amountCents?: number;

  @ApiPropertyOptional({
    type: String,
    example: '2026-12-01T00:00:00.000Z',
    description: 'When the member paid. Defaults to now; not in the future.',
  })
  @IsOptional()
  @IsDateString({ strict: true })
  paidAt?: string;
}
