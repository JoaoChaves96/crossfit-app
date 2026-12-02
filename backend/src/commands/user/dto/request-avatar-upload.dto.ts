import { ApiProperty } from '@nestjs/swagger';
import { IsIn, IsInt, Max, Min } from 'class-validator';
import { AVATAR_CONTENT_TYPES, AVATAR_MAX_BYTES } from '../avatar.service';

export class RequestAvatarUploadDto {
  @ApiProperty({
    enum: Object.keys(AVATAR_CONTENT_TYPES),
    example: 'image/jpeg',
  })
  @IsIn(Object.keys(AVATAR_CONTENT_TYPES))
  contentType: string;

  @ApiProperty({
    example: 120000,
    description: `Exact byte length of the file, at most ${AVATAR_MAX_BYTES}`,
  })
  @IsInt()
  @Min(1)
  @Max(AVATAR_MAX_BYTES)
  sizeBytes: number;
}
