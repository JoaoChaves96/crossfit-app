import { ApiProperty } from '@nestjs/swagger';
import { IsString, MinLength } from 'class-validator';

export class VerifyEmailDto {
  @ApiProperty({
    description: 'The token from the verification link',
    example: 'k7Qd3Zk1t0m9vY6bF2sN8pR4wJ5xL1cH0aT7uE3gQ2i',
  })
  @IsString()
  @MinLength(1)
  token: string;
}
