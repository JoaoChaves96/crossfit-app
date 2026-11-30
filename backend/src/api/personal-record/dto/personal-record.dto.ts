import { ApiProperty } from '@nestjs/swagger';

export class PersonalRecordScoreDto {
  @ApiProperty({
    description: 'For load: weight in kg',
    example: 100.5,
    type: Number,
    nullable: true,
  })
  weightKg: number | null;

  @ApiProperty({
    description: 'For load: reps (1-10)',
    example: 5,
    type: Number,
    nullable: true,
  })
  reps: number | null;

  @ApiProperty({
    description:
      'For load: estimated 1RM using Epley formula. Null if no load records.',
    example: 125.6,
    type: Number,
    nullable: true,
  })
  estimated1RM: number | null;

  @ApiProperty({
    description: 'For time: scaling (rx or scaled)',
    enum: ['rx', 'scaled'],
    type: String,
    nullable: true,
  })
  scaling: 'rx' | 'scaled' | null;

  @ApiProperty({
    description: 'For time: time in seconds (best = lowest)',
    example: 300,
    type: Number,
    nullable: true,
  })
  timeSeconds: number | null;

  @ApiProperty({
    description: 'For rounds+reps: number of complete rounds (best = highest)',
    example: 10,
    type: Number,
    nullable: true,
  })
  rounds: number | null;

  @ApiProperty({
    description: 'For rounds+reps: reps in final incomplete round',
    example: 5,
    type: Number,
    nullable: true,
  })
  repsInFinal: number | null;
}

export class PersonalRecordDto {
  @ApiProperty({
    description: 'Record ID',
    example: 'uuid-record-id',
  })
  id: string;

  @ApiProperty({
    description: 'Movement ID',
    example: 'uuid-movement-id',
  })
  movementId: string;

  @ApiProperty({
    description: 'Movement name',
    example: 'Back Squat',
  })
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

  @ApiProperty({
    description:
      'The best result for this movement. "Best" means: highest load, lowest time (rx beats scaled), or most rounds then reps.',
    type: PersonalRecordScoreDto,
  })
  bestResult: PersonalRecordScoreDto;

  @ApiProperty({
    description: 'Free-text note',
    example: 'Set with fresh legs',
    type: String,
    nullable: true,
  })
  latestNote: string | null;

  @ApiProperty({
    description: 'When this record was last logged',
    example: '2026-11-30T10:00:00Z',
  })
  lastLoggedAt: Date;
}
