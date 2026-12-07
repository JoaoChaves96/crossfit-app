import {
  Body,
  Controller,
  HttpCode,
  Post,
  UseGuards,
  ValidationPipe,
} from '@nestjs/common';
import {
  ApiBearerAuth,
  ApiOperation,
  ApiResponse,
  ApiTags,
} from '@nestjs/swagger';
import { JwtAuthGuard } from '../../auth/guards/jwt-auth.guard';
import { NearbyGymsService } from '../../queries/gym-nearby/nearby-gyms.service';
import { NearbyGymsBodyDto } from '../../queries/gym-nearby/dto/nearby-gyms-body.dto';
import { GymNearbyResultDto } from '../../queries/gym-nearby/dto/gym-nearby-result.dto';

@Controller('/api/gyms')
@ApiTags('Gym Search')
@ApiBearerAuth()
@UseGuards(JwtAuthGuard)
export class GymNearbyController {
  constructor(private readonly nearbyGymsService: NearbyGymsService) {}

  // A POST so the searcher's position never lands in a URL or an access log.
  @Post('nearby')
  @HttpCode(200)
  @ApiOperation({
    summary: 'Find boxes near a position',
    description:
      'Listed, active boxes that have a pin on the map, nearest first, within radiusKm (default 50, maximum 200), as a public projection plus latitude, longitude and distanceKm. At most 50. Any authenticated user may call it, including one with no gym. The position is sent in the body and is never stored or logged.',
  })
  @ApiResponse({
    status: 200,
    description: 'Nearby gyms, nearest first',
    type: [GymNearbyResultDto],
  })
  @ApiResponse({
    status: 400,
    description: 'latitude, longitude or radiusKm is missing or out of range',
  })
  @ApiResponse({ status: 401, description: 'Unauthorized' })
  async nearby(
    @Body(new ValidationPipe({ transform: true })) body: NearbyGymsBodyDto,
  ): Promise<GymNearbyResultDto[]> {
    return this.nearbyGymsService.nearby(
      body.latitude,
      body.longitude,
      body.radiusKm,
    );
  }
}
