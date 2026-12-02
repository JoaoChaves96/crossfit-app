import { ApiProperty } from '@nestjs/swagger';

export class AvatarUploadUrlDto {
  @ApiProperty({
    description:
      'Object key to send back to PUT /api/me/avatar once the upload succeeds',
  })
  key: string;

  @ApiProperty({
    description:
      'Short-lived URL to PUT the file to; send the same Content-Type and body length declared in the request',
  })
  uploadUrl: string;
}
