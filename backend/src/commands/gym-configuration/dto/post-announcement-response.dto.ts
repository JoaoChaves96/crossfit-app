import { ApiProperty } from '@nestjs/swagger';

export class PostAnnouncementResponseDto {
  @ApiProperty({
    example: 42,
    description:
      'How many people were notified: active members and active coaches of the gym, excluding the author.',
  })
  recipientCount: number;
}
