import { ApiProperty } from '@nestjs/swagger';
import { IsString } from 'class-validator';

export class SetAvatarDto {
  @ApiProperty({ description: 'The key returned by the upload-url endpoint' })
  @IsString()
  key: string;
}
