import { ApiProperty } from '@nestjs/swagger';

export type SeriesSkipReason =
  | 'not_published'
  | 'capacity_below_booked'
  | 'invalid_time'
  | 'failed';

export class SkippedClassDto {
  @ApiProperty({
    example: 'uuid-class-id',
    description: 'Unique identifier of the skipped class',
  })
  classId: string;

  @ApiProperty({
    example: '2026-06-08',
    description: 'Scheduled date of the skipped class',
  })
  scheduledDate: string;

  @ApiProperty({
    example: 'not_published',
    description:
      'Reason the class was skipped: not_published (in progress, completed, archived), capacity_below_booked (capacity less than current bookings), invalid_time (new time does not exist in gym timezone), or failed (unexpected error during deletion)',
    enum: ['not_published', 'capacity_below_booked', 'invalid_time', 'failed'],
  })
  reason: SeriesSkipReason;
}

export class CancelFollowingSeriesResponseDto {
  @ApiProperty({
    example: 11,
    description: 'Number of classes successfully cancelled',
  })
  cancelled: number;

  @ApiProperty({
    type: [SkippedClassDto],
    description: 'Array of classes that were skipped with reasons',
  })
  skipped: SkippedClassDto[];
}
