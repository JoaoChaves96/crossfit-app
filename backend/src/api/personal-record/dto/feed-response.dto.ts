import { ApiProperty } from '@nestjs/swagger';

export class FeedItemDto {
  @ApiProperty({ description: 'Record ID' })
  recordId: string;

  @ApiProperty({ description: 'Movement ID' })
  movementId: string;

  @ApiProperty({ description: 'Movement name', example: 'Back Squat' })
  movementName: string;

  @ApiProperty({
    description: 'Movement category',
    enum: ['weightlifting', 'girls', 'heroes'],
  })
  movementCategory: 'weightlifting' | 'girls' | 'heroes';

  @ApiProperty({
    description: 'Movement score type',
    enum: ['load', 'time', 'rounds_reps'],
  })
  scoreType: 'load' | 'time' | 'rounds_reps';

  @ApiProperty({ type: Number, nullable: true, description: 'Load: kg' })
  weightKg: number | null;

  @ApiProperty({ type: Number, nullable: true, description: 'Load: reps' })
  reps: number | null;

  @ApiProperty({
    type: Number,
    nullable: true,
    description: 'Load: estimated 1RM (Epley)',
  })
  estimated1RM: number | null;

  @ApiProperty({
    enum: ['rx', 'scaled'],
    type: String,
    nullable: true,
    description: 'Benchmarks: scaling',
  })
  scaling: 'rx' | 'scaled' | null;

  @ApiProperty({ type: Number, nullable: true, description: 'Time: seconds' })
  timeSeconds: number | null;

  @ApiProperty({
    type: Number,
    nullable: true,
    description: 'Rounds+reps: complete rounds',
  })
  rounds: number | null;

  @ApiProperty({
    type: Number,
    nullable: true,
    description: 'Rounds+reps: reps in the final round',
  })
  repsInFinal: number | null;

  @ApiProperty({ type: String, nullable: true, description: 'Free-text note' })
  note: string | null;

  @ApiProperty({ description: 'When the row was logged', type: Date })
  loggedAt: Date;

  @ApiProperty({
    description:
      'True when this row is strictly better than every earlier row in its bucket ((movement, reps) for lifts, (movement, scaling) for benchmarks). The first row of a bucket is a PR.',
  })
  isPr: boolean;

  @ApiProperty({
    type: Number,
    nullable: true,
    description:
      'Improvement over the previous best in the bucket (kg heavier, seconds faster, rounds or reps more). Null when not a PR or first in its bucket.',
  })
  delta: number | null;

  @ApiProperty({
    enum: ['kg', 'seconds', 'rounds', 'reps'],
    type: String,
    nullable: true,
    description: 'Unit of delta; null when delta is null',
  })
  deltaUnit: 'kg' | 'seconds' | 'rounds' | 'reps' | null;
}

export class FeedResponseDto {
  @ApiProperty({ type: [FeedItemDto], description: 'Newest first' })
  items: FeedItemDto[];

  @ApiProperty({
    type: String,
    format: 'date-time',
    nullable: true,
    description:
      'loggedAt of the last item when more rows exist (pass as `before`), else null',
  })
  nextBefore: string | null;
}
