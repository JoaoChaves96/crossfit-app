import { ApiProperty } from '@nestjs/swagger';
import { PersonalRecordDto } from './personal-record.dto';

export class ListPersonalRecordsResponseDto {
  @ApiProperty({
    description: 'Personal records for the authenticated athlete',
    isArray: true,
    type: PersonalRecordDto,
  })
  records: PersonalRecordDto[];

  @ApiProperty({
    description: 'Total number of records',
    example: 20,
  })
  total: number;
}
