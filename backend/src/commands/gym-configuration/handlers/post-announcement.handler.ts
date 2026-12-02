import { CommandHandler, ICommandHandler } from '@nestjs/cqrs';
import { ForbiddenException, Inject, NotFoundException } from '@nestjs/common';
import { InjectRepository } from '@nestjs/typeorm';
import { Repository } from 'typeorm';
import { PostAnnouncementCommand } from '../post-announcement.command';
import { PostAnnouncementResponseDto } from '../dto/post-announcement-response.dto';
import { GymStaffService } from '../../../domain/gym-staff/gym-staff.service';
import { GymMembershipEntity } from '../../../domain/gym-membership/entities/gym-membership.entity';
import { GymStaffEntity } from '../../../domain/gym-staff/entities/gym-staff.entity';
import { GymEntity } from '../../../domain/gym/entities/gym.entity';
import { NotificationService } from '../../../domain/notification/notification.service';
import { PushService } from '../../../domain/notification/push.service';

/**
 * PostAnnouncementHandler: an owner's plain-text message becomes one
 * `announcement` notification per active member and active coach of the gym.
 *
 * Nothing but the notifications is stored, so there is no edit or retract: a
 * correction is a new announcement. Per-user notificationPreferences are
 * deliberately ignored — they opt out of automated events, not of the owner
 * talking to the gym.
 */
@CommandHandler(PostAnnouncementCommand)
export class PostAnnouncementHandler
  implements ICommandHandler<PostAnnouncementCommand>
{
  constructor(
    @Inject(GymStaffService) private readonly gymStaffService: GymStaffService,
    @InjectRepository(GymMembershipEntity)
    private readonly membershipRepository: Repository<GymMembershipEntity>,
    @InjectRepository(GymStaffEntity)
    private readonly staffRepository: Repository<GymStaffEntity>,
    @InjectRepository(GymEntity)
    private readonly gymRepository: Repository<GymEntity>,
    private readonly notificationService: NotificationService,
    private readonly pushService: PushService,
  ) {}

  async execute(
    command: PostAnnouncementCommand,
  ): Promise<PostAnnouncementResponseDto> {
    const isOwner = await this.gymStaffService.isGymOwner(
      command.userId,
      command.gymId,
    );
    if (!isOwner) {
      throw new ForbiddenException('User is not a gym owner for this gym');
    }

    const gym = await this.gymRepository.findOne({
      where: { id: command.gymId },
    });
    if (!gym) {
      throw new NotFoundException('Gym not found');
    }

    const [members, coaches] = await Promise.all([
      this.membershipRepository.find({
        where: { gymId: command.gymId, status: 'active' },
      }),
      this.staffRepository.find({
        where: { gymId: command.gymId, role: 'coach', status: 'active' },
      }),
    ]);

    const recipients = new Set<string>([
      ...members.map((m) => m.userId),
      ...coaches.map((c) => c.userId),
    ]);
    recipients.delete(command.userId);

    if (recipients.size === 0) {
      return { recipientCount: 0 };
    }

    await this.notificationService.createNotifications(
      [...recipients].map((userId) => ({
        userId,
        gymId: command.gymId,
        type: 'announcement' as const,
        title: gym.name,
        body: command.message,
        data: {},
      })),
    );

    // Push is out of MVP scope today. Not awaited: a slow or hung push provider
    // must not hold the owner's request, and allSettled never rejects, so a
    // failing token cannot fail the post either.
    void Promise.allSettled(
      [...recipients].map((userId) =>
        this.pushService.sendPushToUser(userId, gym.name, command.message, {}),
      ),
    );

    return { recipientCount: recipients.size };
  }
}
