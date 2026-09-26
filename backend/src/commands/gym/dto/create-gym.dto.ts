import { IsString, IsNotEmpty, IsOptional, MaxLength } from 'class-validator';
import { ApiProperty } from '@nestjs/swagger';
import { IsIanaTimeZone } from '../../../http/validators/is-iana-time-zone.validator';

export class CreateGymDto {
  @ApiProperty({ example: 'CrossFit Downtown', maxLength: 100 })
  @IsString()
  @IsNotEmpty()
  @MaxLength(100)
  name: string;

  @ApiProperty({ example: 'Rua das Flores 123, São Paulo', maxLength: 200 })
  @IsString()
  @IsNotEmpty()
  @MaxLength(200)
  location: string;

  @ApiProperty({
    example: 'A premium CrossFit gym in the city center.',
    maxLength: 1000,
    required: false,
  })
  @IsString()
  @IsOptional()
  @MaxLength(1000)
  description?: string;

  @ApiProperty({
    example: 'Europe/Lisbon',
    description:
      'IANA time zone the gym schedules in. The registration screen sends the ' +
      "browser's detected zone; omitted defaults to Europe/Lisbon.",
    required: false,
  })
  @IsOptional()
  @IsIanaTimeZone()
  timezone?: string;
}
