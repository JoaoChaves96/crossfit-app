import { Test, TestingModule } from '@nestjs/testing';
import { EventEmitter2 } from '@nestjs/event-emitter';
import { CancelFollowingSeriesHandler } from './cancel-following-series.handler';
import { CancelFollowingSeriesCommand } from '../cancel-following-series.command';
import { ClassRepository } from '../../../repositories/class.repository';
import { ClassEntity } from '../../../domain/class/entities/class.entity';
import { DeleteClassHandler } from './delete-class.handler';
import { NotFoundException, BadRequestException } from '@nestjs/common';

describe('CancelFollowingSeriesHandler', () => {
  let handler: CancelFollowingSeriesHandler;
  let classRepository: ClassRepository;
  let deleteClassHandler: DeleteClassHandler;

  const mockGymId = 'gym-123';
  const mockClassId = 'class-123';
  const mockSeriesId = 'series-123';

  function buildClassEntity(
    id: string,
    state: ClassEntity['state'],
    scheduledDate: string,
    seriesId?: string,
  ): ClassEntity {
    return {
      id,
      gymId: mockGymId,
      classTypeId: 'ct-123',
      coachUserId: 'coach-123',
      spaceId: 'space-123',
      scheduledDate: scheduledDate as unknown as Date,
      scheduledTime: '10:00',
      capacity: 20,
      duration: 60,
      loggable: true,
      state,
      createdAt: new Date(),
      lastModifiedAt: new Date(),
      deletedAt: null,
      seriesId: seriesId || null,
      classType: { name: 'WOD' } as ClassEntity['classType'],
    } as ClassEntity;
  }

  beforeEach(async () => {
    const module: TestingModule = await Test.createTestingModule({
      providers: [
        CancelFollowingSeriesHandler,
        {
          provide: ClassRepository,
          useValue: {
            getClassById: jest.fn(),
            findFollowingInSeries: jest.fn(),
          },
        },
        {
          provide: DeleteClassHandler,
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

    handler = module.get<CancelFollowingSeriesHandler>(
      CancelFollowingSeriesHandler,
    );
    classRepository = module.get<ClassRepository>(ClassRepository);
    deleteClassHandler = module.get<DeleteClassHandler>(DeleteClassHandler);
  });

  it('should be defined', () => {
    expect(handler).toBeDefined();
  });

  describe('anchor class not found', () => {
    it('should throw NotFoundException when anchor class does not exist', async () => {
      jest.spyOn(classRepository, 'getClassById').mockResolvedValue(null);

      const command = new CancelFollowingSeriesCommand(
        mockGymId,
        mockClassId,
      );

      await expect(handler.execute(command)).rejects.toThrow(NotFoundException);
    });
  });

  describe('anchor not in series', () => {
    it('should throw BadRequestException when anchor has no seriesId', async () => {
      const anchor = buildClassEntity(mockClassId, 'published', '2026-06-01');
      jest.spyOn(classRepository, 'getClassById').mockResolvedValue(anchor);

      const command = new CancelFollowingSeriesCommand(
        mockGymId,
        mockClassId,
      );

      await expect(handler.execute(command)).rejects.toThrow(BadRequestException);
    });
  });

  describe('successful cancellation of multiple classes', () => {
    it('cancels the anchor and every later class', async () => {
      const anchor = buildClassEntity(
        mockClassId,
        'published',
        '2026-06-01',
        mockSeriesId,
      );
      const following = [
        anchor, // the anchor is included
        buildClassEntity(
          'class-456',
          'published',
          '2026-06-08',
          mockSeriesId,
        ),
        buildClassEntity(
          'class-789',
          'published',
          '2026-06-15',
          mockSeriesId,
        ),
      ];

      jest.spyOn(classRepository, 'getClassById').mockResolvedValue(anchor);
      jest
        .spyOn(classRepository, 'findFollowingInSeries')
        .mockResolvedValue(following);

      jest.spyOn(deleteClassHandler, 'execute').mockResolvedValue({
        id: 'any-id',
        deletedAt: new Date(),
      });

      const command = new CancelFollowingSeriesCommand(
        mockGymId,
        mockClassId,
      );

      const result = await handler.execute(command);

      expect(result.cancelled).toBe(3);
      expect(result.skipped).toHaveLength(0);
      expect(deleteClassHandler.execute).toHaveBeenCalledTimes(3);
    });
  });

  describe('skip non-published classes', () => {
    it('skips a non-published class with reason not_published and does not call delete', async () => {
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
        buildClassEntity(
          'class-789',
          'published',
          '2026-06-15',
          mockSeriesId,
        ),
      ];

      jest.spyOn(classRepository, 'getClassById').mockResolvedValue(anchor);
      jest
        .spyOn(classRepository, 'findFollowingInSeries')
        .mockResolvedValue(following);

      jest.spyOn(deleteClassHandler, 'execute').mockResolvedValue({
        id: 'any-id',
        deletedAt: new Date(),
      });

      const command = new CancelFollowingSeriesCommand(
        mockGymId,
        mockClassId,
      );

      const result = await handler.execute(command);

      expect(result.cancelled).toBe(2);
      expect(result.skipped).toHaveLength(1);
      expect(result.skipped[0]).toEqual({
        classId: 'class-456',
        scheduledDate: '2026-06-08',
        reason: 'not_published',
      });
      // delete should only be called for the two published classes
      expect(deleteClassHandler.execute).toHaveBeenCalledTimes(2);
    });
  });

  describe('handle delete handler failures', () => {
    it('reports failed when the delete handler throws unexpectedly and continues', async () => {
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
          'published',
          '2026-06-08',
          mockSeriesId,
        ),
        buildClassEntity(
          'class-789',
          'published',
          '2026-06-15',
          mockSeriesId,
        ),
      ];

      jest.spyOn(classRepository, 'getClassById').mockResolvedValue(anchor);
      jest
        .spyOn(classRepository, 'findFollowingInSeries')
        .mockResolvedValue(following);

      let callCount = 0;
      jest.spyOn(deleteClassHandler, 'execute').mockImplementation(() => {
        callCount++;
        if (callCount === 2) {
          // Fail on the second call
          throw new Error('Unexpected error');
        }
        return Promise.resolve({
          id: 'any-id',
          deletedAt: new Date(),
        });
      });

      const command = new CancelFollowingSeriesCommand(
        mockGymId,
        mockClassId,
      );

      const result = await handler.execute(command);

      expect(result.cancelled).toBe(2);
      expect(result.skipped).toHaveLength(1);
      expect(result.skipped[0]).toEqual({
        classId: 'class-456',
        scheduledDate: '2026-06-08',
        reason: 'failed',
      });
      // delete should be called 3 times (even though the second one fails, we continue)
      expect(deleteClassHandler.execute).toHaveBeenCalledTimes(3);
    });
  });

  describe('a second run on empty series', () => {
    it('returns cancelled 0 when repository returns empty following set after deletion', async () => {
      const anchor = buildClassEntity(
        mockClassId,
        'published',
        '2026-06-01',
        mockSeriesId,
      );

      jest.spyOn(classRepository, 'getClassById').mockResolvedValue(anchor);
      jest.spyOn(classRepository, 'findFollowingInSeries').mockResolvedValue([]);

      const command = new CancelFollowingSeriesCommand(
        mockGymId,
        mockClassId,
      );

      const result = await handler.execute(command);

      expect(result.cancelled).toBe(0);
      expect(result.skipped).toHaveLength(0);
      expect(deleteClassHandler.execute).toHaveBeenCalledTimes(0);
    });
  });
});
