import { ApiProperty, ApiPropertyOptional } from '@nestjs/swagger';
import { IsLatitude, IsLongitude, IsNumber, Max, Min } from 'class-validator';
import { IsOptional } from 'class-validator';

export class NearbyGymsBodyDto {
  @ApiProperty({
    example: 38.7223,
    minimum: -90,
    maximum: 90,
    description: "The searcher's latitude in degrees",
  })
  @IsNumber()
  @IsLatitude()
  latitude: number;

  @ApiProperty({
    example: -9.1393,
    minimum: -180,
    maximum: 180,
    description: "The searcher's longitude in degrees",
  })
  @IsNumber()
  @IsLongitude()
  longitude: number;

  @ApiPropertyOptional({
    example: 50,
    minimum: 1,
    maximum: 200,
    default: 50,
    description: 'Search radius in kilometres (1 to 200, default 50)',
  })
  @IsOptional()
  @IsNumber()
  @Min(1)
  @Max(200)
  radiusKm?: number;
}
