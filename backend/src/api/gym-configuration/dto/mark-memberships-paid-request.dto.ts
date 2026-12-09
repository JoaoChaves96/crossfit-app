import { ApiProperty, ApiPropertyOptional } from '@nestjs/swagger';
import {
  ArrayMaxSize,
  ArrayMinSize,
  ArrayUnique,
  IsArray,
  IsDateString,
  IsEnum,
  IsOptional,
  IsUUID,
} from 'class-validator';
import { PAYMENT_METHODS } from '../../../domain/membership-payment/entities/membership-payment.entity';
import type { PaymentMethod } from '../../../domain/membership-payment/entities/membership-payment.entity';

export class MarkMembershipsPaidRequestDto {
  @ApiProperty({
    type: [String],
    format: 'uuid',
    minItems: 1,
    maxItems: 200,
    description: 'Gym membership ids to mark paid. No duplicates.',
  })
  @IsArray()
  @ArrayMinSize(1)
  @ArrayMaxSize(200)
  @ArrayUnique()
  @IsUUID('all', { each: true })
  membershipIds: string[];

  @ApiProperty({ enum: PAYMENT_METHODS, example: 'mbway' })
  @IsEnum(PAYMENT_METHODS)
  method: PaymentMethod;

  @ApiProperty({
    format: 'uuid',
    description:
      'Client-generated key for the whole batch. Repeating it returns the earlier records and changes nothing.',
  })
  @IsUUID()
  idempotencyKey: string;

  @ApiPropertyOptional({
    type: String,
    example: '2026-12-01T00:00:00.000Z',
    description: 'When the members paid. Defaults to now; not in the future.',
  })
  @IsOptional()
  @IsDateString({ strict: true })
  paidAt?: string;
}
