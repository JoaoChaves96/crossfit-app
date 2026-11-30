import { ApiProperty } from '@nestjs/swagger';
import { MovementDto } from './movement.dto';

export class ListMovementsResponseDto {
  @ApiProperty({
    description: 'Movements in the catalogue',
    isArray: true,
    type: MovementDto,
  })
  movements: MovementDto[];

  @ApiProperty({
    description: 'Total number of movements',
    example: 45,
  })
  total: number;
}
