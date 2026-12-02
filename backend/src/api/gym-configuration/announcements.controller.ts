import {
  Body,
  Controller,
  Inject,
  Param,
  Post,
  UseGuards,
  ValidationPipe,
} from '@nestjs/common';
import { CommandBus } from '@nestjs/cqrs';
import {
  ApiBearerAuth,
  ApiBody,
  ApiOperation,
  ApiParam,
  ApiResponse,
  ApiTags,
} from '@nestjs/swagger';
import { JwtAuthGuard } from '../../auth/guards/jwt-auth.guard';
import { RolesGuard } from '../../auth/guards/roles.guard';
import { GymOwnershipGuard } from '../../auth/guards/gym-ownership.guard';
import { GymStatusGuard } from '../../auth/guards/gym-status.guard';
import { Role } from '../../auth/decorators/role.decorator';
import { CurrentUser } from '../../auth/decorators/current-user.decorator';
import { PostAnnouncementCommand } from '../../commands/gym-configuration/post-announcement.command';
import { PostAnnouncementResponseDto } from '../../commands/gym-configuration/dto/post-announcement-response.dto';
import { PostAnnouncementRequestDto } from './dto/post-announcement-request.dto';

@Controller('/api/gyms/:gymId/announcements')
@ApiTags('Announcements')
@ApiBearerAuth()
@UseGuards(JwtAuthGuard, GymOwnershipGuard, RolesGuard, GymStatusGuard)
export class AnnouncementsController {
  constructor(@Inject(CommandBus) private readonly commandBus: CommandBus) {}

  /**
   * Announce to the gym (Gym Owner only)
   *
   * **Preconditions:**
   * - Caller is an owner of this gym and the gym is not suspended
   * - message is 1 to 1000 characters after trimming
   *
   * **Postconditions:**
   * - Every active member and active coach of this gym, except the author, has
   *   one unread `announcement` notification. Nothing else is stored, so there
   *   is no edit or delete: a correction is a new announcement.
   */
  @Post()
  @Role('owner')
  @ApiOperation({
    summary: 'Send an announcement to the gym',
    description:
      'Sends a plain-text message as a notification to every active member and active coach of the gym (the author excluded). It cannot be edited or taken back. Gym owners only.',
  })
  @ApiParam({ name: 'gymId', description: 'Gym ID' })
  @ApiBody({ type: PostAnnouncementRequestDto })
  @ApiResponse({
    status: 201,
    description: 'Announcement sent',
    type: PostAnnouncementResponseDto,
  })
  @ApiResponse({ status: 400, description: 'message empty or over 1000 characters' })
  @ApiResponse({ status: 401, description: 'Unauthorized' })
  @ApiResponse({
    status: 403,
    description: 'Forbidden - Owner role required, wrong gym, or gym suspended',
  })
  async postAnnouncement(
    @Param('gymId') gymId: string,
    @Body(new ValidationPipe({ transform: true }))
    body: PostAnnouncementRequestDto,
    @CurrentUser() userId: string,
  ): Promise<PostAnnouncementResponseDto> {
    return this.commandBus.execute(
      new PostAnnouncementCommand(userId, gymId, body.message),
    );
  }
}
