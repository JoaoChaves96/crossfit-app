import { ApiProperty } from '@nestjs/swagger';
import { Transform } from 'class-transformer';
import { IsString, MaxLength, MinLength } from 'class-validator';

export class SearchGymsQueryDto {
  @ApiProperty({
    example: 'downtown',
    description:
      'Text to look for in a gym name or location (case-insensitive substring). Trimmed; 2 to 100 characters.',
    minLength: 2,
    maxLength: 100,
  })
  @Transform(({ value }: { value: unknown }) =>
    typeof value === 'string' ? value.trim() : value,
  )
  @IsString()
  @MinLength(2)
  @MaxLength(100)
  q: string;
}
