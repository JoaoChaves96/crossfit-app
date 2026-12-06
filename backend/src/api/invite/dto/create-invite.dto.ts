import { IsEmail, IsIn, IsOptional, IsUUID, ValidateIf } from 'class-validator';
import { ApiProperty } from '@nestjs/swagger';
import { ENABLED_LOCALES } from '../../../infrastructure/i18n/locales';
import type { Locale } from '../../../infrastructure/i18n/locales';

export class CreateInviteDto {
  @ApiProperty({
    description: 'Email address of the person to invite',
    example: 'athlete@example.com',
  })
  @IsEmail()
  inviteeEmail: string;

  @ApiProperty({
    description:
      "Language of the invite email. Defaults to the inviter's language.",
    enum: ENABLED_LOCALES,
    required: false,
  })
  @ValidateIf((_, v) => v !== undefined)
  @IsIn([...ENABLED_LOCALES])
  locale?: Locale;

  @ApiProperty({
    description:
      'Membership plan to activate when the invite is accepted (its cycle starts then). ' +
      'Owner only: a coach sending it gets 403. Must be an active plan of this gym.',
    required: false,
    format: 'uuid',
  })
  @IsOptional()
  @IsUUID()
  membershipPlanId?: string;
}
