import { Test } from '@nestjs/testing';
import { BadRequestException, ForbiddenException } from '@nestjs/common';
import { ClassScheduleService } from './class-schedule.service';
import { ClassRepository } from '../../repositories/class.repository';
import { BookingRepository } from '../../repositories/booking.repository';
import { GymMembershipRepository } from '../../repositories/gym-membership.repository';
import { AthleteMembershipPlanRepository } from '../../repositories/athlete-membership-plan.repository';
import { GymStaffService } from '../../domain/gym-staff/gym-staff.service';
import { GymService } from '../../domain/gym/gym.service';

/**
 * Plan coverage is truncated on the SERVER-LOCAL calendar, so these assertions
 * are only meaningful under a known, non-UTC offset. The zone is pinned to
 * America/New_York (UTC-4 in August) by jest `globalSetup` — see
 * `test/jest-tz.setup.ts` for why it cannot be pinned from inside this file.
 */
const NOW = new Date('2026-08-11T14:00:00.000Z'); // 2026-08-11 10:00 EDT

/** A wall-clock instant in the pinned zone. */
const nyDate = (
  year: number,
  month: number,
  day: number,
  hour = 9,
  minute = 0,
) => new Date(year, month - 1, day, hour, minute, 0);

function buildClass(overrides: Record<string, unknown> = {}) {
  return {
    id: 'class-1',
    gymId: 'gym-1',
    classTypeId: 'ct-1',
    classType: { name: 'WOD' },
    scheduledDate: nyDate(2026, 8, 12),
    scheduledTime: '09:00',
    startsAt: new Date('2026-08-12T13:00:00.000Z'),
    coachUserId: 'coach-1',
    coach: { name: 'Coach Ann' },
    spaceId: 'space-1',
    space: { name: 'Main Floor' },
    capacity: 20,
    duration: 60,
    state: 'published',
    ...overrides,
  };
}

