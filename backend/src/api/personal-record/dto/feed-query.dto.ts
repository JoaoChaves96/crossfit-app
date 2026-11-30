import { ApiPropertyOptional } from '@nestjs/swagger';
import { Type } from 'class-transformer';
import {
  IsDateString,
  IsIn,
  IsInt,
  IsOptional,
  Max,
  Min,
} from 'class-validator';

export const FEED_DEFAULT_LIMIT = 50;
export const FEED_MAX_LIMIT = 100;

/**
 * Query parameters for GET /api/athletes/me/records/feed.
 * Must stay a real class: an inline `@Query()` type literal validates nothing.
 */
export class FeedQueryDto {
  @ApiPropertyOptional({
    enum: ['weightlifting', 'girls', 'heroes'],
    description: 'Only return rows of movements in this category',
  })
  @IsOptional()
  @IsIn(['weightlifting', 'girls', 'heroes'])
  category?: 'weightlifting' | 'girls' | 'heroes';

  @ApiPropertyOptional({
    type: Number,
    minimum: 1,
    maximum: FEED_MAX_LIMIT,
    default: FEED_DEFAULT_LIMIT,
    description: 'Page size (1-100, default 50)',
  })
  @IsOptional()
  @Type(() => Number)
  @IsInt()
  @Min(1)
  @Max(FEED_MAX_LIMIT)
  limit?: number;

  @ApiPropertyOptional({
    type: String,
    format: 'date-time',
    example: '2026-11-30T10:00:00.000Z',
    description:
      'Cursor: only rows logged strictly before this ISO date-time. Pass the previous page nextBefore.',
  })
  @IsOptional()
  @IsDateString({ strict: true })
  before?: string;
}
