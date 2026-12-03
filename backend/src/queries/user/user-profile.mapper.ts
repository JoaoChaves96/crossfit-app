import { UserEntity } from '../../domain/user/entities/user.entity';
import { toAvatarUrl } from '../../infrastructure/storage/avatar-url';
import { resolveLocale } from '../../infrastructure/i18n/locales';
import { UserProfileDto } from './dto/user-profile.dto';

export function toUserProfileDto(user: UserEntity): UserProfileDto {
  return {
    id: user.id,
    name: user.name,
    avatarUrl: toAvatarUrl(user.avatarKey),
    email: user.email,
    locale: user.locale === null ? null : resolveLocale(user.locale),
    notificationPreferences: user.notificationPreferences,
    createdAt: user.createdAt,
  };
}
