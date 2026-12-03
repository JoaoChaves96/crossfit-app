import { Test, TestingModule } from '@nestjs/testing';
import { EventEmitter2 } from '@nestjs/event-emitter';
import { EditFollowingSeriesHandler } from './edit-following-series.handler';
import { EditFollowingSeriesCommand } from '../edit-following-series.command';
import { EditClassResponseDto } from '../dto/edit-class-response.dto';
import { EditFollowingSeriesDto } from '../dto/edit-following-series.dto';
import { ClassRepository } from '../../../repositories/class.repository';
import { ClassEntity } from '../../../domain/class/entities/class.entity';
import { EditClassHandler } from './edit-class.handler';
import { NotFoundException, BadRequestException } from '@nestjs/common';
import { BookingRepository } from '../../../repositories/booking.repository';
import { ClassTypeService } from '../../../domain/class-type/class-type.service';
import { GymStaffService } from '../../../domain/gym-staff/gym-staff.service';
import { SpaceService } from '../../../domain/space/space.service';
import { GymService } from '../../../domain/gym/gym.service';

describe('EditFollowingSeriesHandler', () => {
  let handler: EditFollowingSeriesHandler;
  let classRepository: ClassRepository;
  let editClassHandler: EditClassHandler;
  let bookingRepository: BookingRepository;
  let classTypeService: ClassTypeService;
  let gymStaffService: GymStaffService;
  let spaceService: SpaceService;
  let gymService: GymService;

  const mockGymId = 'gym-123';
  const mockClassId = 'class-123';
  const mockSeriesId = 'series-123';
  const mockCoachId = 'coach-123';
  const mockSpaceId = 'space-123';
  const mockClassTypeId = 'ct-123';

  function buildClassEntity(
    id: string,
    state: ClassEntity['state'],
    scheduledDate: string,
    seriesId?: string,
    scheduledTime?: string,
  ): ClassEntity {
    return {
      id,
      gymId: mockGymId,
      classTypeId: mockClassTypeId,
      coachUserId: mockCoachId,
      spaceId: mockSpaceId,
      scheduledDate: scheduledDate as unknown as Date,
      scheduledTime: scheduledTime || '10:00',
      capacity: 20,
      duration: 60,
      loggable: true,
      state,
      createdAt: new Date(),
      lastModifiedAt: new Date(),
      deletedAt: null,
      seriesId: seriesId || null,
      classType: { name: 'WOD' } as ClassEntity['classType'],
      startsAt: new Date('2026-06-01T10:00:00Z'),
      reminderSentAt: new Date('2026-06-01T09:00:00Z'),
    } as ClassEntity;
  }

  beforeEach(async () => {
    const module: TestingModule = await Test.createTestingModule({
      providers: [
        EditFollowingSeriesHandler,
        {
          provide: ClassRepository,
          useValue: {
            getClassById: jest.fn(),
            findFollowingInSeries: jest.fn(),
            save: jest.fn(),
          },
        },
        {
          provide: BookingRepository,
          useValue: {
            countBookedBookings: jest.fn(),
          },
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
            getGymById: jest.fn(),
          },
        },
        {
          provide: EditClassHandler,
          useValue: {
            execute: jest.fn(),
          },
        },
        {
          provide: EventEmitter2,
          useValue: { emit: jest.fn() },
        },
      ],
    }).compile();

    handler = module.get<EditFollowingSeriesHandler>(
      EditFollowingSeriesHandler,
    );
    classRepository = module.get<ClassRepository>(ClassRepository);
    editClassHandler = module.get<EditClassHandler>(EditClassHandler);
    bookingRepository = module.get<BookingRepository>(BookingRepository);
    classTypeService = module.get<ClassTypeService>(ClassTypeService);
    gymStaffService = module.get<GymStaffService>(GymStaffService);
    spaceService = module.get<SpaceService>(SpaceService);
    gymService = module.get<GymService>(GymService);
  });

  it('should be defined', () => {
    expect(handler).toBeDefined();
  });

  describe('anchor class not found', () => {
    it('should throw NotFoundException when anchor class does not exist', async () => {
      jest.spyOn(classRepository, 'getClassById').mockResolvedValue(null);

      const patch: EditFollowingSeriesDto = {
        coachUserId: 'new-coach-id',
      };
      const command = new EditFollowingSeriesCommand(
        mockGymId,
        mockClassId,
        patch,
      );

      await expect(handler.execute(command)).rejects.toThrow(NotFoundException);
    });
  });

  describe('anchor not in series', () => {
    it('should throw BadRequestException when anchor has no seriesId', async () => {
      const anchor = buildClassEntity(mockClassId, 'published', '2026-06-01');
      jest.spyOn(classRepository, 'getClassById').mockResolvedValue(anchor);

      const patch: EditFollowingSeriesDto = {
        coachUserId: 'new-coach-id',
      };
      const command = new EditFollowingSeriesCommand(
        mockGymId,
        mockClassId,
        patch,
      );

      await expect(handler.execute(command)).rejects.toThrow(
        BadRequestException,
      );
    });
  });

  describe('empty patch', () => {
    it('should return 400 when patch has no defined fields', async () => {
      const anchor = buildClassEntity(
        mockClassId,
        'published',
        '2026-06-01',
        mockSeriesId,
      );
      jest.spyOn(classRepository, 'getClassById').mockResolvedValue(anchor);

      const patch: EditFollowingSeriesDto = {};
      const command = new EditFollowingSeriesCommand(
        mockGymId,
        mockClassId,
        patch,
      );

      await expect(handler.execute(command)).rejects.toThrow(
        'No fields to update',
      );
    });
  });

  describe('scheduledDate in the patch', () => {
    const editResult: EditClassResponseDto = {
      id: 'any-id',
      classTypeId: 'ct-id',
      classTypeName: 'WOD',
      scheduledDate: '2026-06-01',
      scheduledTime: '10:00',
      coachName: 'Coach',
      spaceName: 'Space',
      capacity: 20,
      duration: 60,
      bookedCount: 0,
      state: 'published',
    };

    it('ignores scheduledDate when a real field is also patched', async () => {
      const anchor = buildClassEntity(
        mockClassId,
        'published',
        '2026-06-01',
        mockSeriesId,
      );
      jest.spyOn(classRepository, 'getClassById').mockResolvedValue(anchor);
      jest
        .spyOn(classRepository, 'findFollowingInSeries')
        .mockResolvedValue([anchor]);
      jest.spyOn(gymStaffService, 'getGymStaffByUserAndGym').mockResolvedValue({
        gymId: mockGymId,
        userId: 'new-coach-id',
        role: 'coach',
        status: 'active',
      } as any);
      jest.spyOn(editClassHandler, 'execute').mockResolvedValue(editResult);

      const patch = {
        scheduledDate: '2030-01-01',
        coachUserId: 'new-coach-id',
      } as EditFollowingSeriesDto;
      await handler.execute(
        new EditFollowingSeriesCommand(mockGymId, mockClassId, patch),
      );

      const editCall = (editClassHandler.execute as jest.Mock).mock.calls[0][0];
      expect(editCall.coachUserId).toBe('new-coach-id');
      expect(editCall.scheduledDate).toBeUndefined();
    });

    it('is a 400 when scheduledDate is the only field', async () => {
      const anchor = buildClassEntity(
        mockClassId,
        'published',
        '2026-06-01',
        mockSeriesId,
      );
      jest.spyOn(classRepository, 'getClassById').mockResolvedValue(anchor);

      const patch = { scheduledDate: '2030-01-01' } as EditFollowingSeriesDto;
      await expect(
        handler.execute(
          new EditFollowingSeriesCommand(mockGymId, mockClassId, patch),
        ),
      ).rejects.toThrow(BadRequestException);
      expect(editClassHandler.execute).not.toHaveBeenCalled();
    });
  });

  describe('shared input validation - bad class type', () => {
    it('should fail the whole request if class type does not exist', async () => {
      const anchor = buildClassEntity(
        mockClassId,
        'published',
        '2026-06-01',
        mockSeriesId,
      );
      jest.spyOn(classRepository, 'getClassById').mockResolvedValue(anchor);
      jest.spyOn(classTypeService, 'getClassTypeById').mockResolvedValue(null);

      const patch: EditFollowingSeriesDto = {
        classTypeId: 'bad-ct-id',
      };
      const command = new EditFollowingSeriesCommand(
        mockGymId,
        mockClassId,
        patch,
      );

      await expect(handler.execute(command)).rejects.toThrow(NotFoundException);
      expect(editClassHandler.execute).not.toHaveBeenCalled();
    });
  });

  describe('shared input validation - bad space', () => {
    it('should fail the whole request if space does not exist', async () => {
      const anchor = buildClassEntity(
        mockClassId,
        'published',
        '2026-06-01',
        mockSeriesId,
      );
      jest.spyOn(classRepository, 'getClassById').mockResolvedValue(anchor);
      jest.spyOn(spaceService, 'getSpaceById').mockResolvedValue(null);

      const patch: EditFollowingSeriesDto = {
        spaceId: 'bad-space-id',
      };
      const command = new EditFollowingSeriesCommand(
        mockGymId,
        mockClassId,
        patch,
      );

      await expect(handler.execute(command)).rejects.toThrow(NotFoundException);
      expect(editClassHandler.execute).not.toHaveBeenCalled();
    });
  });

  describe('shared input validation - bad coach', () => {
    it('should fail the whole request if coach does not exist', async () => {
      const anchor = buildClassEntity(
        mockClassId,
        'published',
        '2026-06-01',
        mockSeriesId,
      );
      jest.spyOn(classRepository, 'getClassById').mockResolvedValue(anchor);
      jest
        .spyOn(gymStaffService, 'getGymStaffByUserAndGym')
        .mockResolvedValue(null);

      const patch: EditFollowingSeriesDto = {
        coachUserId: 'bad-coach-id',
      };
      const command = new EditFollowingSeriesCommand(
        mockGymId,
        mockClassId,
        patch,
      );

      await expect(handler.execute(command)).rejects.toThrow(NotFoundException);
      expect(editClassHandler.execute).not.toHaveBeenCalled();
    });
  });

  describe('more shared-input rejections (nothing is edited)', () => {
    let anchor: ClassEntity;

    beforeEach(() => {
      anchor = buildClassEntity(
        mockClassId,
        'published',
        '2026-06-01',
        mockSeriesId,
      );
      jest.spyOn(classRepository, 'getClassById').mockResolvedValue(anchor);
      jest
        .spyOn(classRepository, 'findFollowingInSeries')
        .mockResolvedValue([anchor]);
    });

    async function expectRejected(
      patch: Partial<EditFollowingSeriesDto>,
      error: new (...args: any[]) => Error,
    ) {
      await expect(
        handler.execute(
          new EditFollowingSeriesCommand(mockGymId, mockClassId, patch),
        ),
      ).rejects.toThrow(error);
      expect(editClassHandler.execute).not.toHaveBeenCalled();
    }

    const staff = (role: string, status: string) =>
      ({ gymId: mockGymId, userId: 'u', role, status }) as any;

    it('inactive coach is a 400', async () => {
      jest
        .spyOn(gymStaffService, 'getGymStaffByUserAndGym')
        .mockResolvedValue(staff('coach', 'disabled'));
      await expectRejected({ coachUserId: 'u' }, BadRequestException);
    });

    it('staff who is neither coach nor owner is a 400', async () => {
      jest
        .spyOn(gymStaffService, 'getGymStaffByUserAndGym')
        .mockResolvedValue(staff('receptionist', 'active'));
      await expectRejected({ coachUserId: 'u' }, BadRequestException);
    });

    it('class type of another gym is a 400', async () => {
      jest
        .spyOn(classTypeService, 'getClassTypeById')
        .mockResolvedValue({ id: 'ct', gymId: 'other-gym' } as any);
      await expectRejected({ classTypeId: 'ct' }, BadRequestException);
    });

    it('space of another gym is a 400', async () => {
      jest
        .spyOn(spaceService, 'getSpaceById')
        .mockResolvedValue({ id: 'sp', gymId: 'other-gym' } as any);
      await expectRejected({ spaceId: 'sp' }, BadRequestException);
    });

    it('capacity 0 is a 400', async () => {
      await expectRejected({ capacity: 0 }, BadRequestException);
    });

    it('a missing gym is a 404 when scheduledTime is patched', async () => {
      jest.spyOn(gymService, 'getGymById').mockResolvedValue(null);
      await expectRejected({ scheduledTime: '10:00' }, NotFoundException);
    });
  });

  describe('skip non-published classes', () => {
    it('skips a non-published class with reason not_published and does not call edit handler', async () => {
      const anchor = buildClassEntity(
        mockClassId,
        'published',
        '2026-06-01',
        mockSeriesId,
      );
      const following = [
        anchor,
        buildClassEntity(
          'class-456',
          'booking_closed',
          '2026-06-08',
          mockSeriesId,
        ), // not published
        buildClassEntity('class-789', 'published', '2026-06-15', mockSeriesId),
      ];

      jest.spyOn(classRepository, 'getClassById').mockResolvedValue(anchor);
      jest
        .spyOn(classRepository, 'findFollowingInSeries')
        .mockResolvedValue(following);
      jest.spyOn(editClassHandler, 'execute').mockResolvedValue({
        id: 'any-id',
        classTypeId: 'ct-id',
        classTypeName: 'WOD',
        scheduledDate: '2026-06-01',
        scheduledTime: '10:00',
        coachName: 'Coach',
        spaceName: 'Space',
        capacity: 20,
        duration: 60,
        bookedCount: 0,
        state: 'published',
      });

      const patch: EditFollowingSeriesDto = {
        coachUserId: 'new-coach-id',
      };
      const command = new EditFollowingSeriesCommand(
        mockGymId,
        mockClassId,
        patch,
      );

      // Validate coach once upfront
      jest.spyOn(gymStaffService, 'getGymStaffByUserAndGym').mockResolvedValue({
        id: 'staff-id',
        gymId: mockGymId,
        userId: 'new-coach-id',
        role: 'coach',
        status: 'active',
      } as any);

      const result = await handler.execute(command);

      expect(result.updated).toBe(2);
      expect(result.skipped).toHaveLength(1);
      expect(result.skipped[0]).toEqual({
        classId: 'class-456',
        scheduledDate: '2026-06-08',
        reason: 'not_published',
      });
      // edit handler should only be called for the two published classes
      expect(editClassHandler.execute).toHaveBeenCalledTimes(2);
    });
  });

  describe('skip capacity_below_booked', () => {
    it('skips a class when capacity is below booked count and does not call edit handler', async () => {
      const anchor = buildClassEntity(
        mockClassId,
        'published',
        '2026-06-01',
        mockSeriesId,
      );
      const following = [
        anchor,
        buildClassEntity('class-456', 'published', '2026-06-08', mockSeriesId),
      ];

      jest.spyOn(classRepository, 'getClassById').mockResolvedValue(anchor);
      jest
        .spyOn(classRepository, 'findFollowingInSeries')
        .mockResolvedValue(following);
      jest
        .spyOn(bookingRepository, 'countBookedBookings')
        .mockImplementation(async (classId: string) => {
          return classId === mockClassId ? 5 : 15; // anchor has 5 booked, second class has 15
        });
      jest.spyOn(editClassHandler, 'execute').mockResolvedValue({
        id: 'any-id',
        classTypeId: 'ct-id',
        classTypeName: 'WOD',
        scheduledDate: '2026-06-01',
        scheduledTime: '10:00',
        coachName: 'Coach',
        spaceName: 'Space',
        capacity: 20,
        duration: 60,
        bookedCount: 0,
        state: 'published',
      });

      const patch: EditFollowingSeriesDto = {
        capacity: 10,
      };
      const command = new EditFollowingSeriesCommand(
        mockGymId,
        mockClassId,
        patch,
      );

      const result = await handler.execute(command);

      expect(result.updated).toBe(1);
      expect(result.skipped).toHaveLength(1);
      expect(result.skipped[0]).toEqual({
        classId: 'class-456',
        scheduledDate: '2026-06-08',
        reason: 'capacity_below_booked',
      });
      // edit handler should only be called for the first class (capacity check passes)
      expect(editClassHandler.execute).toHaveBeenCalledTimes(1);
    });
  });

  describe('skip invalid_time DST gap', () => {
    it('skips a class when scheduledTime resolves to invalid in gym timezone (DST gap)', async () => {
      const anchor = buildClassEntity(
        mockClassId,
        'published',
        '2026-03-29', // Last Sunday of March - DST change date in Lisbon
        mockSeriesId,
      );
      const following = [
        anchor,
        buildClassEntity(
          'class-456',
          'published',
          '2026-04-05', // Following Sunday - no DST issue
          mockSeriesId,
          '10:00',
        ),
      ];

      jest.spyOn(classRepository, 'getClassById').mockResolvedValue(anchor);
      jest
        .spyOn(classRepository, 'findFollowingInSeries')
        .mockResolvedValue(following);
      jest.spyOn(gymService, 'getGymById').mockResolvedValue({
        id: mockGymId,
        name: 'Test Gym',
        timezone: 'Europe/Lisbon',
        status: 'active',
      } as any);
      jest.spyOn(editClassHandler, 'execute').mockResolvedValue({
        id: 'any-id',
        classTypeId: 'ct-id',
        classTypeName: 'WOD',
        scheduledDate: '2026-04-05',
        scheduledTime: '01:30',
        coachName: 'Coach',
        spaceName: 'Space',
        capacity: 20,
        duration: 60,
        bookedCount: 0,
        state: 'published',
      });

      // Note: 01:30 on 2026-03-29 in Europe/Lisbon is in the DST gap (clocks go forward at 01:00)
      // This should be caught by resolveZonedStart in the pre-check
      const patch: EditFollowingSeriesDto = {
        scheduledTime: '01:30',
      };
      const command = new EditFollowingSeriesCommand(
        mockGymId,
        mockClassId,
        patch,
      );

      const result = await handler.execute(command);

      expect(result.updated).toBe(1);
      expect(result.skipped).toHaveLength(1);
      expect(result.skipped[0]).toEqual({
        classId: mockClassId,
        scheduledDate: '2026-03-29',
        reason: 'invalid_time',
      });
      // edit handler should only be called for the second class
      expect(editClassHandler.execute).toHaveBeenCalledTimes(1);
      const editedCall = (editClassHandler.execute as jest.Mock).mock
        .calls[0][0];
      expect(editedCall.classId).toBe('class-456');
      expect(editedCall.scheduledTime).toBe('01:30');
    });
  });

  describe('apply only supplied fields', () => {
    it('applies only the supplied fields (coach-only patch)', async () => {
      const anchor = buildClassEntity(
        mockClassId,
        'published',
        '2026-06-01',
        mockSeriesId,
      );
      const following = [anchor];

      jest.spyOn(classRepository, 'getClassById').mockResolvedValue(anchor);
      jest
        .spyOn(classRepository, 'findFollowingInSeries')
        .mockResolvedValue(following);
      jest.spyOn(gymStaffService, 'getGymStaffByUserAndGym').mockResolvedValue({
        id: 'staff-id',
        gymId: mockGymId,
        userId: 'new-coach-id',
        role: 'coach',
        status: 'active',
      } as any);
      jest.spyOn(editClassHandler, 'execute').mockResolvedValue({
        id: 'any-id',
        classTypeId: 'ct-id',
        classTypeName: 'WOD',
        scheduledDate: '2026-06-01',
        scheduledTime: '10:00',
        coachName: 'New Coach',
        spaceName: 'Space',
        capacity: 20,
        duration: 60,
        bookedCount: 0,
        state: 'published',
      });

      const patch: EditFollowingSeriesDto = {
        coachUserId: 'new-coach-id',
      };
      const command = new EditFollowingSeriesCommand(
        mockGymId,
        mockClassId,
        patch,
      );

      const result = await handler.execute(command);

      expect(result.updated).toBe(1);
      expect(editClassHandler.execute).toHaveBeenCalled();

      const editCall = (editClassHandler.execute as jest.Mock).mock.calls[0][0];
      expect(editCall.coachUserId).toBe('new-coach-id');
      expect(editCall.classTypeId).toBeUndefined();
      expect(editCall.spaceId).toBeUndefined();
      expect(editCall.capacity).toBeUndefined();
      expect(editCall.scheduledDate).toBeUndefined();
    });
  });

  describe('hand-moved class keeps its time', () => {
    it('a class edited by hand earlier keeps its untouched field under a coach-only cascade', async () => {
      const anchor = buildClassEntity(
        mockClassId,
        'published',
        '2026-06-01',
        mockSeriesId,
        '09:00',
      );
      const following = [
        anchor,
        buildClassEntity(
          'class-456',
          'published',
          '2026-06-08',
          mockSeriesId,
          '15:00', // hand-edited to a different time
        ),
      ];

      jest.spyOn(classRepository, 'getClassById').mockResolvedValue(anchor);
      jest
        .spyOn(classRepository, 'findFollowingInSeries')
        .mockResolvedValue(following);
      jest.spyOn(gymStaffService, 'getGymStaffByUserAndGym').mockResolvedValue({
        id: 'staff-id',
        gymId: mockGymId,
        userId: 'new-coach-id',
        role: 'coach',
        status: 'active',
      } as any);
      jest.spyOn(editClassHandler, 'execute').mockResolvedValue({
        id: 'any-id',
        classTypeId: 'ct-id',
        classTypeName: 'WOD',
        scheduledDate: '2026-06-08',
        scheduledTime: '15:00', // keeps the hand-edited time
        coachName: 'New Coach',
        spaceName: 'Space',
        capacity: 20,
        duration: 60,
        bookedCount: 0,
        state: 'published',
      });

      const patch: EditFollowingSeriesDto = {
        coachUserId: 'new-coach-id',
      };
      const command = new EditFollowingSeriesCommand(
        mockGymId,
        mockClassId,
        patch,
      );

      const result = await handler.execute(command);

      expect(result.updated).toBe(2);

      // Classes hold different times (09:00 vs hand-edited 15:00); neither command carries one
      const calls = (editClassHandler.execute as jest.Mock).mock.calls.map(
        (c) => c[0],
      );
      expect(calls.map((c) => c.classId)).toEqual([mockClassId, 'class-456']);
      for (const call of calls) {
        expect(call.coachUserId).toBe('new-coach-id');
        expect(call.scheduledTime).toBeUndefined();
      }
    });
  });

  describe('unexpected error handled as failed', () => {
    it('reports failed when edit handler throws unexpectedly and continues', async () => {
      const anchor = buildClassEntity(
        mockClassId,
        'published',
        '2026-06-01',
        mockSeriesId,
      );
      const following = [
        anchor,
        buildClassEntity('class-456', 'published', '2026-06-08', mockSeriesId),
        buildClassEntity('class-789', 'published', '2026-06-15', mockSeriesId),
      ];

      jest.spyOn(classRepository, 'getClassById').mockResolvedValue(anchor);
      jest
        .spyOn(classRepository, 'findFollowingInSeries')
        .mockResolvedValue(following);
      jest.spyOn(gymStaffService, 'getGymStaffByUserAndGym').mockResolvedValue({
        id: 'staff-id',
        gymId: mockGymId,
        userId: 'new-coach-id',
        role: 'coach',
        status: 'active',
      } as any);

      let callCount = 0;
      jest.spyOn(editClassHandler, 'execute').mockImplementation(() => {
        callCount++;
        if (callCount === 2) {
          throw new Error('Unexpected error');
        }
        return Promise.resolve({
          id: 'any-id',
          classTypeId: 'ct-id',
          classTypeName: 'WOD',
          scheduledDate: '2026-06-08',
          scheduledTime: '10:00',
          coachName: 'Coach',
          spaceName: 'Space',
          capacity: 20,
          duration: 60,
          bookedCount: 0,
          state: 'published',
        });
      });

      const patch: EditFollowingSeriesDto = {
        coachUserId: 'new-coach-id',
      };
      const command = new EditFollowingSeriesCommand(
        mockGymId,
        mockClassId,
        patch,
      );

      const result = await handler.execute(command);

      expect(result.updated).toBe(2);
      expect(result.skipped).toHaveLength(1);
      expect(result.skipped[0]).toEqual({
        classId: 'class-456',
        scheduledDate: '2026-06-08',
        reason: 'failed',
      });
      expect(editClassHandler.execute).toHaveBeenCalledTimes(3);
    });
  });
});
