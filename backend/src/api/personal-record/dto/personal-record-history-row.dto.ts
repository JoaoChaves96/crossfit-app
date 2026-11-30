import { ApiProperty } from '@nestjs/swagger';

/**
 * A single logged row for a movement (not the best, but each log entry)
 */
export class PersonalRecordHistoryRowDto {
  @ApiProperty({
    description: 'Record ID',
    example: 'uuid-record-id',
  })
  id: string;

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
    description: 'For load: estimated 1RM using Epley formula',
    example: 125.6,
    type: Number,
    nullable: true,
  })
  estimated1RM: number | null;

  @ApiProperty({
    description: 'For time/rounds_reps: scaling (rx or scaled)',
    enum: ['rx', 'scaled'],
    type: String,
    nullable: true,
  })
  scaling: 'rx' | 'scaled' | null;

  @ApiProperty({
    description: 'For time: time in seconds',
    example: 300,
    type: Number,
    nullable: true,
  })
  timeSeconds: number | null;

  @ApiProperty({
    description: 'For rounds+reps: number of complete rounds',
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

  @ApiProperty({
    description: 'Free-text note',
    example: 'Set with fresh legs',
    type: String,
    nullable: true,
  })
  note: string | null;

  @ApiProperty({
    description: 'When this record was logged',
    example: '2026-11-30T10:00:00Z',
  })
  loggedAt: Date;
}
