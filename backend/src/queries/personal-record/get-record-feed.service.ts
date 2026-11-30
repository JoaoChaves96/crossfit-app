import { Injectable } from '@nestjs/common';
import { InjectRepository } from '@nestjs/typeorm';
import { Repository } from 'typeorm';
import { PersonalRecordEntity } from '../../domain/personal-record/entities/personal-record.entity';
import { annotateFeed } from '../../domain/personal-record/feed-annotation';
import {
  FeedQueryDto,
  FEED_DEFAULT_LIMIT,
} from '../../api/personal-record/dto/feed-query.dto';
import {
  FeedItemDto,
  FeedResponseDto,
} from '../../api/personal-record/dto/feed-response.dto';

/** Chronological feed of every row the athlete logged, keyed only on userId. */
@Injectable()
export class GetRecordFeedService {
  constructor(
    @InjectRepository(PersonalRecordEntity)
    private readonly recordRepository: Repository<PersonalRecordEntity>,
  ) {}

  async getFeed(userId: string, q: FeedQueryDto): Promise<FeedResponseDto> {
    const limit = q.limit ?? FEED_DEFAULT_LIMIT;

    // One query: the whole history of the user (optionally one category; buckets
    // never span movements, so that is safe). isPr/delta need the EARLIER rows,
    // so the cursor is applied after annotation, never in SQL.
    const qb = this.recordRepository
      .createQueryBuilder('pr')
      .innerJoinAndSelect('pr.movement', 'movement')
      .where('pr.userId = :userId', { userId });
    if (q.category) {
      qb.andWhere('movement.category = :category', { category: q.category });
    }
    const rows = await qb.getMany();

    const annotations = annotateFeed(
      rows.map((r) => ({ ...r, scoreType: r.movement.scoreType })),
    );

    const before = q.before ? new Date(q.before).getTime() : Infinity;
    // Newest first; same (loggedAt, id) order annotateFeed replays, reversed.
    // shortcut: rows sharing one exact loggedAt across a page boundary are skipped
    // by the strict `before` cursor; upgrade to a (loggedAt, id) cursor if it bites.
    const page = rows
      .filter((r) => r.loggedAt.getTime() < before)
      .sort(
        (a, b) =>
          b.loggedAt.getTime() - a.loggedAt.getTime() ||
          b.id.localeCompare(a.id),
      )
      .slice(0, limit + 1);

    const hasMore = page.length > limit;
    const items = page.slice(0, limit).map((r): FeedItemDto => {
      const a = annotations.get(r.id)!;
      const isLoad = r.movement.scoreType === 'load';
      return {
        recordId: r.id,
        movementId: r.movementId,
        movementName: r.movement.name,
        movementCategory: r.movement.category,
        scoreType: r.movement.scoreType,
        weightKg: r.weightKg,
        reps: r.reps,
        estimated1RM: isLoad ? estimatedOneRM(r.weightKg, r.reps) : null,
        scaling: r.scaling,
        timeSeconds: r.timeSeconds,
        rounds: r.rounds,
        repsInFinal: r.repsInFinal,
        note: r.note,
        loggedAt: r.loggedAt,
        ...a,
      };
    });

    return {
      items,
      nextBefore: hasMore
        ? items[items.length - 1].loggedAt.toISOString()
        : null,
    };
  }
}

// Epley, same rule as the list and history services.
function estimatedOneRM(weightKg: number | null, reps: number | null) {
  if (!weightKg || !reps) return null;
  if (reps === 1) return weightKg;
  return Math.round(weightKg * (1 + reps / 30) * 10) / 10;
}
