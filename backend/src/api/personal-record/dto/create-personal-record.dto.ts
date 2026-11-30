import { ApiProperty } from '@nestjs/swagger';
import {
  IsUUID,
  IsOptional,
  IsInt,
  Min,
  Max,
  IsNumber,
  IsEnum,
  IsString,
  MaxLength,
  ValidateIf,
} from 'class-validator';

export class CreatePersonalRecordDto {
  @ApiProperty({
    description: 'Movement ID',
    example: 'uuid-movement-id',
  })
  @IsUUID()
  movementId: string;

  // Lift fields (load)
  @ApiProperty({
    description:
      'Reps for lift records (1-10). Required only for load-type movements.',
    example: 5,
    required: false,
  })
  @IsOptional()
  @IsInt()
  @Min(1)
  @Max(10)
  reps?: number;

  @ApiProperty({
    description:
      'Weight in kg for lift records. Required only for load-type movements.',
    example: 100.5,
    required: false,
  })
  @IsOptional()
  @IsNumber()
  @Min(0.01)
  weightKg?: number;

  // Benchmark fields
  @ApiProperty({
    description:
      'Scaling for benchmark WODs: "rx" or "scaled". Required for time/rounds_reps movements.',
    enum: ['rx', 'scaled'],
    required: false,
  })
  @IsOptional()
  @IsEnum(['rx', 'scaled'])
  scaling?: 'rx' | 'scaled';

  @ApiProperty({
    description:
      'Time in seconds for time-based benchmarks. Required only for time-type movements.',
    example: 300,
    required: false,
  })
  @IsOptional()
  @IsInt()
  @Min(1)
  timeSeconds?: number;

  @ApiProperty({
    description:
      'Number of complete rounds for rounds+reps benchmarks. Required only for rounds_reps-type movements.',
    example: 10,
    required: false,
  })
  @IsOptional()
  @IsInt()
  @Min(0)
  rounds?: number;

  @ApiProperty({
    description:
      'Reps in final incomplete round for rounds+reps benchmarks. Optional.',
    example: 5,
    required: false,
  })
  @IsOptional()
  @IsInt()
  @Min(0)
  repsInFinal?: number;

  @ApiProperty({
    description: 'Free-text note about the record (max 500 characters)',
    example: 'Set with fresh legs',
    required: false,
  })
  @IsOptional()
  @IsString()
  @MaxLength(500)
  note?: string;
}
