import { ApiProperty } from '@nestjs/swagger';
import { MovementDto } from './movement.dto';
import { PersonalRecordHistoryRowDto } from './personal-record-history-row.dto';

/**
 * Response for GET /api/athletes/me/records/movements/:movementId/history
 * Returns the movement, its best result, and all logged rows newest first.
 */
export class MovementHistoryResponseDto {
  @ApiProperty({
    description: 'Movement details',
    type: MovementDto,
  })
  movement: MovementDto;

  @ApiProperty({
    description: 'All logged rows for this movement, newest first',
    isArray: true,
    type: PersonalRecordHistoryRowDto,
  })
  history: PersonalRecordHistoryRowDto[];

  @ApiProperty({
    description: 'Total number of logged rows',
    example: 10,
  })
  total: number;
}
