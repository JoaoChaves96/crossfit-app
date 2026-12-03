import { CommandHandler, ICommandHandler } from '@nestjs/cqrs';
import { Inject, Logger } from '@nestjs/common';
import { EditFollowingSeriesCommand } from '../edit-following-series.command';
import {
  EditFollowingSeriesResponseDto,
  EditFollowingSeriesDto,
} from '../dto/edit-following-series.dto';
import {
  SkippedClassDto,
  SeriesSkipReason,
} from '../dto/cancel-following-series-response.dto';
import { ClassRepository } from '../../../repositories/class.repository';
import { BookingRepository } from '../../../repositories/booking.repository';
import { ClassTypeService } from '../../../domain/class-type/class-type.service';
import { GymStaffService } from '../../../domain/gym-staff/gym-staff.service';
import { SpaceService } from '../../../domain/space/space.service';
import { GymEntity } from '../../../domain/gym/entities/gym.entity';
import { GymService } from '../../../domain/gym/gym.service';
import { resolveFollowingClasses } from '../series/following-classes';
import {
  assertClassTypeInGym,
  assertCoachAssignable,
  assertSpaceInGym,
} from '../series/class-edit-validation';
import { EditClassHandler } from './edit-class.handler';
import { EditClassCommand } from '../edit-class.command';
import { toCalendarDay } from '../../../domain/shared/calendar-day';
import { resolveZonedStart } from '../../../domain/shared/zoned-time';
import { invalidState, notFound } from '../../../http/exceptions';

@CommandHandler(EditFollowingSeriesCommand)
export class EditFollowingSeriesHandler implements ICommandHandler<EditFollowingSeriesCommand> {
  private readonly logger = new Logger(EditFollowingSeriesHandler.name);

  constructor(
    @Inject(ClassRepository) private readonly classRepository: ClassRepository,
    @Inject(BookingRepository)
    private readonly bookingRepository: BookingRepository,
    @Inject(ClassTypeService)
    private readonly classTypeService: ClassTypeService,
    @Inject(GymStaffService)
    private readonly gymStaffService: GymStaffService,
    @Inject(SpaceService) private readonly spaceService: SpaceService,
    @Inject(GymService) private readonly gymService: GymService,
    @Inject(EditClassHandler)
    private readonly editClassHandler: EditClassHandler,
  ) {}

  async execute(
    command: EditFollowingSeriesCommand,
  ): Promise<EditFollowingSeriesResponseDto> {
    // Check if patch has any fields defined
    const patchHasFields = this.hasPatchFields(command.patch);
    if (!patchHasFields) {
      throw invalidState('No fields to update');
    }

    // Validate capacity upfront
    if (command.patch.capacity !== undefined && command.patch.capacity < 1) {
      throw invalidState('Capacity must be at least 1');
    }

    // Load the anchor and get all following classes in the series.
    const followingClasses = await resolveFollowingClasses(
      this.classRepository,
      command.gymId,
      command.classId,
    );

    // Validate shared inputs once upfront
    await this.validateSharedInputs(command.gymId, command.patch);

    // Load gym once for time validation (or fail early if missing)
    let gym: GymEntity | null = null;
    if (command.patch.scheduledTime !== undefined) {
      gym = await this.gymService.getGymById(command.gymId);
      if (!gym) {
        throw notFound(`Gym ${command.gymId} not found`);
      }
    }

    let updated = 0;
    const skipped: SkippedClassDto[] = [];

    // Loop through each class and attempt to edit it.
    for (const cls of followingClasses) {
      // Pre-check: not published
      if (cls.state !== 'published') {
        skipped.push({
          classId: cls.id,
          scheduledDate: toCalendarDay(cls.scheduledDate),
          reason: 'not_published',
        });
        continue;
      }

      // Pre-check: capacity below booked count
      if (command.patch.capacity !== undefined) {
        const bookedCount = await this.bookingRepository.countBookedBookings(
          cls.id,
        );
        if (command.patch.capacity < bookedCount) {
          skipped.push({
            classId: cls.id,
            scheduledDate: toCalendarDay(cls.scheduledDate),
            reason: 'capacity_below_booked',
          });
          continue;
        }
      }

      // Pre-check: invalid time (only resolveZonedStart in try/catch)
      if (command.patch.scheduledTime !== undefined) {
        try {
          resolveZonedStart(
            toCalendarDay(cls.scheduledDate),
            command.patch.scheduledTime,
            (gym as GymEntity).timezone,
          );
        } catch (error) {
          skipped.push({
            classId: cls.id,
            scheduledDate: toCalendarDay(cls.scheduledDate),
            reason: 'invalid_time',
          });
          continue;
        }
      }

      try {
        // Call the edit handler with only the supplied fields
        await this.editClassHandler.execute(
          new EditClassCommand(
            command.gymId,
            cls.id,
            command.patch.classTypeId,
            command.patch.coachUserId,
            command.patch.spaceId,
            undefined, // scheduledDate is never patched
            command.patch.scheduledTime,
            command.patch.capacity,
            command.patch.duration,
          ),
        );
        updated++;
      } catch (error) {
        this.logger.warn(
          `Failed to edit class ${cls.id} in series: ${error instanceof Error ? error.message : 'Unknown error'}`,
        );
        skipped.push({
          classId: cls.id,
          scheduledDate: toCalendarDay(cls.scheduledDate),
          reason: 'failed',
        });
      }
    }

    return {
      updated,
      skipped,
    };
  }

  private hasPatchFields(patch: EditFollowingSeriesDto): boolean {
    return (
      patch.classTypeId !== undefined ||
      patch.coachUserId !== undefined ||
      patch.spaceId !== undefined ||
      patch.scheduledTime !== undefined ||
      patch.capacity !== undefined ||
      patch.duration !== undefined
    );
  }

  private async validateSharedInputs(
    gymId: string,
    patch: EditFollowingSeriesDto,
  ): Promise<void> {
    if (patch.classTypeId !== undefined) {
      await assertClassTypeInGym(
        this.classTypeService,
        patch.classTypeId,
        gymId,
      );
    }

    if (patch.coachUserId !== undefined) {
      await assertCoachAssignable(
        this.gymStaffService,
        patch.coachUserId,
        gymId,
      );
    }

    if (patch.spaceId !== undefined) {
      await assertSpaceInGym(this.spaceService, patch.spaceId, gymId);
    }
  }
}
