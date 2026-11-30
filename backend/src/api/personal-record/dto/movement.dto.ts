import { ApiProperty } from '@nestjs/swagger';

export class MovementDto {
  @ApiProperty({
    description: 'Movement ID',
    example: 'uuid-movement-id',
  })
  id: string;

  @ApiProperty({
    description: 'Movement name',
    example: 'Back Squat',
  })
  name: string;

  @ApiProperty({
    description: 'Category: weightlifting, girls, or heroes',
    enum: ['weightlifting', 'girls', 'heroes'],
  })
  category: 'weightlifting' | 'girls' | 'heroes';

  @ApiProperty({
    description: 'Score type: load (kg), time (seconds), or rounds+reps',
    enum: ['load', 'time', 'rounds_reps'],
  })
  scoreType: 'load' | 'time' | 'rounds_reps';

  @ApiProperty({
    description:
      'WOD description, one piece per line separated by newlines: line 1 is the format (e.g. "21-15-9 for time"), each following line is one movement with its load as trailing token(s) (e.g. "Thrusters 43/30 kg"). Null when not yet verified.',
    example: '21-15-9 for time\nThrusters 43/30 kg\nPull-ups',
    type: String,
    nullable: true,
  })
  description: string | null;
}
