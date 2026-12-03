import { ApiProperty } from '@nestjs/swagger';
import {
  IsString,
  IsOptional,
  IsIn,
  ValidateIf,
  MinLength,
  ValidateNested,
} from 'class-validator';
import { ENABLED_LOCALES } from '../../../infrastructure/i18n/locales';
import type { Locale } from '../../../infrastructure/i18n/locales';
import { Type } from 'class-transformer';
import { UpdateNotificationPreferencesDto } from '../../../queries/user/dto/notification-preferences.dto';

export class UpdateUserProfileDto {
  @ApiProperty({
    description: 'New display name for the user',
    minLength: 1,
    required: false,
  })
  @IsString()
  @MinLength(1)
  @IsOptional()
  name?: string;

  @ApiProperty({
    description: 'Preferred language',
    enum: ENABLED_LOCALES,
    required: false,
  })
  @ValidateIf((_, v) => v !== undefined)
  @IsIn([...ENABLED_LOCALES])
  locale?: Locale;

  @ApiProperty({
    description: 'Notification preferences (partial update)',
    required: false,
    type: UpdateNotificationPreferencesDto,
  })
  @ValidateNested()
  @Type(() => UpdateNotificationPreferencesDto)
  @IsOptional()
  notificationPreferences?: UpdateNotificationPreferencesDto;
}
