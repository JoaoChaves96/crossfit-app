import {
  Controller,
  Get,
  Post,
  Patch,
  Delete,
  Param,
  Query,
  Body,
  HttpCode,
  HttpStatus,
  UseGuards,
  ValidationPipe,
} from '@nestjs/common';
import { CommandBus } from '@nestjs/cqrs';
import {
  ApiTags,
  ApiBearerAuth,
  ApiOperation,
  ApiResponse,
  ApiParam,
  ApiQuery,
} from '@nestjs/swagger';
import { JwtAuthGuard } from '../../auth/guards/jwt-auth.guard';
import { CurrentUser } from '../../auth/decorators/current-user.decorator';
import { ListMovementsService } from '../../queries/personal-record/list-movements.service';
import { ListPersonalRecordsService } from '../../queries/personal-record/list-personal-records.service';
import { CreatePersonalRecordCommand } from '../../commands/personal-record/create-personal-record.command';
import { EditPersonalRecordCommand } from '../../commands/personal-record/edit-personal-record.command';
import { DeletePersonalRecordCommand } from '../../commands/personal-record/delete-personal-record.command';
import { CreatePersonalRecordDto } from './dto/create-personal-record.dto';
import { EditPersonalRecordDto } from './dto/edit-personal-record.dto';
import { ListMovementsResponseDto } from './dto/list-movements-response.dto';
import { ListPersonalRecordsResponseDto } from './dto/list-personal-records-response.dto';
import { PersonalRecordDto } from './dto/personal-record.dto';
import { GetMovementHistoryService } from '../../queries/personal-record/get-movement-history.service';
import { MovementHistoryResponseDto } from './dto/movement-history-response.dto';
import { GetRecordFeedService } from '../../queries/personal-record/get-record-feed.service';
import { FeedQueryDto } from './dto/feed-query.dto';
import { FeedResponseDto } from './dto/feed-response.dto';

/**
 * Personal Records Controller
 *
 * User-scoped endpoints for managing personal records (lift rep-maxes and WOD benchmarks).
 * Records belong to the user, not to a gym — no gym isolation.
 * JwtAuthGuard only: athlete-only access via user identity from JWT.
 */
@Controller('/api/athletes/me/records')
@ApiTags('Personal Records')
@ApiBearerAuth()
@UseGuards(JwtAuthGuard)
export class PersonalRecordController {
  constructor(
    private readonly listMovementsService: ListMovementsService,
    private readonly listPersonalRecordsService: ListPersonalRecordsService,
    private readonly getMovementHistoryService: GetMovementHistoryService,
    private readonly getRecordFeedService: GetRecordFeedService,
    private readonly commandBus: CommandBus,
  ) {}

  /**
   * List movements catalogue
   *
   * **Access:** Authenticated user (athlete)
   *
   * **Returns:**
   * - All movements in the catalogue, optionally filtered by category
   * - Movements are global and read-only
   */
  @Get('/movements')
  @ApiOperation({
    summary: 'List movements catalogue',
    description:
      'Get all available movements for logging records. Optionally filter by category: weightlifting, girls, or heroes.',
  })
  @ApiQuery({
    name: 'category',
    required: false,
    enum: ['weightlifting', 'girls', 'heroes'],
    description: 'Filter by movement category',
  })
  @ApiResponse({
    status: 200,
    description: 'Catalogue returned',
    type: ListMovementsResponseDto,
  })
  @ApiResponse({ status: 401, description: 'Unauthorized' })
  async listMovements(
    @Query('category') category?: 'weightlifting' | 'girls' | 'heroes',
  ): Promise<ListMovementsResponseDto> {
    return this.listMovementsService.listMovements(category);
  }

  /**
   * List my personal records
   *
   * **Access:** Authenticated user (athlete), accessing own records only
   *
   * **Returns:**
   * - Personal records for the authenticated user
   * - One record per movement (best result)
   * - Includes estimated 1RM for lift records
   */
  @Get()
  @ApiOperation({
    summary: 'List my personal records',
    description:
      'Get all personal records for the authenticated athlete. Returns best result per movement.',
  })
  @ApiQuery({
    name: 'movementId',
    required: false,
    description: 'Filter by movement ID',
  })
  @ApiResponse({
    status: 200,
    description: 'Personal records returned',
    type: ListPersonalRecordsResponseDto,
  })
  @ApiResponse({ status: 401, description: 'Unauthorized' })
  async listRecords(
    @CurrentUser() userId: string,
    @Query('movementId') movementId?: string,
  ): Promise<ListPersonalRecordsResponseDto> {
    return this.listPersonalRecordsService.listRecords(userId, movementId);
  }

