import { Test, TestingModule } from '@nestjs/testing';
import { NotFoundException } from '@nestjs/common';
import { DataSource, IsNull, MoreThan } from 'typeorm';
import { UpdateGymProfileHandler } from './update-gym-profile.handler';
import { UpdateGymProfileCommand } from '../update-gym-profile.command';
import { GymService } from '../../../domain/gym/gym.service';
import { GymEntity } from '../../../domain/gym/entities/gym.entity';
import { ClassEntity } from '../../../domain/class/entities/class.entity';
import { GEOCODER_TOKEN } from '../../../infrastructure/geocoding/geocoder.types';

describe('UpdateGymProfileHandler', () => {
  let handler: UpdateGymProfileHandler;
  let gymService: { getGymById: jest.Mock; saveGym: jest.Mock };
  let manager: { find: jest.Mock; save: jest.Mock };
  let dataSource: { transaction: jest.Mock };
  let geocoder: { geocode: jest.Mock };

  const mockGymId = 'gym-123';

  function buildGym(timezone = 'Europe/Lisbon'): GymEntity {
    return {
      id: mockGymId,
      name: 'Box',
      description: null,
      location: 'Lisbon',
      listed: false,
      latitude: null,
      longitude: null,
      logoUrl: null,
      ownerUserId: 'owner-1',
      status: 'active',
      timezone,
      createdAt: new Date('2026-01-01T00:00:00.000Z'),
      lastModifiedAt: new Date('2026-01-01T00:00:00.000Z'),
    } as GymEntity;
  }

  beforeEach(async () => {
    gymService = {
      getGymById: jest.fn(),
      saveGym: jest.fn((gym: GymEntity) => Promise.resolve(gym)),
    };
    manager = {
      find: jest.fn().mockResolvedValue([]),
      save: jest.fn((entity: unknown, value: unknown) =>
        Promise.resolve(entity === GymEntity ? value : undefined),
      ),
    };
    dataSource = {
      transaction: jest.fn((work: (m: typeof manager) => unknown) =>
        work(manager),
      ),
    };

    geocoder = {
      geocode: jest
        .fn()
        .mockResolvedValue({ latitude: 38.7223, longitude: -9.1393 }),
    };

    const module: TestingModule = await Test.createTestingModule({
      providers: [
        UpdateGymProfileHandler,
        { provide: GymService, useValue: gymService },
        { provide: DataSource, useValue: dataSource },
        { provide: GEOCODER_TOKEN, useValue: geocoder },
      ],
    }).compile();

    handler = module.get(UpdateGymProfileHandler);
  });

  it('returns the timezone in the profile', async () => {
    gymService.getGymById.mockResolvedValue(buildGym());

    const result = await handler.execute(
      new UpdateGymProfileCommand(mockGymId, 'New Name'),
    );

    expect(result.timezone).toBe('Europe/Lisbon');
  });

  it('recomputes startsAt for future classes when the timezone changes', async () => {
    gymService.getGymById.mockResolvedValue(buildGym('Europe/Lisbon'));
    const future = {
      id: 'class-1',
      scheduledDate: '2026-07-15' as unknown as Date,
      scheduledTime: '09:30',
      startsAt: new Date('2026-07-15T08:30:00.000Z'),
      reminderSentAt: new Date('2026-07-15T08:00:00.000Z'),
    } as ClassEntity;
    manager.find.mockResolvedValue([future]);

    await handler.execute(
      new UpdateGymProfileCommand(
        mockGymId,
        undefined,
        undefined,
        undefined,
        'America/New_York',
      ),
    );

    // The wall clock is unchanged — 09:30 still means 09:30, now in New York
    // (UTC-4 in July) instead of Lisbon (UTC+1).
    expect(future.startsAt.toISOString()).toBe('2026-07-15T13:30:00.000Z');
    // The instant moved, so the reminder that already went out was for a start
    // time that no longer exists.
    expect(future.reminderSentAt).toBeNull();
    expect(manager.save).toHaveBeenCalledWith(ClassEntity, [future]);
  });

  // Past classes keep their instant: their attendance and results are settled
  // against it. The filter is the only thing enforcing that, so pin it.
  it("only reloads the gym's future, non-deleted classes", async () => {
    gymService.getGymById.mockResolvedValue(buildGym('Europe/Lisbon'));

    await handler.execute(
      new UpdateGymProfileCommand(
        mockGymId,
        undefined,
        undefined,
        undefined,
        'America/New_York',
      ),
    );

    expect(manager.find).toHaveBeenCalledWith(ClassEntity, {
      where: {
        gymId: mockGymId,
        startsAt: MoreThan(expect.any(Date)),
        deletedAt: IsNull(),
      },
    });
  });

  it('does not touch classes when the timezone is unchanged', async () => {
    gymService.getGymById.mockResolvedValue(buildGym('Europe/Lisbon'));

    await handler.execute(
      new UpdateGymProfileCommand(
        mockGymId,
        undefined,
        undefined,
        undefined,
        'Europe/Lisbon',
      ),
    );

    expect(dataSource.transaction).not.toHaveBeenCalled();
    expect(manager.find).not.toHaveBeenCalled();
  });

  it('leaves a class whose wall clock does not exist in the new zone alone', async () => {
    gymService.getGymById.mockResolvedValue(buildGym('Europe/Lisbon'));
    const original = new Date('2026-03-08T06:30:00.000Z');
    const gapClass = {
      id: 'class-gap',
      // 02:30 does not exist in America/New_York on 2026-03-08.
      scheduledDate: '2026-03-08' as unknown as Date,
      scheduledTime: '02:30',
      startsAt: original,
      reminderSentAt: null,
    } as ClassEntity;
    manager.find.mockResolvedValue([gapClass]);

    await handler.execute(
      new UpdateGymProfileCommand(
        mockGymId,
        undefined,
        undefined,
        undefined,
        'America/New_York',
      ),
    );

    // The zone change still succeeds; this one class keeps its old instant
    // rather than the request failing for every other class in the gym.
    expect(gapClass.startsAt).toBe(original);
    expect(manager.save).toHaveBeenCalledWith(GymEntity, expect.anything());
  });

  // The zone and the recomputed instants commit together or not at all: a
  // failed recompute must abort the transaction that holds the zone change.
  it('rejects, rather than keeping the new zone, when the recompute fails', async () => {
    gymService.getGymById.mockResolvedValue(buildGym('Europe/Lisbon'));
    manager.find.mockRejectedValue(new Error('db down'));

    await expect(
      handler.execute(
        new UpdateGymProfileCommand(
          mockGymId,
          undefined,
          undefined,
          undefined,
          'America/New_York',
        ),
      ),
    ).rejects.toThrow('db down');

    expect(gymService.saveGym).not.toHaveBeenCalled();
  });

  it('404s an unknown gym', async () => {
    gymService.getGymById.mockResolvedValue(null);

    await expect(
      handler.execute(new UpdateGymProfileCommand('nope', 'X')),
    ).rejects.toThrow(NotFoundException);
  });

  describe('pin on the map', () => {
    function listedGym(over: Partial<GymEntity> = {}): GymEntity {
      return {
        ...buildGym(),
        listed: true,
        latitude: 41.1579,
        longitude: -8.6291,
        ...over,
      } as GymEntity;
    }

    it('geocodes a box that is being listed and has no pin', async () => {
      gymService.getGymById.mockResolvedValue(buildGym());

      const result = await handler.execute(
        new UpdateGymProfileCommand(
          mockGymId,
          undefined,
          undefined,
          undefined,
          undefined,
          true,
        ),
      );

      expect(geocoder.geocode).toHaveBeenCalledWith('Lisbon', 'PT');
      expect(result.latitude).toBe(38.7223);
      expect(result.longitude).toBe(-9.1393);
    });

    it("narrows the geocode to the gym's own country (from its time zone)", async () => {
      gymService.getGymById.mockResolvedValue(buildGym('Europe/Lisbon'));

      await handler.execute(
        new UpdateGymProfileCommand(
          mockGymId,
          undefined,
          undefined,
          undefined,
          undefined,
          true,
        ),
      );

      expect(geocoder.geocode).toHaveBeenCalledWith('Lisbon', 'PT');
    });

    it('gives no country for a time zone it does not know', async () => {
      gymService.getGymById.mockResolvedValue(buildGym('Pacific/Chatham'));

      await handler.execute(
        new UpdateGymProfileCommand(
          mockGymId,
          undefined,
          undefined,
          undefined,
          undefined,
          true,
        ),
      );

      expect(geocoder.geocode).toHaveBeenCalledWith('Lisbon', undefined);
    });

    it('re-geocodes when the address of a listed box changes', async () => {
      gymService.getGymById.mockResolvedValue(listedGym());

      const result = await handler.execute(
        new UpdateGymProfileCommand(
          mockGymId,
          undefined,
          undefined,
          'Rua Nova 1, Lisboa',
        ),
      );

      expect(geocoder.geocode).toHaveBeenCalledWith('Rua Nova 1, Lisboa', 'PT');
      expect(result.latitude).toBe(38.7223);
    });

    it('leaves no stale pin when the new address cannot be placed, and still saves', async () => {
      gymService.getGymById.mockResolvedValue(listedGym());
      geocoder.geocode.mockResolvedValue(null);

      const result = await handler.execute(
        new UpdateGymProfileCommand(
          mockGymId,
          undefined,
          undefined,
          'Nowhere Land',
        ),
      );

      expect(result.location).toBe('Nowhere Land');
      expect(result.latitude).toBeNull();
      expect(result.longitude).toBeNull();
      expect(gymService.saveGym).toHaveBeenCalled();
    });

    it('saves even when the geocoder throws', async () => {
      gymService.getGymById.mockResolvedValue(listedGym());
      geocoder.geocode.mockRejectedValue(new Error('boom'));

      const result = await handler.execute(
        new UpdateGymProfileCommand(
          mockGymId,
          undefined,
          undefined,
          'Rua Nova 1',
        ),
      );

      expect(result.location).toBe('Rua Nova 1');
      expect(result.latitude).toBeNull();
    });

    it('clears the pin when the box is unlisted', async () => {
      gymService.getGymById.mockResolvedValue(listedGym());

      const result = await handler.execute(
        new UpdateGymProfileCommand(
          mockGymId,
          undefined,
          undefined,
          undefined,
          undefined,
          false,
        ),
      );

      expect(result.listed).toBe(false);
      expect(result.latitude).toBeNull();
      expect(result.longitude).toBeNull();
      expect(geocoder.geocode).not.toHaveBeenCalled();
    });

    it('does not geocode an unlisted box whose address changes, and keeps it unpinned', async () => {
      gymService.getGymById.mockResolvedValue(buildGym());

      const result = await handler.execute(
        new UpdateGymProfileCommand(
          mockGymId,
          undefined,
          undefined,
          'Rua Nova 1',
        ),
      );

      expect(geocoder.geocode).not.toHaveBeenCalled();
      expect(result.latitude).toBeNull();
    });

    it('does not call the geocoder for an unrelated change to a listed, pinned box', async () => {
      gymService.getGymById.mockResolvedValue(listedGym());

      const result = await handler.execute(
        new UpdateGymProfileCommand(mockGymId, 'New Name'),
      );

      expect(geocoder.geocode).not.toHaveBeenCalled();
      expect(result.latitude).toBe(41.1579);
    });

    it('does not call the geocoder when the address is only re-sent unchanged', async () => {
      gymService.getGymById.mockResolvedValue(listedGym());

      await handler.execute(
        new UpdateGymProfileCommand(mockGymId, undefined, undefined, 'Lisbon'),
      );

      expect(geocoder.geocode).not.toHaveBeenCalled();
    });

    it('does not geocode a blank address', async () => {
      gymService.getGymById.mockResolvedValue(listedGym());

      const result = await handler.execute(
        new UpdateGymProfileCommand(mockGymId, undefined, undefined, '   '),
      );

      expect(geocoder.geocode).not.toHaveBeenCalled();
      expect(result.latitude).toBeNull();
    });
  });
});
