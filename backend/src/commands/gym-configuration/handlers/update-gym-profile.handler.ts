import { CommandHandler, ICommandHandler } from '@nestjs/cqrs';
import { Inject, Logger, NotFoundException } from '@nestjs/common';
import { DataSource, EntityManager, IsNull, MoreThan } from 'typeorm';
import { UpdateGymProfileCommand } from '../update-gym-profile.command';
import { GymService } from '../../../domain/gym/gym.service';
import { GymEntity } from '../../../domain/gym/entities/gym.entity';
import { ClassEntity } from '../../../domain/class/entities/class.entity';
import { GymProfileDto } from '../../../queries/gym-configuration/dto/gym-profile.dto';
import { toCalendarDay } from '../../../domain/shared/calendar-day';
import { resolveZonedStart } from '../../../domain/shared/zoned-time';

@CommandHandler(UpdateGymProfileCommand)
export class UpdateGymProfileHandler implements ICommandHandler<UpdateGymProfileCommand> {
  private readonly logger = new Logger(UpdateGymProfileHandler.name);

  constructor(
    @Inject(GymService) private readonly gymService: GymService,
    @Inject(DataSource) private readonly dataSource: DataSource,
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

    if (command.listed !== undefined) {
      gym.listed = command.listed;
    }

    // The zone and the classes' derived instants must change together: if the
    // recompute failed after the zone was saved, a retry would see no change
    // and never repair them.
    const saved = zoneChanged
      ? await this.dataSource.transaction(async (manager) => {
          const savedGym = await manager.save(GymEntity, gym);
          await this.recomputeFutureClassStarts(
            manager,
            savedGym.id,
            savedGym.timezone,
          );
          return savedGym;
        })
      : await this.gymService.saveGym(gym);

    return {
      id: saved.id,
      name: saved.name,
      description: saved.description,
      location: saved.location,
      timezone: saved.timezone,
      listed: saved.listed,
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
    manager: EntityManager,
    gymId: string,
    timezone: string,
  ): Promise<void> {
    const future = await manager.find(ClassEntity, {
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
      await manager.save(ClassEntity, changed);
      this.logger.log(
        `[UpdateGymProfile] recomputed startsAt for ${changed.length} future class(es) in gym ${gymId}`,
      );
    }
  }
}