describe('ClassScheduleService — plan expiry', () => {
  let service: ClassScheduleService;
  const getClassesByGym = jest.fn();
  const getClassById = jest.fn();
  const countBookedBookings = jest.fn();
  const countBookedBookingsByClasses = jest.fn();
  const getActiveGymMembershipByUserAndGym = jest.fn();
  const getActivePlanByGymMembership = jest.fn();
  const getGymById = jest.fn();

  beforeEach(async () => {
    [
      getClassesByGym,
      getClassById,
      countBookedBookings,
      countBookedBookingsByClasses,
      getActiveGymMembershipByUserAndGym,
      getActivePlanByGymMembership,
      getGymById,
    ].forEach((m) => m.mockReset());

    countBookedBookings.mockResolvedValue(0);
    countBookedBookingsByClasses.mockResolvedValue(new Map());
    getGymById.mockResolvedValue({ id: 'gym-1', name: 'CrossFit Downtown' });
    getActiveGymMembershipByUserAndGym.mockResolvedValue({ id: 'gm-1' });
    // autoRoll true is the production default, so the unlimited baseline uses it:
    // an unlimited plan must be unaffected by the auto-roll derivation.
    getActivePlanByGymMembership.mockResolvedValue({
      id: 'amp-1',
      status: 'active',
      expiresAt: null,
      autoRoll: true,
      membershipPlan: {
        id: 'plan-1',
        name: 'Unlimited',
        classTypes: ['ct-1'],
        billingCycle: 'monthly',
      },
    });

    jest.useFakeTimers();
    jest.setSystemTime(NOW);

    const moduleRef = await Test.createTestingModule({
      providers: [
        ClassScheduleService,
        {
          provide: ClassRepository,
          useValue: { getClassesByGym, getClassById },
        },
        {
          provide: BookingRepository,
          useValue: { countBookedBookings, countBookedBookingsByClasses },
        },
        {
          provide: GymMembershipRepository,
          useValue: { getActiveGymMembershipByUserAndGym },
        },
        {
          provide: AthleteMembershipPlanRepository,
          useValue: { getActivePlanByGymMembership },
        },
        {
          provide: GymStaffService,
          useValue: {
            isCoach: jest.fn().mockResolvedValue(false),
            isGymOwner: jest.fn().mockResolvedValue(false),
          },
        },
        { provide: GymService, useValue: { getGymById } },
      ],
    }).compile();

    service = moduleRef.get(ClassScheduleService);
  });

  afterEach(() => {
    jest.useRealTimers();
  });

  it('runs under the pinned timezone the coverage assertions depend on', () => {
    // Guards the assertions below: if this offset ever reads 0, local and UTC
    // truncation coincide and the boundary cases stop discriminating.
    expect(NOW.getTimezoneOffset()).toBe(240);
  });

  it('reports planExpiresAt as null for an unlimited plan and hides nothing', async () => {
    getClassesByGym.mockResolvedValue([
      buildClass(),
      buildClass({ id: 'class-2', scheduledDate: nyDate(2027, 1, 1) }),
    ]);

    const result = await service.getClassScheduleForAthlete('gym-1', 'user-1');

    expect(result.planExpiresAt).toBeNull();
    expect(result.classes).toHaveLength(2);
  });

  it('reports planExpiresAt and hides classes scheduled after the cutoff', async () => {
    getActivePlanByGymMembership.mockResolvedValue({
      id: 'amp-1',
      status: 'active',
      expiresAt: nyDate(2026, 8, 20, 9),
      membershipPlan: { id: 'plan-1', name: 'Unlimited', classTypes: ['ct-1'] },
    });
    getClassesByGym.mockResolvedValue([
      buildClass({ id: 'inside', scheduledDate: nyDate(2026, 8, 19) }),
      // Later in the day than the expiry instant, but on the expiry DATE:
      // coverage is day-granular, so this one is still shown.
      buildClass({ id: 'on-cutoff', scheduledDate: nyDate(2026, 8, 20, 19) }),
      buildClass({ id: 'past-cutoff', scheduledDate: nyDate(2026, 8, 21) }),
    ]);

    const result = await service.getClassScheduleForAthlete('gym-1', 'user-1');

    expect(result.planExpiresAt).toBe('2026-08-20');
    expect(result.classes.map((cls) => cls.id)).toEqual([
      'inside',
      'on-cutoff',
    ]);
  });

  /**
   * The discriminating case. 2026-08-20 20:30 EDT is 2026-08-21T00:30Z, so
   * local and UTC truncation disagree: local says the plan covers through
   * 08-20, UTC says 08-21. Under UTC truncation this test fails twice over —
   * planExpiresAt would read '2026-08-21' and the 08-21 class would be shown,
   * granting a day of access the plan never paid for.
   */
  it('truncates the cutoff on the local calendar, not the UTC one', async () => {
    getActivePlanByGymMembership.mockResolvedValue({
      id: 'amp-1',
      status: 'active',
      expiresAt: nyDate(2026, 8, 20, 20, 30),
      membershipPlan: { id: 'plan-1', name: 'Unlimited', classTypes: ['ct-1'] },
    });
    getClassesByGym.mockResolvedValue([
      buildClass({ id: 'inside', scheduledDate: nyDate(2026, 8, 20, 12) }),
      buildClass({ id: 'past-cutoff', scheduledDate: nyDate(2026, 8, 21, 12) }),
    ]);

    const result = await service.getClassScheduleForAthlete('gym-1', 'user-1');

    expect(result.planExpiresAt).toBe('2026-08-20');
    expect(result.classes.map((cls) => cls.id)).toEqual(['inside']);
  });

  it('refuses the whole schedule when the plan has already lapsed', async () => {
    getActivePlanByGymMembership.mockResolvedValue({
      id: 'amp-1',
      status: 'active',
      expiresAt: nyDate(2026, 8, 1),
      autoRoll: false,
      membershipPlan: {
        id: 'plan-1',
        name: 'Unlimited',
        classTypes: ['ct-1'],
        billingCycle: 'monthly',
      },
    });
    getClassesByGym.mockResolvedValue([buildClass()]);

    await expect(
      service.getClassScheduleForAthlete('gym-1', 'user-1'),
    ).rejects.toThrow('Athlete membership plan has expired');
    await expect(
      service.getClassScheduleForAthlete('gym-1', 'user-1'),
    ).rejects.toMatchObject({ response: { code: 'NO_ACTIVE_PLAN' } });
  });

  it('refuses the schedule for a lapsed plan whose row still reads active', async () => {
    // The hourly scheduler has not ticked yet: status is stale, expiresAt is not.
    // autoRoll is off, so there is nothing to derive — expired is expired.
    getActivePlanByGymMembership.mockResolvedValue({
      id: 'amp-1',
      status: 'active',
      expiresAt: new Date(NOW.getTime() - 60 * 1000),
      autoRoll: false,
      membershipPlan: {
        id: 'plan-1',
        name: 'Unlimited',
        classTypes: ['ct-1'],
        billingCycle: 'monthly',
      },
    });
    getClassesByGym.mockResolvedValue([buildClass()]);

    await expect(
      service.getClassScheduleForAthlete('gym-1', 'user-1'),
    ).rejects.toThrow(ForbiddenException);
  });

  /**
   * The between-ticks hole. MembershipRenewalScheduler only rolls hourly, so an
   * auto-roll member sits on a stale past expiresAt for up to an hour once per
   * billing cycle. Judging the request against the stored value 403s a
   * fully-paid, auto-renewing member off the ENTIRE schedule for that window —
   * and the athlete app renders any non-2xx as an error screen, not as the
   * graceful cutoff note. The expiry is derived here instead.
   */
  describe('auto-roll plan the hourly scheduler has not reached yet', () => {
    const lapsedAutoRollPlan = (expiresAt: Date) => ({
      id: 'amp-1',
      status: 'active',
      expiresAt,
      autoRoll: true,
      membershipPlan: {
        id: 'plan-1',
        name: 'Unlimited',
        classTypes: ['ct-1'],
        billingCycle: 'monthly',
      },
    });

    it('serves the schedule and reports the ROLLED cutoff, not the stale one', async () => {
      getActivePlanByGymMembership.mockResolvedValue(
        // 2026-08-11 09:59 EDT — one minute ago.
        lapsedAutoRollPlan(new Date(NOW.getTime() - 60 * 1000)),
      );
      getClassesByGym.mockResolvedValue([
        buildClass({
          id: 'inside-next-cycle',
          scheduledDate: nyDate(2026, 8, 12),
        }),
        buildClass({
          id: 'past-next-cycle',
          scheduledDate: nyDate(2026, 9, 20),
        }),
      ]);

      const result = await service.getClassScheduleForAthlete(
        'gym-1',
        'user-1',
      );

      expect(result.planExpiresAt).toBe('2026-09-11');
      expect(result.classes.map((cls) => cls.id)).toEqual([
        'inside-next-cycle',
      ]);
    });

    it('derives the first FUTURE cycle for a plan overdue by several cycles', async () => {
      getActivePlanByGymMembership.mockResolvedValue(
        // Three cycles stale: 2026-05-11 09:59 EDT.
        lapsedAutoRollPlan(
          new Date(NOW.getTime() - 60 * 1000 - 92 * 24 * 60 * 60 * 1000),
        ),
      );
      getClassesByGym.mockResolvedValue([buildClass()]);

      const result = await service.getClassScheduleForAthlete(
        'gym-1',
        'user-1',
      );

      // 2026-06-11 would be one cycle past the stale date and still in the past.
      expect(result.planExpiresAt).toBe('2026-09-11');
    });

    it('still refuses a plan too far overdue to catch up', async () => {
      getActivePlanByGymMembership.mockResolvedValue(
        lapsedAutoRollPlan(new Date('2000-01-01T00:00:00.000Z')),
      );
      getClassesByGym.mockResolvedValue([buildClass()]);

      await expect(
        service.getClassScheduleForAthlete('gym-1', 'user-1'),
      ).rejects.toThrow('Athlete membership plan has expired');
    });
  });

  it('still hides a disallowed class type that falls inside coverage', async () => {
    getActivePlanByGymMembership.mockResolvedValue({
      id: 'amp-1',
      status: 'active',
      expiresAt: nyDate(2026, 8, 20, 9),
      membershipPlan: { id: 'plan-1', name: 'WOD only', classTypes: ['ct-1'] },
    });
    getClassesByGym.mockResolvedValue([
      buildClass({ id: 'allowed', scheduledDate: nyDate(2026, 8, 19) }),
      buildClass({
        id: 'other-type',
        classTypeId: 'ct-2',
        scheduledDate: nyDate(2026, 8, 19),
      }),
    ]);

    const result = await service.getClassScheduleForAthlete('gym-1', 'user-1');

    expect(result.classes.map((cls) => cls.id)).toEqual(['allowed']);
  });

  describe('when the driver returns scheduledDate as a string', () => {
    // ClassEntity.scheduledDate is @Column('date'), which some drivers hand
    // back as 'YYYY-MM-DD'. These cases pin what that path actually does today.
    it('covers a string-dated class comfortably inside the cutoff', async () => {
      getActivePlanByGymMembership.mockResolvedValue({
        id: 'amp-1',
        status: 'active',
        expiresAt: nyDate(2026, 8, 25, 9),
        membershipPlan: {
          id: 'plan-1',
          name: 'Unlimited',
          classTypes: ['ct-1'],
        },
      });
      getClassesByGym.mockResolvedValue([
        buildClass({ id: 'string-inside', scheduledDate: '2026-08-21' }),
        buildClass({ id: 'string-outside', scheduledDate: '2026-08-30' }),
      ]);

      const result = await service.getClassScheduleForAthlete(
        'gym-1',
        'user-1',
      );

      expect(result.classes.map((cls) => cls.id)).toEqual(['string-inside']);
    });

    /**
     * A bare 'YYYY-MM-DD' is a calendar date and must never round-trip through
     * `new Date()` + local getters: that lands on UTC midnight, which west of
     * UTC reads as the PREVIOUS day. The class below is on 08-21, so a plan
     * expiring 08-20 must not cover it. Getting this wrong grants an accidental
     * one-day grace period — expired is expired.
     */
    it('hides a string-dated class on the day after the cutoff', async () => {
      getActivePlanByGymMembership.mockResolvedValue({
        id: 'amp-1',
        status: 'active',
        expiresAt: nyDate(2026, 8, 20, 12),
        membershipPlan: {
          id: 'plan-1',
          name: 'Unlimited',
          classTypes: ['ct-1'],
        },
      });
      getClassesByGym.mockResolvedValue([
        buildClass({ id: 'string-day-after', scheduledDate: '2026-08-21' }),
      ]);

      const result = await service.getClassScheduleForAthlete(
        'gym-1',
        'user-1',
      );

      expect(result.planExpiresAt).toBe('2026-08-20');
      expect(result.classes).toEqual([]);
    });

    /**
     * The user-visible half of the same seam: the day the athlete reads must be
     * the day the database stores. Under the pinned zone, re-parsing '2026-08-21'
     * as an instant renders it as Thursday 08-20 instead of Friday 08-21.
     */
    it('renders a string-dated class on the stored day, not the day before', async () => {
      getClassesByGym.mockResolvedValue([
        buildClass({ id: 'string-dated', scheduledDate: '2026-08-21' }),
      ]);

      const result = await service.getClassScheduleForAthlete(
        'gym-1',
        'user-1',
      );

      expect(result.classes[0].scheduledDate).toBe('2026-08-21');
    });

    it('renders a string-dated class on the stored day for the owner schedule', async () => {
      getClassesByGym.mockResolvedValue([
        buildClass({ id: 'string-dated', scheduledDate: '2026-08-21' }),
      ]);

      const result = await service.getClassScheduleForOwner('gym-1');

      expect(result.classes[0].scheduledDate).toBe('2026-08-21');
    });

    it('renders a string-dated class on the stored day for the class detail', async () => {
      getClassById.mockResolvedValue(
        buildClass({ id: 'string-dated', scheduledDate: '2026-08-21' }),
      );

      const result = await service.getClassDetail('gym-1', 'string-dated');

      expect(result.scheduledDate).toBe('2026-08-21');
    });
  });

  it('reports the gym timezone on both schedules', async () => {
    getGymById.mockResolvedValue({
      id: 'gym-1',
      name: 'CrossFit Downtown',
      timezone: 'America/New_York',
    });
    getClassesByGym.mockResolvedValue([buildClass()]);

    const athlete = await service.getClassScheduleForAthlete('gym-1', 'user-1');
    const owner = await service.getClassScheduleForOwner('gym-1');

    expect(athlete.timezone).toBe('America/New_York');
    expect(owner.timezone).toBe('America/New_York');
  });

  it('leaves the owner schedule free of plan fields', async () => {
    getClassesByGym.mockResolvedValue([buildClass()]);

    const result = await service.getClassScheduleForOwner('gym-1');

    expect(result.planExpiresAt).toBeNull();
    expect(result.classes).toHaveLength(1);
  });

  /**
   * The owner's date range. The narrowing itself belongs to SQL (asserted in
   * class.repository.spec.ts and end to end in gym-schedule.e2e-spec.ts); what
   * matters here is that the service hands the window down UNCHANGED rather than
   * filtering in memory, and that a window which cannot match anything is
   * refused instead of quietly returning [].
   */
  describe('assertAthleteCanSeeClass (Visibility Rule for a single class)', () => {
    const cls = {
      classTypeId: 'ct-1',
      state: 'published',
      scheduledDate: nyDate(2026, 8, 12),
    };

    it('passes when the plan covers the class type', async () => {
      await expect(
        service.assertAthleteCanSeeClass('gym-1', 'athlete-1', cls),
      ).resolves.toBeUndefined();
    });

    it('binds the membership lookup to the given gym and user', async () => {
      await service.assertAthleteCanSeeClass('gym-9', 'athlete-1', cls);
      expect(getActiveGymMembershipByUserAndGym).toHaveBeenCalledWith(
        'athlete-1',
        'gym-9',
      );
    });

    it('rejects an athlete with no membership in the gym', async () => {
      getActiveGymMembershipByUserAndGym.mockResolvedValue(null);
      await expect(
        service.assertAthleteCanSeeClass('gym-1', 'athlete-1', cls),
      ).rejects.toBeInstanceOf(ForbiddenException);
    });

    it('rejects an athlete with no active plan', async () => {
      getActivePlanByGymMembership.mockResolvedValue(null);
      await expect(
        service.assertAthleteCanSeeClass('gym-1', 'athlete-1', cls),
      ).rejects.toBeInstanceOf(ForbiddenException);
    });

    it('rejects a plan that excludes the class type', async () => {
      await expect(
        service.assertAthleteCanSeeClass('gym-1', 'athlete-1', {
          ...cls,
          classTypeId: 'ct-other',
        }),
      ).rejects.toBeInstanceOf(ForbiddenException);
    });

    it('rejects a lapsed plan', async () => {
      getActivePlanByGymMembership.mockResolvedValue({
        status: 'active',
        expiresAt: nyDate(2026, 8, 1),
        autoRoll: false,
        membershipPlan: {
          classTypes: ['ct-1'],
          billingCycle: 'monthly',
        },
      });
      await expect(
        service.assertAthleteCanSeeClass('gym-1', 'athlete-1', cls),
      ).rejects.toBeInstanceOf(ForbiddenException);
    });

    it('rejects a class after the plan cutoff', async () => {
      getActivePlanByGymMembership.mockResolvedValue({
        status: 'active',
        expiresAt: nyDate(2026, 8, 20, 9),
        autoRoll: false,
        membershipPlan: {
          classTypes: ['ct-1'],
          billingCycle: 'monthly',
        },
      });
      await expect(
        service.assertAthleteCanSeeClass('gym-1', 'athlete-1', {
          ...cls,
          scheduledDate: nyDate(2026, 8, 25),
        }),
      ).rejects.toBeInstanceOf(ForbiddenException);
    });

    it('rejects an archived class', async () => {
      await expect(
        service.assertAthleteCanSeeClass('gym-1', 'athlete-1', {
          ...cls,
          state: 'archived',
        }),
      ).rejects.toBeInstanceOf(ForbiddenException);
    });
  });

  describe('owner schedule date range', () => {
    it('passes the range straight through to the repository', async () => {
      getClassesByGym.mockResolvedValue([buildClass()]);

      await service.getClassScheduleForOwner('gym-1', {
        startDate: '2026-08-10',
        endDate: '2026-08-16',
      });

      expect(getClassesByGym).toHaveBeenCalledWith('gym-1', {
        startDate: '2026-08-10',
        endDate: '2026-08-16',
      });
    });

    it('asks for the unbounded schedule when no range is given', async () => {
      getClassesByGym.mockResolvedValue([buildClass()]);

      await service.getClassScheduleForOwner('gym-1');

      expect(getClassesByGym).toHaveBeenCalledWith('gym-1', undefined);
    });

    it('does not re-filter what the repository returned', async () => {
      // The repository is the only thing that filters by date. If the service
      // ever grew its own date filter too, a bound that disagreed with SQL would
      // hide rows the query already paid for — so a row outside the window still
      // comes back when the (mocked) repository hands it over.
      getClassesByGym.mockResolvedValue([
        buildClass({ id: 'outside-window', scheduledDate: '2027-01-01' }),
      ]);

      const result = await service.getClassScheduleForOwner('gym-1', {
        startDate: '2026-08-10',
        endDate: '2026-08-16',
      });

      expect(result.classes.map((cls) => cls.id)).toEqual(['outside-window']);
    });

    it('rejects an inverted range instead of returning an empty schedule', async () => {
      await expect(
        service.getClassScheduleForOwner('gym-1', {
          startDate: '2026-08-16',
          endDate: '2026-08-10',
        }),
      ).rejects.toThrow(BadRequestException);

      expect(getClassesByGym).not.toHaveBeenCalled();
    });

    it('accepts a single-day range where both bounds are equal', async () => {
      getClassesByGym.mockResolvedValue([
        buildClass({ scheduledDate: '2026-08-10' }),
      ]);

      const result = await service.getClassScheduleForOwner('gym-1', {
        startDate: '2026-08-10',
        endDate: '2026-08-10',
      });

      expect(result.classes).toHaveLength(1);
    });

    it('does not treat a half-open range as inverted', async () => {
      getClassesByGym.mockResolvedValue([buildClass()]);

      await expect(
        service.getClassScheduleForOwner('gym-1', { startDate: '2026-08-16' }),
      ).resolves.toBeDefined();
      await expect(
        service.getClassScheduleForOwner('gym-1', { endDate: '2026-08-10' }),
      ).resolves.toBeDefined();
    });

    it('still archives-filters inside the window', async () => {
      // The range narrows in SQL; the archived exclusion is a separate rule and
      // must survive alongside it.
      getClassesByGym.mockResolvedValue([
        buildClass({ id: 'live', scheduledDate: '2026-08-12' }),
        buildClass({
          id: 'archived',
          scheduledDate: '2026-08-13',
          state: 'archived',
        }),
      ]);

      const result = await service.getClassScheduleForOwner('gym-1', {
        startDate: '2026-08-10',
        endDate: '2026-08-16',
      });

      expect(result.classes.map((cls) => cls.id)).toEqual(['live']);
    });
  });
});

