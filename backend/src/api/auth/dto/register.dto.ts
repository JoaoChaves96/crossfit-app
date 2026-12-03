import { ApiProperty } from '@nestjs/swagger';
import {
  IsEmail,
  IsIn,
  ValidateIf,
  IsOptional,
  IsString,
  MinLength,
} from 'class-validator';
import { ENABLED_LOCALES } from '../../../infrastructure/i18n/locales';
import type { Locale } from '../../../infrastructure/i18n/locales';

export class RegisterDto {
  @ApiProperty({
    description: 'User email address',
    example: 'user@example.com',
  })
  @IsEmail()
  email: string;

  @ApiProperty({
    description: 'User password (minimum 1 character)',
    example: 'secret123',
  })
  @IsString()
  @MinLength(1)
  password: string;

  @ApiProperty({
    description: 'User full name',
    example: 'Jane Doe',
  })
  @IsString()
  @MinLength(1)
  name: string;

  @ApiProperty({
    description: 'Preferred language',
    enum: ENABLED_LOCALES,
    required: false,
  })
  @ValidateIf((_, v) => v !== undefined)
  @IsIn([...ENABLED_LOCALES])
  locale?: Locale;
}
