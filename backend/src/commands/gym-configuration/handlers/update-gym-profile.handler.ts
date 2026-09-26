import { CommandHandler, ICommandHandler } from '@nestjs/cqrs';
import { Inject, Logger, NotFoundException } from '@nestjs/common';
import { InjectRepository } from '@nestjs/typeorm';
import { IsNull, MoreThan, Repository } from 'typeorm';
import { UpdateGymProfileCommand } from '../update-gym-profile.command';
import { GymService } from '../../../domain/gym/gym.service';
import { ClassEntity } from '../../../domain/class/entities/class.entity';
import { GymProfileDto } from '../../../queries/gym-configuration/dto/gym-profile.dto';
import { toCalendarDay } from '../../../domain/shared/calendar-day';
import { resolveZonedStart } from '../../../domain/shared/zoned-time';

@CommandHandler(UpdateGymProfileCommand)
export class UpdateGymProfileHandler
  implements ICommandHandler<UpdateGymProfileCommand>
{
  private readonly logger = new Logger(UpdateGymProfileHandler.name);

  constructor(
    @Inject(GymService) private readonly gymService: GymService,
    @InjectRepository(ClassEntity)
    private readonly classRepo: Repository<ClassEntity>,
  ) {}

  async execute(command: UpdateGymProfileCommand): Promise<GymProfileDto> {
    const gym = await this.gymService.getGymById(command.gymId);

    if (!gym) {
      throw new NotFoundException(`Gym with id ${command.gymId} not found`);
    }

    if (command.name !== undefined) {
      gym.name = command.name;
    }

    if (command.description !== undefined) {
      gym.description = command.description;
    }

    if (command.location !== undefined) {
      gym.location = command.location;
    }

    const zoneChanged =
      command.timezone !== undefined && command.timezone !== gym.timezone;

    if (command.timezone !== undefined) {
      gym.timezone = command.timezone;
    }

    const saved = await this.gymService.saveGym(gym);

    if (zoneChanged) {
      await this.recomputeFutureClassStarts(saved.id, saved.timezone);
    }

    return {
      id: saved.id,
      name: saved.name,
      description: saved.description,
      location: saved.location,
      timezone: saved.timezone,
      status: saved.status,
      createdAt: saved.createdAt,
    };
  }

  /**
   * Re-derives `startsAt` for the gym's future classes after a zone change.
   *
   * The naive `scheduledDate` + `scheduledTime` are the authored truth, so an
   * owner correcting a mis-detected zone means "my 09:30 classes were always
   * 09:30 HERE" — the wall clock stays put and the instant moves. Past classes
   * are left untouched: rewriting history serves nobody, and their attendance
   * and results are already settled against the old instant.
   */
  private async recomputeFutureClassStarts(
    gymId: string,
    timezone: string,
  ): Promise<void> {
    const future = await this.classRepo.find({
      where: { gymId, startsAt: MoreThan(new Date()), deletedAt: IsNull() },
    });

    const changed: ClassEntity[] = [];

    for (const cls of future) {
      let resolved: Date;
      try {
        resolved = resolveZonedStart(
          toCalendarDay(cls.scheduledDate),
          cls.scheduledTime,
          timezone,
        );
      } catch {
        // That wall clock does not exist in the new zone (a daylight-saving
        // gap). Keep the old instant and log it: failing the whole zone change
        // over one class would leave the gym unable to fix a wrong zone at all.
        this.logger.warn(
          `[UpdateGymProfile] class ${cls.id} keeps its previous startsAt: ` +
            `${toCalendarDay(cls.scheduledDate)} ${cls.scheduledTime} does not ` +
            `exist in ${timezone}`,
        );
        continue;
      }

      if (resolved.getTime() !== cls.startsAt.getTime()) {
        cls.startsAt = resolved;
        // The instant moved, so any reminder already sent was for a start time
        // that no longer exists.
        cls.reminderSentAt = null;
        changed.push(cls);
      }
    }

    if (changed.length > 0) {
      await this.classRepo.save(changed);
      this.logger.log(
        `[UpdateGymProfile] recomputed startsAt for ${changed.length} future class(es) in gym ${gymId}`,
      );
    }
  }
}
