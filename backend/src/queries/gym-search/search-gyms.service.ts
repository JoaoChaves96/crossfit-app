import { Injectable } from '@nestjs/common';
import { InjectRepository } from '@nestjs/typeorm';
import { Repository } from 'typeorm';
import { GymEntity } from '../../domain/gym/entities/gym.entity';
import { toAvatarUrl } from '../../infrastructure/storage/avatar-url';
import { GymSearchResultDto } from './dto/gym-search-result.dto';

const MAX_RESULTS = 20;

/** Escapes LIKE wildcards so `%`, `_` and `\` in the query match themselves. */
function escapeLike(text: string): string {
  return text.replace(/[\\%_]/g, (c) => `\\${c}`);
}

@Injectable()
export class SearchGymsService {
  constructor(
    @InjectRepository(GymEntity)
    private readonly gyms: Repository<GymEntity>,
  ) {}

  /**
   * The one deliberate cross-gym read. Returns only gyms an owner has listed
   * AND that are active, as a fixed five-field projection.
   *
   * shortcut: case-insensitive only, not accent-insensitive ("Ginasio" does not
   * find "Ginásio"); upgrade with the unaccent extension if boxes ask.
   */
  async search(q: string): Promise<GymSearchResultDto[]> {
    const pattern = `%${escapeLike(q)}%`;
    return this.gyms
      .createQueryBuilder('gym')
      .select([
        'gym.id',
        'gym.name',
        'gym.description',
        'gym.location',
        'gym.logoKey',
      ])
      .where('gym.listed = true')
      .andWhere("gym.status = 'active'")
      .andWhere(
        "(gym.name ILIKE :pattern ESCAPE '\\' OR gym.location ILIKE :pattern ESCAPE '\\')",
        { pattern },
      )
      .orderBy('gym.name', 'ASC')
      .limit(MAX_RESULTS)
      .getMany()
      .then((rows) =>
        rows.map((g) => ({
          id: g.id,
          name: g.name,
          description: g.description,
          location: g.location,
          logoUrl: toAvatarUrl(g.logoKey),
        })),
      );
  }
}
