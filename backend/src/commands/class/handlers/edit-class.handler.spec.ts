import { Test, TestingModule } from '@nestjs/testing';
import { EventEmitter2 } from '@nestjs/event-emitter';
import { EditClassHandler } from './edit-class.handler';
import { EditClassCommand } from '../edit-class.command';
import { ClassRepository } from '../../../repositories/class.repository';
import { BookingRepository } from '../../../repositories/booking.repository';
import { ClassTypeService } from '../../../domain/class-type/class-type.service';
import { GymStaffService } from '../../../domain/gym-staff/gym-staff.service';
import { SpaceService } from '../../../domain/space/space.service';
import { ClassEntity } from '../../../domain/class/entities/class.entity';
import { BookingEntity } from '../../../domain/booking/entities/booking.entity';
import { ClassModifiedEvent } from '../../../domain/notification/events/class-modified.event';
import { NotFoundException, BadRequestException } from '@nestjs/common';
import { DateUtils } from 'typeorm/util/DateUtils';
import { GymService } from '../../../domain/gym/gym.service';

describe('EditClassHandler', () => {
  let handler: EditClassHandler;
  let classRepository: ClassRepository;
  let bookingRepository: BookingRepository;
  let classTypeService: ClassTypeService;
  let gymStaffService: GymStaffService;
  let spaceService: SpaceService;
  let eventEmitter: EventEmitter2;

  const mockGymId = 'gym-123';
  const mockClassId = 'class-123';

  function buildPublishedClass(): ClassEntity {
    return {
      id: mockClassId,
      gymId: mockGymId,
      classTypeId: 'ct-original',
      coachUserId: 'coach-original',
      spaceId: 'space-original',
      // `@Column('date')` hydrates as a bare 'YYYY-MM-DD' string, never a Date.
      scheduledDate: '2026-06-01' as unknown as Date,
      scheduledTime: '09:00',
      capacity: 20,
      duration: 60,
      loggable: true,
      state: 'published',
      startsAt: new Date('2026-06-01T08:00:00.000Z'),
      createdAt: new Date(),
      lastModifiedAt: new Date(),
      deletedAt: null,
      classType: { name: 'WOD' } as any,
      coach: { name: 'Coach Original' } as any,
      space: { name: 'Space A' } as any,
    } as ClassEntity;
  }

  function buildSavedResponse(cls: ClassEntity): ClassEntity {
    return {
      ...cls,
      classType: { name: 'WOD' } as any,
      coach: { name: 'Coach Original' } as any,
      space: { name: 'Space A' } as any,
    } as ClassEntity;
  }

  beforeEach(async () => {
    const module: TestingModule = await Test.createTestingModule({
      providers: [
        EditClassHandler,
        {
          provide: ClassRepository,
          useValue: {
            getClassById: jest.fn(),
            save: jest.fn(),
          },
        },
        {
          provide: BookingRepository,
          useValue: {
            countBookedBookings: jest.fn(),
            getBookedBookingsByClass: jest.fn().mockResolvedValue([]),
          },
        },
        {
          provide: EventEmitter2,
          useValue: { emit: jest.fn() },
        },
        {
          provide: ClassTypeService,
          useValue: {
            getClassTypeById: jest.fn(),
          },
        },
        {
          provide: GymStaffService,
          useValue: {
            getGymStaffByUserAndGym: jest.fn(),
          },
        },
        {
          provide: SpaceService,
          useValue: {
            getSpaceById: jest.fn(),
          },
        },
        {
          provide: GymService,
          useValue: {
            getGymById: jest
              .fn()
              .mockResolvedValue({ id: mockGymId, timezone: 'Europe/Lisbon' }),
          },
        },
      ],
    }).compile();

    handler = module.get<EditClassHandler>(EditClassHandler);
    classRepository = module.get<ClassRepository>(ClassRepository);
    bookingRepository = module.get<BookingRepository>(BookingRepository);
    classTypeService = module.get<ClassTypeService>(ClassTypeService);
    gymStaffService = module.get<GymStaffService>(GymStaffService);
    spaceService = module.get<SpaceService>(SpaceService);
    eventEmitter = module.get<EventEmitter2>(EventEmitter2);
  });

  it('should be defined', () => {
    expect(handler).toBeDefined();
  });

  describe('class not found', () => {
    it('should throw NotFoundException when class does not exist', async () => {
      jest.spyOn(classRepository, 'getClassById').mockResolvedValue(null);

      const command = new EditClassCommand(
        mockGymId,
        mockClassId,
        undefined,
        undefined,
        undefined,
        undefined,
        undefined,
        undefined,
        undefined,
      );

      await expect(handler.execute(command)).rejects.toThrow(NotFoundException);
    });
  });

  describe('state guard', () => {
    const nonPublishedStates: ClassEntity['state'][] = [
      'booking_closed',
      'in_progress',
      'completed',
      'archived',
    ];

    it.each(nonPublishedStates)(
      'should throw BadRequestException when class is in %s state',
      async (state) => {
        const cls = buildPublishedClass();
        cls.state = state;
        jest.spyOn(classRepository, 'getClassById').mockResolvedValue(cls);

        const command = new EditClassCommand(mockGymId, mockClassId);

        await expect(handler.execute(command)).rejects.toThrow(
          BadRequestException,
        );
      },
    );
  });

  describe('successful edit on published class', () => {
    it('should update partial fields and return updated class', async () => {
      const cls = buildPublishedClass();
      jest.spyOn(classRepository, 'getClassById').mockResolvedValue(cls);

      const newScheduledTime = '11:00';
      const newDuration = 45;

      const savedEntity = buildSavedResponse({
        ...cls,
        scheduledTime: newScheduledTime,
        duration: newDuration,
      });
      const saveSpy = jest
        .spyOn(classRepository, 'save')
        .mockResolvedValue(savedEntity);
      jest.spyOn(bookingRepository, 'countBookedBookings').mockResolvedValue(5);

      const command = new EditClassCommand(
        mockGymId,
        mockClassId,
        undefined,
        undefined,
        undefined,
        undefined,
        newScheduledTime,
        undefined,
        newDuration,
      );

      const result = await handler.execute(command);

      expect(saveSpy).toHaveBeenCalledTimes(1);
      const entityPassedToSave = saveSpy.mock.calls[0][0];
      expect(entityPassedToSave.scheduledTime).toBe(newScheduledTime);
      expect(entityPassedToSave.duration).toBe(newDuration);
      expect(result.state).toBe('published');
      expect(result.bookedCount).toBe(5);
    });

    /**
     * Asserts on what is PERSISTED rather than on the response, because the
     * response now formats faithfully and would report a wrong stored day as if
     * it were right. `DateUtils.mixedDateToDateString` is the function TypeORM
     * runs on the way to a `@Column('date')`, and it reads LOCAL getters — so a
     * `Date` built from a bare day (UTC midnight) lands on the PREVIOUS day west
     * of UTC. Zone pinned to America/New_York by test/jest-tz.setup.ts.
     */
    it('persists the rescheduled calendar day, not the day before', async () => {
      expect(new Date().getTimezoneOffset()).not.toBe(0); // else nothing to catch

      const cls = buildPublishedClass();
      jest.spyOn(classRepository, 'getClassById').mockResolvedValue(cls);
      jest
        .spyOn(classRepository, 'save')
        .mockImplementation(async (entity) => buildSavedResponse(entity));
      jest.spyOn(bookingRepository, 'countBookedBookings').mockResolvedValue(0);
      const saveSpy = jest.spyOn(classRepository, 'save');

      const newDay = '2026-08-21';
      const command = new EditClassCommand(
        mockGymId,
        mockClassId,
        undefined,
        undefined,
        undefined,
        newDay,
      );

      const result = await handler.execute(command);

      const entityPassedToSave = saveSpy.mock.calls[0][0];
      expect(
        DateUtils.mixedDateToDateString(entityPassedToSave.scheduledDate),
      ).toBe(newDay);
      expect(entityPassedToSave.scheduledDate).toBe(newDay);
      expect(result.scheduledDate).toBe(newDay);
    });

    it('should update classTypeId when a valid classType belonging to the gym is provided', async () => {
      const cls = buildPublishedClass();
      jest.spyOn(classRepository, 'getClassById').mockResolvedValue(cls);

      const newClassTypeId = 'ct-new';
      jest
        .spyOn(classTypeService, 'getClassTypeById')
        .mockResolvedValue({ id: newClassTypeId, gymId: mockGymId } as any);

      const savedEntity = buildSavedResponse({
        ...cls,
        classTypeId: newClassTypeId,
      });
      jest.spyOn(classRepository, 'save').mockResolvedValue(savedEntity);
      jest.spyOn(bookingRepository, 'countBookedBookings').mockResolvedValue(0);

      const command = new EditClassCommand(
        mockGymId,
        mockClassId,
        newClassTypeId,
      );

      await handler.execute(command);

      const entityPassedToSave = (classRepository.save as jest.Mock).mock
        .calls[0][0];
      expect(entityPassedToSave.classTypeId).toBe(newClassTypeId);
    });

    it('should update coachUserId when a valid active coach is provided', async () => {
      const cls = buildPublishedClass();
      jest.spyOn(classRepository, 'getClassById').mockResolvedValue(cls);

      const newCoachId = 'coach-new';
      jest
        .spyOn(gymStaffService, 'getGymStaffByUserAndGym')
        .mockResolvedValue({ role: 'coach', status: 'active' } as any);

      const savedEntity = buildSavedResponse({
        ...cls,
        coachUserId: newCoachId,
      });
      jest.spyOn(classRepository, 'save').mockResolvedValue(savedEntity);
      jest.spyOn(bookingRepository, 'countBookedBookings').mockResolvedValue(0);

      const command = new EditClassCommand(
        mockGymId,
        mockClassId,
        undefined,
        newCoachId,
      );

      await handler.execute(command);

      const entityPassedToSave = (classRepository.save as jest.Mock).mock
        .calls[0][0];
      expect(entityPassedToSave.coachUserId).toBe(newCoachId);
    });

    it('should update spaceId when a valid space belonging to the gym is provided', async () => {
      const cls = buildPublishedClass();
      jest.spyOn(classRepository, 'getClassById').mockResolvedValue(cls);

      const newSpaceId = 'space-new';
      jest
        .spyOn(spaceService, 'getSpaceById')
        .mockResolvedValue({ id: newSpaceId, gymId: mockGymId } as any);

      const savedEntity = buildSavedResponse({ ...cls, spaceId: newSpaceId });
      jest.spyOn(classRepository, 'save').mockResolvedValue(savedEntity);
      jest.spyOn(bookingRepository, 'countBookedBookings').mockResolvedValue(0);

      const command = new EditClassCommand(
        mockGymId,
        mockClassId,
        undefined,
        undefined,
        newSpaceId,
      );

      await handler.execute(command);

      const entityPassedToSave = (classRepository.save as jest.Mock).mock
        .calls[0][0];
      expect(entityPassedToSave.spaceId).toBe(newSpaceId);
    });
  });

  describe('empty patch body', () => {
    it('should succeed without changing any fields when no patch fields are provided', async () => {
      const cls = buildPublishedClass();
      const originalClassTypeId = cls.classTypeId;
      const originalCoachUserId = cls.coachUserId;
      const originalSpaceId = cls.spaceId;
      const originalCapacity = cls.capacity;

      jest.spyOn(classRepository, 'getClassById').mockResolvedValue(cls);
      const savedEntity = buildSavedResponse(cls);
      const saveSpy = jest
        .spyOn(classRepository, 'save')
        .mockResolvedValue(savedEntity);
      jest.spyOn(bookingRepository, 'countBookedBookings').mockResolvedValue(0);

      const command = new EditClassCommand(mockGymId, mockClassId);

      const result = await handler.execute(command);

      expect(saveSpy).toHaveBeenCalledTimes(1);
      const entityPassedToSave = saveSpy.mock.calls[0][0];
      expect(entityPassedToSave.classTypeId).toBe(originalClassTypeId);
      expect(entityPassedToSave.coachUserId).toBe(originalCoachUserId);
      expect(entityPassedToSave.spaceId).toBe(originalSpaceId);
      expect(entityPassedToSave.capacity).toBe(originalCapacity);
      expect(result).toBeDefined();
    });
  });

  describe('field validation guards', () => {
    it('should throw NotFoundException when classTypeId does not exist', async () => {
      const cls = buildPublishedClass();
      jest.spyOn(classRepository, 'getClassById').mockResolvedValue(cls);
      jest.spyOn(classTypeService, 'getClassTypeById').mockResolvedValue(null);

      const command = new EditClassCommand(
        mockGymId,
        mockClassId,
        'non-existent-ct',
      );

      await expect(handler.execute(command)).rejects.toThrow(NotFoundException);
    });

    it('should throw BadRequestException when classType belongs to a different gym', async () => {
      const cls = buildPublishedClass();
      jest.spyOn(classRepository, 'getClassById').mockResolvedValue(cls);
      jest
        .spyOn(classTypeService, 'getClassTypeById')
        .mockResolvedValue({ id: 'ct-other', gymId: 'other-gym' } as any);

      const command = new EditClassCommand(mockGymId, mockClassId, 'ct-other');

      await expect(handler.execute(command)).rejects.toThrow(
        BadRequestException,
      );
    });

    it('should throw NotFoundException when coachUserId is not a member of the gym', async () => {
      const cls = buildPublishedClass();
      jest.spyOn(classRepository, 'getClassById').mockResolvedValue(cls);
      jest
        .spyOn(gymStaffService, 'getGymStaffByUserAndGym')
        .mockResolvedValue(null);

      const command = new EditClassCommand(
        mockGymId,
        mockClassId,
        undefined,
        'unknown-coach',
      );

      await expect(handler.execute(command)).rejects.toThrow(NotFoundException);
    });

    it('should accept an active owner as the assigned coach', async () => {
      // Owners coach their own classes (DECISIONS.md, "Owners as Coaches").
      // This previously threw — it was the rule that dead-ended a new gym.
      const cls = buildPublishedClass();
      jest.spyOn(classRepository, 'getClassById').mockResolvedValue(cls);
      jest
        .spyOn(gymStaffService, 'getGymStaffByUserAndGym')
        .mockResolvedValue({ role: 'owner', status: 'active' } as any);
      const saveSpy = jest
        .spyOn(classRepository, 'save')
        .mockResolvedValue(cls);

      const command = new EditClassCommand(
        mockGymId,
        mockClassId,
        undefined,
        'owner-user-id',
      );

      await handler.execute(command);

      expect(saveSpy.mock.calls[0][0].coachUserId).toBe('owner-user-id');
    });

    it('should throw BadRequestException when the staff member is an athlete', async () => {
      const cls = buildPublishedClass();
      jest.spyOn(classRepository, 'getClassById').mockResolvedValue(cls);
      jest
        .spyOn(gymStaffService, 'getGymStaffByUserAndGym')
        .mockResolvedValue({ role: 'athlete', status: 'active' } as any);

      const command = new EditClassCommand(
        mockGymId,
        mockClassId,
        undefined,
        'athlete-user-id',
      );

      await expect(handler.execute(command)).rejects.toThrow(
        BadRequestException,
      );
    });

    it('should throw BadRequestException when coach is not active', async () => {
      const cls = buildPublishedClass();
      jest.spyOn(classRepository, 'getClassById').mockResolvedValue(cls);
      jest
        .spyOn(gymStaffService, 'getGymStaffByUserAndGym')
        .mockResolvedValue({ role: 'coach', status: 'inactive' } as any);

      const command = new EditClassCommand(
        mockGymId,
        mockClassId,
        undefined,
        'inactive-coach',
      );

      await expect(handler.execute(command)).rejects.toThrow(
        BadRequestException,
      );
    });

    it('should throw NotFoundException when spaceId does not exist', async () => {
      const cls = buildPublishedClass();
      jest.spyOn(classRepository, 'getClassById').mockResolvedValue(cls);
      jest.spyOn(spaceService, 'getSpaceById').mockResolvedValue(null);

      const command = new EditClassCommand(
        mockGymId,
        mockClassId,
        undefined,
        undefined,
        'non-existent-space',
      );

      await expect(handler.execute(command)).rejects.toThrow(NotFoundException);
    });

    it('should throw BadRequestException when space belongs to a different gym', async () => {
      const cls = buildPublishedClass();
      jest.spyOn(classRepository, 'getClassById').mockResolvedValue(cls);
      jest
        .spyOn(spaceService, 'getSpaceById')
        .mockResolvedValue({ id: 'space-other', gymId: 'other-gym' } as any);

      const command = new EditClassCommand(
        mockGymId,
        mockClassId,
        undefined,
        undefined,
        'space-other',
      );

      await expect(handler.execute(command)).rejects.toThrow(
        BadRequestException,
      );
    });

    it('should throw BadRequestException when new capacity is less than current booked count', async () => {
      const cls = buildPublishedClass();
      jest.spyOn(classRepository, 'getClassById').mockResolvedValue(cls);
      jest
        .spyOn(bookingRepository, 'countBookedBookings')
        .mockResolvedValue(10);

      const command = new EditClassCommand(
        mockGymId,
        mockClassId,
        undefined,
        undefined,
        undefined,
        undefined,
        undefined,
        5,
      );

      await expect(handler.execute(command)).rejects.toThrow(
        BadRequestException,
      );
    });
  });

  /**
   * Only a material change — the date, the time or the space — reaches booked
   * athletes. Coach and capacity edits are deliberately silent
   * (docs/log/epics/NOTIFICATIONS_EPIC.md, "Domain events emitted by existing handlers").
   */
  describe('class.modified notification event', () => {
    const bookedAthletes = [
      { userId: 'athlete-1', status: 'booked' },
      { userId: 'athlete-2', status: 'booked' },
    ] as BookingEntity[];

    function arrange(cls: ClassEntity = buildPublishedClass()): ClassEntity {
      jest.spyOn(classRepository, 'getClassById').mockResolvedValue(cls);
      jest
        .spyOn(classRepository, 'save')
        .mockImplementation(async (entity) => buildSavedResponse(entity));
      jest.spyOn(bookingRepository, 'countBookedBookings').mockResolvedValue(2);
      jest
        .spyOn(bookingRepository, 'getBookedBookingsByClass')
        .mockResolvedValue(bookedAthletes);
      return cls;
    }

    function emittedEvent(): ClassModifiedEvent {
      const call = (eventEmitter.emit as jest.Mock).mock.calls[0];
      expect(call[0]).toBe('class.modified');
      return call[1] as ClassModifiedEvent;
    }

    it('should emit when the scheduled time changes', async () => {
      arrange();

      await handler.execute(
        new EditClassCommand(
          mockGymId,
          mockClassId,
          undefined,
          undefined,
          undefined,
          undefined,
          '18:30',
        ),
      );

      const event = emittedEvent();
      expect(event.gymId).toBe(mockGymId);
      expect(event.classId).toBe(mockClassId);
      expect(event.classTypeName).toBe('WOD');
      expect(event.changes).toEqual({
        movedTo: { date: '2026-06-01', time: '18:30' },
      });
      expect(event.bookedUserIds).toEqual(['athlete-1', 'athlete-2']);
    });

    it('should not emit when the sent time equals the stored HH:mm:ss time', async () => {
      const cls = buildPublishedClass();
      cls.scheduledTime = '09:00:00';
      arrange(cls);

      await handler.execute(
        new EditClassCommand(
          mockGymId,
          mockClassId,
          undefined,
          undefined,
          undefined,
          undefined,
          '09:00',
          undefined,
          30,
        ),
      );

      expect(eventEmitter.emit).not.toHaveBeenCalled();
    });

    it('should emit when the scheduled date changes', async () => {
      arrange();

      await handler.execute(
        new EditClassCommand(
          mockGymId,
          mockClassId,
          undefined,
          undefined,
          undefined,
          '2026-06-08',
        ),
      );

      expect(emittedEvent().changes).toEqual({
        movedTo: { date: '2026-06-08', time: '09:00' },
      });
    });

    it('should emit when the space changes', async () => {
      arrange();
      jest
        .spyOn(spaceService, 'getSpaceById')
        .mockResolvedValue({ id: 'space-new', gymId: mockGymId } as any);

      await handler.execute(
        new EditClassCommand(
          mockGymId,
          mockClassId,
          undefined,
          undefined,
          'space-new',
        ),
      );

      expect(emittedEvent().changes).toEqual({ relocated: true });
    });

    it('should describe a combined date, time and space change in one event', async () => {
      arrange();
      jest
        .spyOn(spaceService, 'getSpaceById')
        .mockResolvedValue({ id: 'space-new', gymId: mockGymId } as any);

      await handler.execute(
        new EditClassCommand(
          mockGymId,
          mockClassId,
          undefined,
          undefined,
          'space-new',
          '2026-06-08',
          '18:30',
        ),
      );

      expect(eventEmitter.emit).toHaveBeenCalledTimes(1);
      expect(emittedEvent().changes).toEqual({
        movedTo: { date: '2026-06-08', time: '18:30' },
        relocated: true,
      });
    });

    it('should not emit for a coach-only change', async () => {
      arrange();
      jest
        .spyOn(gymStaffService, 'getGymStaffByUserAndGym')
        .mockResolvedValue({ role: 'coach', status: 'active' } as any);

      await handler.execute(
        new EditClassCommand(mockGymId, mockClassId, undefined, 'coach-new'),
      );

      expect(eventEmitter.emit).not.toHaveBeenCalled();
    });

    it('should not emit for a capacity-only change', async () => {
      arrange();

      await handler.execute(
        new EditClassCommand(
          mockGymId,
          mockClassId,
          undefined,
          undefined,
          undefined,
          undefined,
          undefined,
          30,
        ),
      );

      expect(eventEmitter.emit).not.toHaveBeenCalled();
    });

    it('should not emit when a material field is submitted unchanged', async () => {
      arrange();
      jest
        .spyOn(spaceService, 'getSpaceById')
        .mockResolvedValue({ id: 'space-original', gymId: mockGymId } as any);

      await handler.execute(
        new EditClassCommand(
          mockGymId,
          mockClassId,
          undefined,
          undefined,
          'space-original',
          '2026-06-01',
          '09:00',
        ),
      );

      expect(eventEmitter.emit).not.toHaveBeenCalled();
    });

    it('should clear reminderSentAt when the class is rescheduled', async () => {
      const cls = buildPublishedClass();
      cls.reminderSentAt = new Date('2026-05-31T08:30:00.000Z');
      arrange(cls);

      await handler.execute(
        new EditClassCommand(
          mockGymId,
          mockClassId,
          undefined,
          undefined,
          undefined,
          undefined,
          '18:30',
        ),
      );

      // Otherwise the new start time would never get a "starting soon" reminder.
      const saved = (classRepository.save as jest.Mock).mock
        .calls[0][0] as ClassEntity;
      expect(saved.reminderSentAt).toBeNull();
    });

    it('should keep reminderSentAt when only the space changes', async () => {
      const alreadyReminded = new Date('2026-05-31T08:30:00.000Z');
      const cls = buildPublishedClass();
      cls.reminderSentAt = alreadyReminded;
      arrange(cls);
      jest
        .spyOn(spaceService, 'getSpaceById')
        .mockResolvedValue({ id: 'space-new', gymId: mockGymId } as any);

      await handler.execute(
        new EditClassCommand(
          mockGymId,
          mockClassId,
          undefined,
          undefined,
          'space-new',
        ),
      );

      const saved = (classRepository.save as jest.Mock).mock
        .calls[0][0] as ClassEntity;
      expect(saved.reminderSentAt).toBe(alreadyReminded);
    });

    it('should not emit when the class has no booked athletes', async () => {
      arrange();
      jest
        .spyOn(bookingRepository, 'getBookedBookingsByClass')
        .mockResolvedValue([]);

      await handler.execute(
        new EditClassCommand(
          mockGymId,
          mockClassId,
          undefined,
          undefined,
          undefined,
          undefined,
          '18:30',
        ),
      );

      expect(eventEmitter.emit).not.toHaveBeenCalled();
    });
  });

  describe('startsAt recomputation', () => {
    it('recomputes startsAt when the date changes', async () => {
      const cls = buildPublishedClass();
      (classRepository.getClassById as jest.Mock).mockResolvedValue(cls);
      (classRepository.save as jest.Mock).mockImplementation(
        (entity: ClassEntity) => Promise.resolve(buildSavedResponse(entity)),
      );
      (bookingRepository.countBookedBookings as jest.Mock).mockResolvedValue(0);

      await handler.execute(
        new EditClassCommand(
          mockGymId,
          mockClassId,
          undefined,
          undefined,
          undefined,
          '2026-12-01',
        ),
      );

      const saved = (classRepository.save as jest.Mock).mock
        .calls[0][0] as ClassEntity;
      // December in Lisbon is UTC+0, so the same 09:00 wall clock is 09:00Z —
      // a different offset from the June original, which is the point.
      expect(saved.startsAt.toISOString()).toBe('2026-12-01T09:00:00.000Z');
    });

    it('recomputes startsAt when the time changes', async () => {
      const cls = buildPublishedClass();
      (classRepository.getClassById as jest.Mock).mockResolvedValue(cls);
      (classRepository.save as jest.Mock).mockImplementation(
        (entity: ClassEntity) => Promise.resolve(buildSavedResponse(entity)),
      );
      (bookingRepository.countBookedBookings as jest.Mock).mockResolvedValue(0);

      await handler.execute(
        new EditClassCommand(
          mockGymId,
          mockClassId,
          undefined,
          undefined,
          undefined,
          undefined,
          '18:15',
        ),
      );

      const saved = (classRepository.save as jest.Mock).mock
        .calls[0][0] as ClassEntity;
      expect(saved.startsAt.toISOString()).toBe('2026-06-01T17:15:00.000Z');
    });

    it('leaves startsAt untouched when neither date nor time changes', async () => {
      const cls = buildPublishedClass();
      const original = cls.startsAt;
      (classRepository.getClassById as jest.Mock).mockResolvedValue(cls);
      (classRepository.save as jest.Mock).mockImplementation(
        (entity: ClassEntity) => Promise.resolve(buildSavedResponse(entity)),
      );
      (bookingRepository.countBookedBookings as jest.Mock).mockResolvedValue(0);

      await handler.execute(
        new EditClassCommand(
          mockGymId,
          mockClassId,
          undefined,
          undefined,
          undefined,
          undefined,
          undefined,
          25,
        ),
      );

      const saved = (classRepository.save as jest.Mock).mock
        .calls[0][0] as ClassEntity;
      expect(saved.startsAt).toBe(original);
    });

    it('rejects a reschedule into a daylight-saving gap with a 400', async () => {
      const cls = buildPublishedClass();
      (classRepository.getClassById as jest.Mock).mockResolvedValue(cls);
      (bookingRepository.countBookedBookings as jest.Mock).mockResolvedValue(0);

      await expect(
        handler.execute(
          new EditClassCommand(
            mockGymId,
            mockClassId,
            undefined,
            undefined,
            undefined,
            '2026-03-29',
            '01:30',
          ),
        ),
      ).rejects.toThrow(BadRequestException);

      expect(classRepository.save).not.toHaveBeenCalled();
    });
  });

  describe('relation edits are re-pointed and the response names come from the reload', () => {
    // The handler later overwrites the relations on the saved object, so capture them at call time.
    let relationsAtSave: Pick<ClassEntity, 'classType' | 'coach' | 'space'>;

    function arrange(reload: ClassEntity | null) {
      const cls = buildPublishedClass();
      jest
        .spyOn(classRepository, 'getClassById')
        .mockResolvedValueOnce(cls)
        .mockResolvedValueOnce(reload);
      jest
        .spyOn(classTypeService, 'getClassTypeById')
        .mockResolvedValue({ id: 'ct-new', gymId: mockGymId } as any);
      jest
        .spyOn(gymStaffService, 'getGymStaffByUserAndGym')
        .mockResolvedValue({ role: 'coach', status: 'active' } as any);
      jest
        .spyOn(spaceService, 'getSpaceById')
        .mockResolvedValue({ id: 'space-new', gymId: mockGymId } as any);
      jest.spyOn(classRepository, 'save').mockImplementation(async (entity) => {
        relationsAtSave = {
          classType: entity.classType,
          coach: entity.coach,
          space: entity.space,
        };
        return entity;
      });
      jest.spyOn(bookingRepository, 'countBookedBookings').mockResolvedValue(0);
      return new EditClassCommand(
        mockGymId,
        mockClassId,
        'ct-new',
        'coach-new',
        'space-new',
      );
    }

    it('saves relation stubs for the changed relations and names the response from the reloaded entity', async () => {
      const reloaded = {
        ...buildPublishedClass(),
        classType: { id: 'ct-new', name: 'Yoga' },
        coach: { id: 'coach-new', name: 'New Coach' },
        space: { id: 'space-new', name: 'Annex' },
      } as unknown as ClassEntity;

      const result = await handler.execute(arrange(reloaded));

      expect(relationsAtSave.classType).toEqual({ id: 'ct-new' });
      expect(relationsAtSave.coach).toEqual({ id: 'coach-new' });
      expect(relationsAtSave.space).toEqual({ id: 'space-new' });
      expect(classRepository.getClassById).toHaveBeenLastCalledWith(
        mockClassId,
        mockGymId,
      );
      expect(result.classTypeName).toBe('Yoga');
      expect(result.coachName).toBe('New Coach');
      expect(result.spaceName).toBe('Annex');
    });

    it('does not throw when the reload finds nothing; names fall back', async () => {
      const result = await handler.execute(arrange(null));

      expect(result.classTypeName).toBe('Unknown');
      expect(result.coachName).toBe('Unknown Coach');
      expect(result.spaceName).toBe('Unknown Space');
    });
  });
});
