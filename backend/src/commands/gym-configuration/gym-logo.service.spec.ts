import { BadRequestException, NotFoundException } from '@nestjs/common';
import { FakeStorage } from '../../infrastructure/storage/fake.storage';
import { GymEntity } from '../../domain/gym/entities/gym.entity';
import { GymService } from '../../domain/gym/gym.service';
import { GymLogoService } from './gym-logo.service';

const MINE = '11111111-1111-4111-8111-111111111111';
const OTHER = '22222222-2222-4222-8222-222222222222';
const UUID = '33333333-3333-4333-8333-333333333333';

function setup(logoKey: string | null = null, exists = true) {
  const gym = {
    id: MINE,
    name: 'Box',
    description: null,
    location: 'Lisbon',
    timezone: 'Europe/Lisbon',
    listed: false,
    latitude: null,
    longitude: null,
    status: 'active',
    createdAt: new Date(),
    logoKey,
  } as unknown as GymEntity;
  const saveGym = jest.fn((g: GymEntity) => Promise.resolve(g));
  const gymService = {
    getGymById: jest.fn().mockResolvedValue(exists ? gym : null),
    saveGym,
  } as unknown as GymService;
  const storage = new FakeStorage();
  return {
    service: new GymLogoService(gymService, storage),
    storage,
    gym,
    saveGym,
  };
}

describe('GymLogoService', () => {
  it("issues a key under the gym's own prefix", async () => {
    const { service } = setup();
    const { key, uploadUrl } = await service.createUploadUrl(
      MINE,
      'image/jpeg',
      1000,
    );
    expect(key).toMatch(new RegExp(`^gym-logos/${MINE}/[0-9a-f-]{36}\\.jpg$`));
    expect(uploadUrl).toContain(key);
  });

  it('accepts a key it issued, returns the URL and deletes the previous logo', async () => {
    const old = `gym-logos/${MINE}/${UUID}.jpg`;
    const { service, storage, gym } = setup(old);
    const { key } = await service.createUploadUrl(MINE, 'image/webp', 1000);
    const profile = await service.setLogo(MINE, key);
    expect(gym.logoKey).toBe(key);
    expect(profile.logoUrl).toContain(key);
    expect(storage.deleted).toEqual([old]);
  });

  it("rejects another gym's key and writes nothing", async () => {
    const { service, saveGym } = setup();
    await expect(
      service.setLogo(MINE, `gym-logos/${OTHER}/${UUID}.jpg`),
    ).rejects.toBeInstanceOf(BadRequestException);
    expect(saveGym).not.toHaveBeenCalled();
  });

  it("rejects a user avatar key even under the gym's id", async () => {
    const { service, saveGym } = setup();
    await expect(
      service.setLogo(MINE, `avatars/${MINE}/${UUID}.jpg`),
    ).rejects.toBeInstanceOf(BadRequestException);
    expect(saveGym).not.toHaveBeenCalled();
  });

  it('removes the logo and deletes the object', async () => {
    const old = `gym-logos/${MINE}/${UUID}.jpg`;
    const { service, storage, gym } = setup(old);
    const profile = await service.removeLogo(MINE);
    expect(gym.logoKey).toBeNull();
    expect(profile.logoUrl).toBeNull();
    expect(storage.deleted).toEqual([old]);
  });

  it('does not delete anything when setting the same key again', async () => {
    const key = `gym-logos/${MINE}/${UUID}.jpg`;
    const { service, storage } = setup(key);
    await service.setLogo(MINE, key);
    expect(storage.deleted).toEqual([]);
  });

  it('404s for a missing gym', async () => {
    const { service } = setup(null, false);
    await expect(service.removeLogo(MINE)).rejects.toBeInstanceOf(
      NotFoundException,
    );
  });
});
