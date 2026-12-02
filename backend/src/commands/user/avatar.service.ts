import {
  BadRequestException,
  Inject,
  Injectable,
  NotFoundException,
} from '@nestjs/common';
import { randomUUID } from 'crypto';
import { UserService } from '../../domain/user/user.service';
import {
  AVATAR_STORAGE_TOKEN,
  type AvatarStorage,
} from '../../infrastructure/storage/storage.types';
import { toUserProfileDto } from '../../queries/user/user-profile.mapper';
import { UserProfileDto } from '../../queries/user/dto/user-profile.dto';
import { AvatarUploadUrlDto } from './dto/avatar-upload-url.dto';

export const AVATAR_CONTENT_TYPES: Record<string, string> = {
  'image/jpeg': 'jpg',
  'image/webp': 'webp',
};
export const AVATAR_MAX_BYTES = 2 * 1024 * 1024;

const KEY_SHAPE = /^avatars\/([0-9a-f-]{36})\/[0-9a-f-]{36}\.(jpg|webp)$/;

@Injectable()
export class AvatarService {
  constructor(
    private readonly userService: UserService,
    @Inject(AVATAR_STORAGE_TOKEN) private readonly storage: AvatarStorage,
  ) {}

  async createUploadUrl(
    userId: string,
    contentType: string,
    sizeBytes: number,
  ): Promise<AvatarUploadUrlDto> {
    // The key is always server-built: the user id in it is what confirm() checks ownership against.
    const key = `avatars/${userId}/${randomUUID()}.${AVATAR_CONTENT_TYPES[contentType]}`;
    return {
      key,
      uploadUrl: await this.storage.presignUpload(key, contentType, sizeBytes),
    };
  }

  async setAvatar(userId: string, key: string): Promise<UserProfileDto> {
    if (KEY_SHAPE.exec(key)?.[1] !== userId) {
      throw new BadRequestException('That avatar key does not belong to you');
    }
    return this.replace(userId, key);
  }

  removeAvatar(userId: string): Promise<UserProfileDto> {
    return this.replace(userId, null);
  }

  private async replace(
    userId: string,
    key: string | null,
  ): Promise<UserProfileDto> {
    const user = await this.userService.getUserById(userId);
    if (!user) throw new NotFoundException(`User ${userId} not found`);

    const previous = user.avatarKey;
    user.avatarKey = key;
    const saved = await this.userService.saveUser(user);

    if (previous && previous !== key) await this.storage.delete(previous);
    return toUserProfileDto(saved);
  }
}
