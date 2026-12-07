import { ApiProperty } from '@nestjs/swagger';
import { GymSearchResultDto } from '../../gym-search/dto/gym-search-result.dto';

/**
 * The public projection of a listed gym (see GymSearchResultDto) plus where it
 * is and how far. Still nothing about members, staff or the owner.
 */
export class GymNearbyResultDto extends GymSearchResultDto {
  @ApiProperty({ example: 38.7223, description: 'Latitude of the gym pin' })
  latitude: number;

  @ApiProperty({ example: -9.1393, description: 'Longitude of the gym pin' })
  longitude: number;

  @ApiProperty({
    example: 4.2,
    description: 'Distance from the searcher in kilometres, one decimal',
  })
  distanceKm: number;
}
