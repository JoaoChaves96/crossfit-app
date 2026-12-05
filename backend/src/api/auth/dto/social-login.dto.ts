import { ApiProperty, ApiPropertyOptional } from '@nestjs/swagger';
import { IsIn, IsOptional, IsString, MinLength } from 'class-validator';
import { ENABLED_LOCALES } from '../../../infrastructure/i18n/locales';
import type { Locale } from '../../../infrastructure/i18n/locales';

export class SocialLoginDto {
  @ApiProperty({
    description: 'The identity provider. Only Google is supported.',
    enum: ['google'],
    example: 'google',
  })
  @IsIn(['google'])
  provider: 'google';

  @ApiProperty({
    description: "The ID token (JWT) Google's sign-in button returned",
    example: 'eyJhbGciOiJSUzI1NiIsImtpZCI6...',
  })
  @IsString()
  @MinLength(1)
  idToken: string;

  @ApiPropertyOptional({
    description:
      "The new user's language, used only when this sign-in creates an account",
    enum: ENABLED_LOCALES,
    example: 'pt-PT',
  })
  @IsOptional()
  @IsIn([...ENABLED_LOCALES])
  locale?: Locale;
}
