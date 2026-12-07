import {
  Controller,
  Get,
  Query,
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
import { SearchGymsService } from '../../queries/gym-search/search-gyms.service';
import { SearchGymsQueryDto } from '../../queries/gym-search/dto/search-gyms-query.dto';
import { GymSearchResultDto } from '../../queries/gym-search/dto/gym-search-result.dto';

@Controller('/api/gyms')
@ApiTags('Gym Search')
@ApiBearerAuth()
@UseGuards(JwtAuthGuard)
export class GymSearchController {
  constructor(private readonly searchGymsService: SearchGymsService) {}

  @Get('search')
  @ApiOperation({
    summary: 'Search for boxes',
    description:
      'Finds gyms by name or location text. Only gyms whose owner has listed them and that are active are returned, as a public projection (id, name, description, location, logoUrl). Any authenticated user may search, including one with no gym. At most 20 results, ordered by name.',
  })
  @ApiResponse({
    status: 200,
    description: 'Matching gyms',
    type: [GymSearchResultDto],
  })
  @ApiResponse({
    status: 400,
    description:
      'q is missing, shorter than 2 characters after trimming, or longer than 100',
  })
  @ApiResponse({ status: 401, description: 'Unauthorized' })
  async search(
    @Query(new ValidationPipe({ transform: true })) query: SearchGymsQueryDto,
  ): Promise<GymSearchResultDto[]> {
    return this.searchGymsService.search(query.q);
  }
}
