import { ApiPropertyOptional } from '@nestjs/swagger';
import {
  IsBoolean,
  IsOptional,
  IsString,
  MinLength,
  ValidateIf,
} from 'class-validator';
import { IsIanaTimeZone } from '../../../http/validators/is-iana-time-zone.validator';

export class UpdateGymProfileDto {
  @ApiPropertyOptional({
    example: 'CrossFit Downtown',
    description: 'Updated name of the gym',
    minLength: 1,
  })
  @IsOptional()
  @IsString()
  @MinLength(1)
  name?: string;

  @ApiPropertyOptional({
    example: 'A community-driven CrossFit box focused on functional fitness.',
    description: 'Updated description of the gym',
  })
  @IsOptional()
  @IsString()
  description?: string;

  @ApiPropertyOptional({
    example: '123 Main St, New York, NY',
    description: 'Updated physical location of the gym',
    minLength: 1,
  })
  @IsOptional()
  @IsString()
  @MinLength(1)
  location?: string;

  @ApiPropertyOptional({
    example: 'Europe/Lisbon',
    description:
      'IANA time zone the gym schedules in. Changing it recomputes the start ' +
      'instant of the gym’s future classes; the authored wall-clock times ' +
      'are left as they are.',
  })
  // Not @IsOptional(): that also skips null, and the column is NOT NULL.
  @ValidateIf((_, value) => value !== undefined)
  @IsIanaTimeZone()
  timezone?: string;

  @ApiPropertyOptional({
    example: true,
    description:
      'Whether the gym appears in find-a-box search. Off by default; a suspended or pending gym never appears whatever this says.',
  })
  @IsOptional()
  @IsBoolean()
  listed?: boolean;
}
