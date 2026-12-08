import { Injectable, NotFoundException } from '@nestjs/common';
import { GymService } from '../../domain/gym/gym.service';
import { GymProfileDto } from './dto/gym-profile.dto';
import { toGymProfileDto } from './gym-profile.mapper';

@Injectable()
export class GetGymProfileService {
  constructor(private readonly gymService: GymService) {}

  async getProfile(gymId: string): Promise<GymProfileDto> {
    const gym = await this.gymService.getGymById(gymId);

    if (!gym) {
      throw new NotFoundException(`Gym with id ${gymId} not found`);
    }

    return toGymProfileDto(gym);
  }
}
