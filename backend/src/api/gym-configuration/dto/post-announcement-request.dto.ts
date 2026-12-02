import { ApiProperty } from '@nestjs/swagger';
import { Transform } from 'class-transformer';
import { IsString, MaxLength, MinLength } from 'class-validator';

export class PostAnnouncementRequestDto {
  @ApiProperty({
    example:
      'Open box on Friday at noon: we run a bench press class at the same time, so the benches will not be available.',
    minLength: 1,
    maxLength: 1000,
    description:
      'Plain text sent to every active member and coach of the gym. Surrounding whitespace is trimmed; it cannot be edited or taken back afterwards.',
  })
  @Transform(({ value }) => (typeof value === 'string' ? value.trim() : value))
  @IsString()
  @MinLength(1)
  @MaxLength(1000)
  message: string;
}
