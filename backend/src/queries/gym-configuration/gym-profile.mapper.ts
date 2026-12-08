import { GymEntity } from '../../domain/gym/entities/gym.entity';
import { toAvatarUrl } from '../../infrastructure/storage/avatar-url';
import { GymProfileDto } from './dto/gym-profile.dto';

/** The one place a gym row becomes the owner's profile, so no producer can forget a field. */
export function toGymProfileDto(gym: GymEntity): GymProfileDto {
  return {
    id: gym.id,
    name: gym.name,
    description: gym.description,
    location: gym.location,
    timezone: gym.timezone,
    listed: gym.listed,
    latitude: gym.latitude,
    longitude: gym.longitude,
    logoUrl: toAvatarUrl(gym.logoKey),
    status: gym.status,
    createdAt: gym.createdAt,
  };
}
