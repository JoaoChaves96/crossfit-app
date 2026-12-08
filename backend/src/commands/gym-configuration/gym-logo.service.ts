import {
  BadRequestException,
  Inject,
  Injectable,
  NotFoundException,
} from '@nestjs/common';
import { randomUUID } from 'crypto';
import { GymService } from '../../domain/gym/gym.service';
import {
  AVATAR_STORAGE_TOKEN,
  type AvatarStorage,
} from '../../infrastructure/storage/storage.types';
import { GymProfileDto } from '../../queries/gym-configuration/dto/gym-profile.dto';
import { toGymProfileDto } from '../../queries/gym-configuration/gym-profile.mapper';
import { AvatarUploadUrlDto } from '../user/dto/avatar-upload-url.dto';
import { AVATAR_CONTENT_TYPES } from '../user/avatar.service';

const KEY_SHAPE = /^gym-logos\/([0-9a-f-]{36})\/[0-9a-f-]{36}\.(jpg|webp)$/;

/** A box's avatar: same storage seam, content types and size cap as a profile photo. */
@Injectable()
export class GymLogoService {
  constructor(
    private readonly gymService: GymService,
    @Inject(AVATAR_STORAGE_TOKEN) private readonly storage: AvatarStorage,
  ) {}

  async createUploadUrl(
    gymId: string,
    contentType: string,
    sizeBytes: number,
  ): Promise<AvatarUploadUrlDto> {
    // Server-built: the gym id in the key is what setLogo() checks against.
    const key = `gym-logos/${gymId}/${randomUUID()}.${AVATAR_CONTENT_TYPES[contentType]}`;
    return {
      key,
      uploadUrl: await this.storage.presignUpload(key, contentType, sizeBytes),
    };
  }

  async setLogo(gymId: string, key: string): Promise<GymProfileDto> {
    if (KEY_SHAPE.exec(key)?.[1] !== gymId) {
      throw new BadRequestException(
        'That logo key does not belong to this gym',
      );
    }
    return this.replace(gymId, key);
  }

  removeLogo(gymId: string): Promise<GymProfileDto> {
    return this.replace(gymId, null);
  }

  private async replace(
    gymId: string,
    key: string | null,
  ): Promise<GymProfileDto> {
    const gym = await this.gymService.getGymById(gymId);
    if (!gym) throw new NotFoundException(`Gym with id ${gymId} not found`);

    const previous = gym.logoKey;
    gym.logoKey = key;
    const saved = await this.gymService.saveGym(gym);

    if (previous && previous !== key) await this.storage.delete(previous);
    return toGymProfileDto(saved);
  }
}
