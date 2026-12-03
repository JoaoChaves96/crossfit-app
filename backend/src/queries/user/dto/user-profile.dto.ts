import { ApiProperty } from '@nestjs/swagger';
import { ENABLED_LOCALES } from '../../../infrastructure/i18n/locales';
import { NotificationPreferencesDto } from './notification-preferences.dto';

export class UserProfileDto {
  @ApiProperty({ description: 'Unique user identifier (UUID)' })
  id: string;

  @ApiProperty({ description: 'Display name of the user' })
  name: string;

  @ApiProperty({
    type: String,
    nullable: true,
    description: 'Public URL of the profile photo, or null when none is set',
  })
  avatarUrl: string | null;

  @ApiProperty({ description: 'Email address of the user (read-only)' })
  email: string;

  @ApiProperty({
    type: String,
    nullable: true,
    enum: ENABLED_LOCALES,
    description: 'Preferred language, or null when not chosen yet',
  })
  locale: string | null;

  @ApiProperty({
    description: 'Notification preferences',
    type: NotificationPreferencesDto,
  })
  notificationPreferences: NotificationPreferencesDto;

  @ApiProperty({ description: 'Date the user account was created' })
  createdAt: Date;
}
