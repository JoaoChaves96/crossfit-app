import {
  Body,
  Controller,
  Delete,
  Inject,
  Param,
  Post,
  Put,
  UseGuards,
  ValidationPipe,
} from '@nestjs/common';
import {
  ApiBearerAuth,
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
import { GymLogoService } from '../../commands/gym-configuration/gym-logo.service';
import { RequestAvatarUploadDto } from '../../commands/user/dto/request-avatar-upload.dto';
import { AvatarUploadUrlDto } from '../../commands/user/dto/avatar-upload-url.dto';
import { SetAvatarDto } from '../../commands/user/dto/set-avatar.dto';
import { GymProfileDto } from '../../queries/gym-configuration/dto/gym-profile.dto';

@Controller('/api/gyms/:gymId/logo')
@ApiTags('Gym Profile')
@ApiBearerAuth()
@UseGuards(JwtAuthGuard, GymOwnershipGuard, RolesGuard, GymStatusGuard)
export class GymLogoController {
  constructor(
    @Inject(GymLogoService) private readonly gymLogoService: GymLogoService,
  ) {}

  @Post('upload-url')
  @Role('owner')
  @ApiOperation({
    summary: "Get a URL to upload the box's avatar to",
    description:
      'Returns a short-lived presigned PUT URL and the object key. Upload the file straight to the URL, then confirm with PUT /api/gyms/:gymId/logo. JPEG or WebP, at most 2 MB; the declared size is enforced by the signature. Gym owners only.',
  })
  @ApiParam({ name: 'gymId', description: 'Gym ID' })
  @ApiResponse({
    status: 201,
    description: 'Upload URL issued',
    type: AvatarUploadUrlDto,
  })
  @ApiResponse({
    status: 400,
    description: 'Unsupported content type or size out of range',
  })
  @ApiResponse({ status: 401, description: 'Unauthorized' })
  @ApiResponse({ status: 403, description: 'Forbidden - Owner role required' })
  createUploadUrl(
    @Param('gymId') gymId: string,
    @Body(ValidationPipe) dto: RequestAvatarUploadDto,
  ): Promise<AvatarUploadUrlDto> {
    return this.gymLogoService.createUploadUrl(
      gymId,
      dto.contentType,
      dto.sizeBytes,
    );
  }

  @Put()
  @Role('owner')
  @ApiOperation({
    summary: "Set the box's avatar",
    description:
      'Confirms an uploaded avatar by its key. The key must have been issued for this gym. The previous avatar is deleted. Returns the updated gym profile. Gym owners only.',
  })
  @ApiParam({ name: 'gymId', description: 'Gym ID' })
  @ApiResponse({
    status: 200,
    description: 'Updated gym profile returned',
    type: GymProfileDto,
  })
  @ApiResponse({
    status: 400,
    description: 'The key was not issued for this gym',
  })
  @ApiResponse({ status: 401, description: 'Unauthorized' })
  @ApiResponse({ status: 403, description: 'Forbidden - Owner role required' })
  @ApiResponse({ status: 404, description: 'Gym not found' })
  setLogo(
    @Param('gymId') gymId: string,
    @Body(ValidationPipe) dto: SetAvatarDto,
  ): Promise<GymProfileDto> {
    return this.gymLogoService.setLogo(gymId, dto.key);
  }

  @Delete()
  @Role('owner')
  @ApiOperation({
    summary: "Remove the box's avatar",
    description: 'Gym owners only.',
  })
  @ApiParam({ name: 'gymId', description: 'Gym ID' })
  @ApiResponse({
    status: 200,
    description: 'Updated gym profile returned',
    type: GymProfileDto,
  })
  @ApiResponse({ status: 401, description: 'Unauthorized' })
  @ApiResponse({ status: 403, description: 'Forbidden - Owner role required' })
  @ApiResponse({ status: 404, description: 'Gym not found' })
  removeLogo(@Param('gymId') gymId: string): Promise<GymProfileDto> {
    return this.gymLogoService.removeLogo(gymId);
  }
}
