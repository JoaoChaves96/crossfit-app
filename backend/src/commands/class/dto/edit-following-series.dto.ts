import { PartialType, OmitType } from '@nestjs/swagger';
import { BaseClassDto } from './base-class.dto';
import { ApiProperty } from '@nestjs/swagger';
import { SkippedClassDto } from './cancel-following-series-response.dto';

export class EditFollowingSeriesDto extends PartialType(
  OmitType(BaseClassDto, ['scheduledDate'] as const),
) {}

export class EditFollowingSeriesResponseDto {
  @ApiProperty({
    example: 11,
    description: 'Number of classes successfully updated',
  })
  updated: number;

  @ApiProperty({
    type: [SkippedClassDto],
    description: 'Array of classes that were skipped with reasons',
  })
  skipped: SkippedClassDto[];
}
