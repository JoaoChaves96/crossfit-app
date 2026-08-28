import { Test, TestingModule } from '@nestjs/testing';
import { ClassLifecycleScheduler } from './class-lifecycle.scheduler';
import { ClassRepository } from '../../repositories/class.repository';
import { ClassEntity } from './entities/class.entity';

describe('ClassLifecycleScheduler', () => {
  let scheduler: ClassLifecycleScheduler;
  let classRepository: {
    getClassesByStates: jest.Mock;
    saveMany: jest.Mock;
  };

  // Class starts 2026-08-12T10:00:00Z, runs 60 minutes.
  const START = '2026-08-12T10:00:00Z';

  const buildClass = (
    state: ClassEntity['state'],
    overrides: Partial<ClassEntity> = {},
  ): ClassEntity =>
    ({
      id: 'class-1',
      state,
      // `@Column('date')` hydrates as a bare 'YYYY-MM-DD' string, never a Date.
      scheduledDate: '2026-08-12' as unknown as Date,
      scheduledTime: '10:00',
      // The instant is resolved at write time in the gym's zone; these tests
      // pick a gym whose offset happens to be UTC+0 so the naive columns and
      // `startsAt` agree. The suite below covers the case where they don't.
      startsAt: new Date(START),
      duration: 60,
      ...overrides,
    }) as ClassEntity;

  /** Runs a tick with the wall clock pinned to `now`, returns the saved rows. */
  const tickAt = async (now: string, classes: ClassEntity[]) => {
    jest.setSystemTime(new Date(now));
    classRepository.getClassesByStates.mockResolvedValue(classes);
    await scheduler.advanceClassStates();
    return classRepository.saveMany.mock.calls[0]?.[0] ?? [];
  };

  beforeEach(async () => {
    jest.useFakeTimers();

    const module: TestingModule = await Test.createTestingModule({
      providers: [
        ClassLifecycleScheduler,
        {
          provide: ClassRepository,
          useValue: {
            getClassesByStates: jest.fn(),
            saveMany: jest.fn().mockResolvedValue(undefined),
          },
        },
      ],
    }).compile();

    scheduler = module.get(ClassLifecycleScheduler);
    classRepository = module.get(ClassRepository);
  });

  afterEach(() => {
    jest.useRealTimers();
  });

  // The booking-close lead time defines exactly how long the waitlist is inert:
  // cancellation is the only promotion path and it rejects any class past
  // `published`, so a seat freed inside this window can never be reassigned
  // (see DECISIONS.md → Absence Does Not Promote). Five minutes is the ratified
  // value; widening it silently widens that dead window.
  describe('booking closes 5 minutes before the class starts', () => {
    it('leaves a class published 6 minutes before start', async () => {
      const saved = await tickAt('2026-08-12T09:54:00Z', [buildClass('published')]);

      expect(saved).toHaveLength(0);
    });

    it('closes booking exactly 5 minutes before start', async () => {
      const saved = await tickAt('2026-08-12T09:55:00Z', [buildClass('published')]);

      expect(saved).toHaveLength(1);
      expect(saved[0].state).toBe('booking_closed');
    });

    it('still only closes booking - not starts the class - 1 minute before start', async () => {
      const saved = await tickAt('2026-08-12T09:59:00Z', [buildClass('published')]);

      expect(saved[0].state).toBe('booking_closed');
    });
  });

  describe('the remaining transitions', () => {
    it('starts a booking_closed class at its scheduled time', async () => {
      const saved = await tickAt(START, [buildClass('booking_closed')]);

      expect(saved[0].state).toBe('in_progress');
    });

    it('completes an in_progress class once its duration has elapsed', async () => {
      const saved = await tickAt('2026-08-12T11:00:00Z', [buildClass('in_progress')]);

      expect(saved[0].state).toBe('completed');
    });

    it('leaves an in_progress class alone while it is still running', async () => {
      const saved = await tickAt('2026-08-12T10:30:00Z', [buildClass('in_progress')]);

      expect(saved).toHaveLength(0);
    });

    it('does not save anything when no class is due to transition', async () => {
      await tickAt('2026-08-12T08:00:00Z', [buildClass('published')]);

      expect(classRepository.saveMany).not.toHaveBeenCalled();
    });
  });

  // These two fix the scheduler to the resolved instant. The naive columns say
  // 09:30 while `startsAt` says 08:30Z, i.e. the gym sits at UTC+1: a UTC
  // reading of the naive columns puts the start an hour late, and a
  // server-local reading (the pinned host is America/New_York, UTC-4) four
  // hours late. Either misreading leaves both classes untransitioned.
  describe('reads the resolved start instant', () => {
    const zoned = (state: ClassEntity['state']) =>
      buildClass(state, {
        scheduledDate: '2026-07-15' as unknown as Date,
        scheduledTime: '09:30',
        startsAt: new Date('2026-07-15T08:30:00.000Z'),
      });

    it('transitions on startsAt and ignores the naive columns entirely', async () => {
      // 08:29Z is inside the 5-minute pre-start window, so booking closes now.
      const saved = await tickAt('2026-07-15T08:29:00Z', [zoned('published')]);

      expect(saved).toHaveLength(1);
      expect(saved[0].state).toBe('booking_closed');
    });

    it('completes a class duration minutes after startsAt', async () => {
      const saved = await tickAt('2026-07-15T09:31:00Z', [zoned('in_progress')]);

      expect(saved).toHaveLength(1);
      expect(saved[0].state).toBe('completed');
    });
  });
});
