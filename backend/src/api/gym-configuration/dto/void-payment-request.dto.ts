import { ApiPropertyOptional } from '@nestjs/swagger';
import { IsOptional, IsString, MaxLength } from 'class-validator';

export class VoidPaymentRequestDto {
  @ApiPropertyOptional({ type: String, maxLength: 200, example: 'Recorded for the wrong member' })
  @IsOptional()
  @IsString()
  @MaxLength(200)
  reason?: string;
}