  /**
   * Logbook feed: every row I logged, newest first, with PR flags.
   * Declared before the `:recordId` routes so `feed` is never read as an id.
   */
  @Get('/feed')
  @ApiOperation({
    summary: 'Get my logbook feed',
    description:
      'Chronological feed (newest first) of every result the authenticated athlete logged, each flagged isPr with its delta over the previous best in its bucket. Page with `before` = previous nextBefore.',
  })
  @ApiResponse({
    status: 200,
    description: 'Feed page returned',
    type: FeedResponseDto,
  })
  @ApiResponse({
    status: 400,
    description: 'Invalid category, limit or before',
  })
  @ApiResponse({ status: 401, description: 'Unauthorized' })
  async getFeed(
    @CurrentUser() userId: string,
    @Query(new ValidationPipe({ transform: true, whitelist: true }))
    query: FeedQueryDto,
  ): Promise<FeedResponseDto> {
    return this.getRecordFeedService.getFeed(userId, query);
  }

  /**
   * Get movement history
   *
   * **Access:** Authenticated user (athlete), accessing own records only
   *
   * **Returns:**
   * - Movement details
   * - All logged rows for this movement, newest first
   * - Each row includes its own id, score, scaling, note and loggedAt
   */
  @Get('/movements/:movementId/history')
  @ApiOperation({
    summary: 'Get history for a movement',
    description:
      'Get all logged rows for a specific movement for the authenticated athlete.',
  })
  @ApiParam({ name: 'movementId', description: 'Movement ID' })
  @ApiResponse({
    status: 200,
    description: 'Movement history returned',
    type: MovementHistoryResponseDto,
  })
  @ApiResponse({ status: 401, description: 'Unauthorized' })
  @ApiResponse({ status: 404, description: 'Movement not found' })
  async getMovementHistory(
    @CurrentUser() userId: string,
    @Param('movementId') movementId: string,
  ): Promise<MovementHistoryResponseDto> {
    return this.getMovementHistoryService.getMovementHistory(
      userId,
      movementId,
    );
  }

  /**
   * Log a new personal record
   *
   * **Access:** Authenticated user (athlete), own records only
   *
   * **Payload:**
   * - movementId (required)
   * - Score fields depend on movement type:
   *   - Load: reps (1–10) + weightKg
   *   - Time: scaling + timeSeconds
   *   - Rounds+Reps: scaling + rounds + repsInFinal
   * - note (optional, max 500 chars)
   */
  @Post()
  @ApiOperation({
    summary: 'Log a new personal record',
    description: 'Create a new personal record for the authenticated athlete.',
  })
  @ApiResponse({
    status: 201,
    description: 'Record created',
    type: PersonalRecordDto,
  })
  @ApiResponse({ status: 400, description: 'Invalid request data' })
  @ApiResponse({ status: 401, description: 'Unauthorized' })
  @ApiResponse({ status: 404, description: 'Movement not found' })
  async createRecord(
    @CurrentUser() userId: string,
    @Body(ValidationPipe) dto: CreatePersonalRecordDto,
  ): Promise<PersonalRecordDto> {
    return this.commandBus.execute(
      new CreatePersonalRecordCommand(userId, dto),
    );
  }

  /**
   * Edit a personal record
   *
   * **Access:** Authenticated user (athlete), own records only
   *
   * **Payload:**
   * - All fields optional (PATCH semantics)
   * - Cannot change which movement the record is for
   */
  @Patch(':recordId')
  @ApiOperation({
    summary: 'Edit a personal record',
    description:
      'Update an existing personal record for the authenticated athlete.',
  })
  @ApiParam({ name: 'recordId', description: 'Record ID' })
  @ApiResponse({
    status: 200,
    description: 'Record updated',
    type: PersonalRecordDto,
  })
  @ApiResponse({ status: 400, description: 'Invalid request data' })
  @ApiResponse({ status: 401, description: 'Unauthorized' })
  @ApiResponse({ status: 404, description: 'Record not found' })
  async editRecord(
    @CurrentUser() userId: string,
    @Param('recordId') recordId: string,
    @Body(ValidationPipe) dto: EditPersonalRecordDto,
  ): Promise<PersonalRecordDto> {
    return this.commandBus.execute(
      new EditPersonalRecordCommand(userId, recordId, dto),
    );
  }

  /**
   * Delete a personal record
   *
   * **Access:** Authenticated user (athlete), own records only
   */
  @Delete(':recordId')
  @HttpCode(HttpStatus.NO_CONTENT)
  @ApiOperation({
    summary: 'Delete a personal record',
    description: 'Delete a personal record for the authenticated athlete.',
  })
  @ApiParam({ name: 'recordId', description: 'Record ID' })
  @ApiResponse({
    status: 204,
    description: 'Record deleted',
  })
  @ApiResponse({ status: 401, description: 'Unauthorized' })
  @ApiResponse({ status: 404, description: 'Record not found' })
  async deleteRecord(
    @CurrentUser() userId: string,
    @Param('recordId') recordId: string,
  ): Promise<void> {
    await this.commandBus.execute(
      new DeletePersonalRecordCommand(userId, recordId),
    );
  }
}
