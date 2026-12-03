import { CommandHandler, ICommandHandler } from '@nestjs/cqrs';
import { Inject } from '@nestjs/common';
import { EventEmitter2 } from '@nestjs/event-emitter';
import { EditClassCommand } from '../edit-class.command';
import { EditClassResponseDto } from '../dto/edit-class-response.dto';
import { ClassRepository } from '../../../repositories/class.repository';
import { BookingRepository } from '../../../repositories/booking.repository';
import { ClassTypeService } from '../../../domain/class-type/class-type.service';
import { GymStaffService } from '../../../domain/gym-staff/gym-staff.service';
import { SpaceService } from '../../../domain/space/space.service';
import { ClassEntity } from '../../../domain/class/entities/class.entity';
import { ClassModifiedEvent } from '../../../domain/notification/events/class-modified.event';
import { notFound, invalidState } from '../../../http/exceptions';
import {
  toCalendarDay,
  toPersistedCalendarDay,
} from '../../../domain/shared/calendar-day';
import { GymService } from '../../../domain/gym/gym.service';
import { resolveZonedStart } from '../../../domain/shared/zoned-time';
import {
  assertClassTypeInGym,
  assertCoachAssignable,
  assertSpaceInGym,
} from '../series/class-edit-validation';

@CommandHandler(EditClassCommand)
export class EditClassHandler implements ICommandHandler<EditClassCommand> {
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
    private readonly eventEmitter: EventEmitter2,
  ) {}

  async execute(command: EditClassCommand): Promise<EditClassResponseDto> {
    const cls = await this.classRepository.getClassById(
      command.classId,
      command.gymId,
    );

    if (!cls) {
      throw notFound(
        `Class ${command.classId} not found in gym ${command.gymId}`,
      );
    }

    if (cls.state !== 'published') {
      throw invalidState('Only published classes can be edited');
    }

    // Captured before the patch is applied: a booked athlete is only notified
    // when one of these three actually moves.
    const before = {
      scheduledDate: toCalendarDay(cls.scheduledDate),
      scheduledTime: cls.scheduledTime,
      spaceId: cls.spaceId,
    };

    if (command.classTypeId !== undefined) {
      await assertClassTypeInGym(
        this.classTypeService,
        command.classTypeId,
        command.gymId,
      );
      cls.classTypeId = command.classTypeId;
      cls.classType = { id: command.classTypeId } as ClassEntity['classType'];
    }

    if (command.coachUserId !== undefined) {
      await assertCoachAssignable(
        this.gymStaffService,
        command.coachUserId,
        command.gymId,
      );
      cls.coachUserId = command.coachUserId;
      cls.coach = { id: command.coachUserId } as ClassEntity['coach'];
    }

    if (command.spaceId !== undefined) {
      await assertSpaceInGym(this.spaceService, command.spaceId, command.gymId);
      cls.spaceId = command.spaceId;
      cls.space = { id: command.spaceId } as ClassEntity['space'];
    }

    if (command.capacity !== undefined) {
      if (command.capacity < 1) {
        throw invalidState('Capacity must be at least 1');
      }
      const bookedCount = await this.bookingRepository.countBookedBookings(
        cls.id,
      );
      if (command.capacity < bookedCount) {
        throw invalidState(
          `Cannot reduce capacity to ${command.capacity}: ${bookedCount} athletes are already booked`,
        );
      }
      cls.capacity = command.capacity;
    }

    if (command.scheduledDate !== undefined) {
      cls.scheduledDate = toPersistedCalendarDay(command.scheduledDate);
    }

    if (command.scheduledTime !== undefined) {
      cls.scheduledTime = command.scheduledTime;
    }

    if (command.duration !== undefined) {
      cls.duration = command.duration;
    }

    const rescheduled =
      toCalendarDay(cls.scheduledDate) !== before.scheduledDate ||
      // The column reads back as HH:mm:ss, the API sends HH:mm: compare minutes only.
      cls.scheduledTime.slice(0, 5) !== before.scheduledTime.slice(0, 5);
    const relocated = cls.spaceId !== before.spaceId;

    if (rescheduled) {
      // The naive columns are the authored truth, so the derived instant is
      // recomputed from them whenever they move. NOT NULL cannot catch a stale
      // startsAt on an UPDATE — this is the only thing that does.
      const gym = await this.gymService.getGymById(command.gymId);
      if (!gym) {
        throw notFound(`Gym ${command.gymId} not found`);
      }
      try {
        cls.startsAt = resolveZonedStart(
          toCalendarDay(cls.scheduledDate),
          cls.scheduledTime,
          gym.timezone,
        );
      } catch (error) {
        throw invalidState(
          error instanceof Error
            ? error.message
            : 'Invalid scheduled date/time',
        );
      }

      // The old start time was already reminded about; the new one has not been.
      cls.reminderSentAt = null;
    }

    cls.lastModifiedAt = new Date();

    // The eager relations are re-pointed above (a stale one would override the FK on
    // save), so reload to hydrate the names the response and notification need.
    const saved = await this.classRepository.save(cls);
    const reloaded = await this.classRepository.getClassById(
      cls.id,
      command.gymId,
    );
    if (reloaded) {
      saved.classType = reloaded.classType;
      saved.coach = reloaded.coach;
      saved.space = reloaded.space;
    }

    const bookedCount = await this.bookingRepository.countBookedBookings(
      saved.id,
    );

    await this.notifyBookedAthletes(saved, { rescheduled, relocated });

    return {
      id: saved.id,
      classTypeId: saved.classTypeId,
      classTypeName: saved.classType?.name || 'Unknown',
      scheduledDate: this.formatDate(saved.scheduledDate),
      scheduledTime: saved.scheduledTime,
      coachName: saved.coach?.name || 'Unknown Coach',
      spaceName: saved.space?.name || 'Unknown Space',
      capacity: saved.capacity,
      duration: saved.duration,
      bookedCount,
      state: saved.state,
    };
  }

  /**
   * Emits `class.modified` when a material field moved — the date, the time or
   * the space. A coach or capacity edit changes nothing an athlete has to act
   * on, so it stays silent (docs/log/epics/NOTIFICATIONS_EPIC.md).
   */
  private async notifyBookedAthletes(
    saved: ClassEntity,
    { rescheduled, relocated }: { rescheduled: boolean; relocated: boolean },
  ): Promise<void> {
    if (!rescheduled && !relocated) {
      return;
    }

    const changes: ClassModifiedEvent['changes'] = {};
    if (rescheduled) {
      changes.movedTo = {
        date: this.formatDate(saved.scheduledDate),
        time: saved.scheduledTime,
      };
    }
    if (relocated) {
      changes.relocated = true;
    }

    const bookedUserIds = (
      await this.bookingRepository.getBookedBookingsByClass(saved.id)
    ).map((booking) => booking.userId);

    if (bookedUserIds.length === 0) {
      return;
    }

    this.eventEmitter.emit(
      'class.modified',
      new ClassModifiedEvent(
        saved.gymId,
        saved.id,
        saved.classType?.name || 'Class',
        changes,
        bookedUserIds,
      ),
    );
  }

  /**
   * `saved.scheduledDate` is a bare 'YYYY-MM-DD' string whenever the command did
   * not change it (the `date` column hydrates as a string), so it must not be
   * re-parsed as an instant. See toCalendarDay.
   */
  private formatDate(date: Date | string): string {
    return toCalendarDay(date);
  }
}
