import { UserEntity } from '../../domain/user/entities/user.entity';
import { toAvatarUrl } from '../../infrastructure/storage/avatar-url';
import { UserProfileDto } from './dto/user-profile.dto';

export function toUserProfileDto(user: UserEntity): UserProfileDto {
  return {
    id: user.id,
    name: user.name,
    avatarUrl: toAvatarUrl(user.avatarKey),
    email: user.email,
    notificationPreferences: user.notificationPreferences,
    createdAt: user.createdAt,
  };
}