/**
 * The booked count used to cost one query per class: every list read mapped its
 * rows through `countBookedBookings(cls.id)`, so a schedule of N classes issued
 * N+1 queries. It is now one grouped aggregate joined onto the rows in memory.
 *
 * The number itself is what these assertions protect. `bookedCount` drives the
 * capacity display and the full/available state of every class in the app, so a
 * count landing on the wrong row, arriving as a string, or quietly becoming
 * `undefined` for an unbooked class is worse than the N+1 ever was.
 */
describe('ClassScheduleService — staff see the athlete schedule', () => {
  let service: ClassScheduleService;
  const getClassesByGym = jest.fn();
  const getClassesByGymAndCoach = jest.fn();
  const getClassById = jest.fn();
  const countBookedBookings = jest.fn();
  const countBookedBookingsByClasses = jest.fn();
  const getActiveGymMembershipByUserAndGym = jest.fn();
  const getActivePlanByGymMembership = jest.fn();
  const getGymById = jest.fn();
  const isCoach = jest.fn();
  const isGymOwner = jest.fn();

  beforeEach(async () => {
    [
      getClassesByGym,
      getClassesByGymAndCoach,
      getClassById,
      countBookedBookings,
      countBookedBookingsByClasses,
      getActiveGymMembershipByUserAndGym,
      getActivePlanByGymMembership,
      getGymById,
      isCoach,
      isGymOwner,
    ].forEach((m) => m.mockReset());

    countBookedBookings.mockResolvedValue(0);
    countBookedBookingsByClasses.mockResolvedValue(new Map());
    getClassesByGym.mockResolvedValue([]);
    getClassesByGymAndCoach.mockResolvedValue([]);
    getGymById.mockResolvedValue({ id: 'gym-1', name: 'CrossFit Downtown' });
    getActiveGymMembershipByUserAndGym.mockResolvedValue(null);
    getActivePlanByGymMembership.mockResolvedValue(null);
    isCoach.mockResolvedValue(false);
    isGymOwner.mockResolvedValue(false);

    jest.useFakeTimers();
    jest.setSystemTime(NOW);

    const moduleRef = await Test.createTestingModule({
      providers: [
        ClassScheduleService,
        {
          provide: ClassRepository,
          useValue: {
            getClassesByGym,
            getClassesByGymAndCoach,
            getClassById,
          },
        },
        {
          provide: BookingRepository,
          useValue: { countBookedBookings, countBookedBookingsByClasses },
        },
        {
          provide: GymMembershipRepository,
          useValue: { getActiveGymMembershipByUserAndGym },
        },
        {
          provide: AthleteMembershipPlanRepository,
          useValue: { getActivePlanByGymMembership },
        },
        {
          provide: GymStaffService,
          useValue: { isCoach, isGymOwner },
        },
        { provide: GymService, useValue: { getGymById } },
      ],
    }).compile();

    service = moduleRef.get(ClassScheduleService);
  });

  afterEach(() => {
    jest.useRealTimers();
  });

  it('returns the unfiltered schedule for an active owner with no membership', async () => {
    isGymOwner.mockResolvedValue(true);
    getClassesByGym.mockResolvedValue([
      buildClass({ id: 'c1' }),
      buildClass({ id: 'c2', classTypeId: 'ct-2' }),
    ]);

    const result = await service.getClassScheduleForAthlete('gym-1', 'owner-1');

    expect(result.planExpiresAt).toBeNull();
    expect(result.classes).toHaveLength(2);
    expect(result.classes.map((c) => c.id)).toEqual(['c1', 'c2']);
  });

  it('returns the unfiltered schedule for an active coach with no membership', async () => {
    isCoach.mockResolvedValue(true);
    getClassesByGym.mockResolvedValue([
      buildClass({ id: 'c1' }),
      buildClass({ id: 'c2', classTypeId: 'ct-2' }),
    ]);

    const result = await service.getClassScheduleForAthlete('gym-1', 'coach-1');

    expect(result.planExpiresAt).toBeNull();
    expect(result.classes).toHaveLength(2);
    expect(result.classes.map((c) => c.id)).toEqual(['c1', 'c2']);
  });

  it('still throws 403 for a non-staff user without a membership', async () => {
    isGymOwner.mockResolvedValue(false);
    isCoach.mockResolvedValue(false);
    getActiveGymMembershipByUserAndGym.mockResolvedValue(null);

    await expect(
      service.getClassScheduleForAthlete('gym-1', 'user-1'),
    ).rejects.toThrow(ForbiddenException);
  });

  it('a user who is staff in gym-1 but athlete of gym-2 keeps the plan filter for gym-2', async () => {
    // User is owner of gym-1, athlete of gym-2
    isGymOwner.mockImplementation((userId, gymId) => {
      return Promise.resolve(userId === 'user-1' && gymId === 'gym-1');
    });

    // For gym-2, they should be a regular athlete with a plan
    getActiveGymMembershipByUserAndGym.mockResolvedValue({ id: 'gm-2' });
    getActivePlanByGymMembership.mockResolvedValue({
      id: 'amp-2',
      status: 'active',
      expiresAt: null,
      autoRoll: true,
      membershipPlan: {
        id: 'plan-2',
        name: 'Unlimited',
        classTypes: ['ct-1'],
        billingCycle: 'monthly',
      },
    });
    getClassesByGym.mockResolvedValue([
      buildClass({ id: 'c1' }),
      buildClass({ id: 'c2', classTypeId: 'ct-2' }),
    ]);

    // User is owner of gym-1, so gets unfiltered schedule for gym-1
    const resultGym1 = await service.getClassScheduleForAthlete(
      'gym-1',
      'user-1',
    );

    expect(resultGym1.classes.map((c) => c.id)).toEqual(['c1', 'c2']);

    // Reset mocks for gym-2 call
    isGymOwner.mockResolvedValue(false);
    getClassesByGym.mockReset();
    getClassesByGym.mockResolvedValue([
      buildClass({ id: 'c1' }),
      buildClass({ id: 'c2', classTypeId: 'ct-2' }),
    ]);

    // For gym-2, should get filtered schedule (plan filters out ct-2)
    const resultGym2 = await service.getClassScheduleForAthlete(
      'gym-2',
      'user-1',
    );

    expect(resultGym2.classes.map((c) => c.id)).toEqual(['c1']);
  });
});

describe('ClassScheduleService — booked counts come from one grouped query', () => {
  let service: ClassScheduleService;
  const getClassesByGym = jest.fn();
  const getClassesByGymAndCoach = jest.fn();
  const getClassById = jest.fn();
  const countBookedBookings = jest.fn();
  const countBookedBookingsByClasses = jest.fn();
  const getActiveGymMembershipByUserAndGym = jest.fn();
  const getActivePlanByGymMembership = jest.fn();
  const getGymById = jest.fn();
  const isCoach = jest.fn();
  const isGymOwner = jest.fn();

  /** Three classes, all eligible for every read path under test. */
  const threeClasses = () => [
    buildClass({ id: 'c1' }),
    buildClass({ id: 'c2' }),
    buildClass({ id: 'c3' }),
  ];

  beforeEach(async () => {
    [
      getClassesByGym,
      getClassesByGymAndCoach,
      getClassById,
      countBookedBookings,
      countBookedBookingsByClasses,
      getActiveGymMembershipByUserAndGym,
      getActivePlanByGymMembership,
      getGymById,
      isCoach,
      isGymOwner,
    ].forEach((m) => m.mockReset());

    countBookedBookings.mockResolvedValue(0);
    countBookedBookingsByClasses.mockResolvedValue(new Map());
    getClassesByGym.mockResolvedValue([]);
    getClassesByGymAndCoach.mockResolvedValue([]);
    getGymById.mockResolvedValue({ id: 'gym-1', name: 'CrossFit Downtown' });
    getActiveGymMembershipByUserAndGym.mockResolvedValue({ id: 'gm-1' });
    getActivePlanByGymMembership.mockResolvedValue({
      id: 'amp-1',
      status: 'active',
      expiresAt: null,
      autoRoll: true,
      membershipPlan: {
        id: 'plan-1',
        name: 'Unlimited',
        classTypes: ['ct-1'],
        billingCycle: 'monthly',
      },
    });
    isCoach.mockResolvedValue(true);

    const moduleRef = await Test.createTestingModule({
      providers: [
        ClassScheduleService,
        {
          provide: ClassRepository,
          useValue: {
            getClassesByGym,
            getClassesByGymAndCoach,
            getClassById,
          },
        },
        {
          provide: BookingRepository,
          useValue: { countBookedBookings, countBookedBookingsByClasses },
        },
        {
          provide: GymMembershipRepository,
          useValue: { getActiveGymMembershipByUserAndGym },
        },
        {
          provide: AthleteMembershipPlanRepository,
          useValue: { getActivePlanByGymMembership },
        },
        { provide: GymStaffService, useValue: { isCoach, isGymOwner } },
        { provide: GymService, useValue: { getGymById } },
      ],
    }).compile();

    service = moduleRef.get(ClassScheduleService);
  });

  // The device-local `scheduledDate`+`scheduledTime` parse is wrong whenever the
  // viewer's zone differs from the gym's, so the coach list carries the real
  // instant for "upcoming" and sorting.
  it('coach classes carry startsAt as an ISO instant', async () => {
    getClassesByGymAndCoach.mockResolvedValue([
      buildClass({
        id: 'c1',
        startsAt: new Date('2026-08-12T13:00:00.000Z'),
      }),
    ]);

    const result = await service.getCoachClasses('gym-1', 'coach-1');

    expect(result.classes[0].startsAt).toBe('2026-08-12T13:00:00.000Z');
  });

  describe.each([
    [
      'owner schedule',
      () => service.getClassScheduleForOwner('gym-1'),
      getClassesByGym,
    ],
    [
      'athlete schedule',
      () => service.getClassScheduleForAthlete('gym-1', 'user-1'),
      getClassesByGym,
    ],
    [
      'coach classes',
      () => service.getCoachClasses('gym-1', 'coach-1'),
      getClassesByGymAndCoach,
    ],
  ])('%s', (_label, read, classSource) => {
    it('issues one aggregate for N classes, never one query per class', async () => {
      classSource.mockResolvedValue(threeClasses());

      await read();

      expect(countBookedBookingsByClasses).toHaveBeenCalledTimes(1);
      // The per-class count must not be reached at all on a list read — that is
      // the N of the N+1.
      expect(countBookedBookings).not.toHaveBeenCalled();
    });

    it('asks only for the classes it is about to render', async () => {
      classSource.mockResolvedValue(threeClasses());

      await read();

      expect(countBookedBookingsByClasses).toHaveBeenCalledWith([
        'c1',
        'c2',
        'c3',
      ]);
    });

    it('lands each count on its own class', async () => {
      classSource.mockResolvedValue(threeClasses());
      countBookedBookingsByClasses.mockResolvedValue(
        new Map([
          ['c1', 5],
          ['c2', 1],
          ['c3', 12],
        ]),
      );

      const result = await read();

      const counts = Object.fromEntries(
        result.classes.map((cls) => [cls.id, cls.bookedCount]),
      );
      expect(counts).toEqual({ c1: 5, c2: 1, c3: 12 });
    });

    it('reports 0 for a class the aggregate did not return', async () => {
      // A class with no booked bookings has no GROUP BY row. It must render as
      // 0, not undefined — undefined serialises to a missing field and the
      // capacity display breaks.
      classSource.mockResolvedValue(threeClasses());
      countBookedBookingsByClasses.mockResolvedValue(new Map([['c2', 4]]));

      const result = await read();

      const counts = Object.fromEntries(
        result.classes.map((cls) => [cls.id, cls.bookedCount]),
      );
      expect(counts).toEqual({ c1: 0, c2: 4, c3: 0 });
      for (const cls of result.classes) {
        expect(typeof cls.bookedCount).toBe('number');
      }
    });

    it('excludes archived classes from the aggregate as well as the response', async () => {
      // Counting a row that will not be rendered is wasted work, and it would
      // also mask an archived-filter regression: the ids asked for are the ids
      // returned.
      classSource.mockResolvedValue([
        buildClass({ id: 'live' }),
        buildClass({ id: 'gone', state: 'archived' }),
      ]);

      const result = await read();

      expect(countBookedBookingsByClasses).toHaveBeenCalledWith(['live']);
      expect(result.classes.map((cls) => cls.id)).toEqual(['live']);
    });

    it('handles an empty schedule without inventing rows', async () => {
      classSource.mockResolvedValue([]);

      const result = await read();

      expect(result.classes).toEqual([]);
    });
  });

  it('hides ineligible class types from the athlete aggregate', async () => {
    // The athlete read filters by plan coverage before counting. Asking for a
    // class the athlete may not see would be a wasted count today and a leak
    // the day the count is used for anything else.
    // Ensure staff checks return false so this is treated as a regular athlete, not staff
    isCoach.mockResolvedValue(false);
    isGymOwner.mockResolvedValue(false);

    getClassesByGym.mockResolvedValue([
      buildClass({ id: 'allowed' }),
      buildClass({ id: 'other-type', classTypeId: 'ct-99' }),
    ]);

    const result = await service.getClassScheduleForAthlete('gym-1', 'user-1');

    expect(countBookedBookingsByClasses).toHaveBeenCalledWith(['allowed']);
    expect(result.classes.map((cls) => cls.id)).toEqual(['allowed']);
  });

  it('still counts a single class directly on the detail read', async () => {
    // getClassDetail reads one class, so the per-class count is already optimal
    // and must not be routed through the aggregate.
    getClassById.mockResolvedValue(buildClass({ id: 'c1' }));
    countBookedBookings.mockResolvedValue(7);

    const result = await service.getClassDetail('gym-1', 'c1');

    expect(result.bookedCount).toBe(7);
    expect(countBookedBookings).toHaveBeenCalledWith('c1');
    expect(countBookedBookingsByClasses).not.toHaveBeenCalled();
  });

  it('getClassDetail returns seriesId for a series class and null otherwise', async () => {
    // Test case 1: class with seriesId
    getClassById.mockResolvedValue(
      buildClass({ id: 'c1', seriesId: 'series-1' }),
    );
    countBookedBookings.mockResolvedValue(0);

    let result = await service.getClassDetail('gym-1', 'c1');
    expect(result.seriesId).toBe('series-1');

    // Test case 2: class without seriesId
    getClassById.mockResolvedValue(buildClass({ id: 'c2', seriesId: null }));
    result = await service.getClassDetail('gym-1', 'c2');
    expect(result.seriesId).toBeNull();
  });
});
