import { BadRequestException, NotFoundException } from '@nestjs/common';
import { FakeStorage } from '../../infrastructure/storage/fake.storage';
import { UserEntity } from '../../domain/user/entities/user.entity';
import { UserService } from '../../domain/user/user.service';
import { AvatarService } from './avatar.service';

const ME = '11111111-1111-4111-8111-111111111111';
const OTHER = '22222222-2222-4222-8222-222222222222';
const UUID = '33333333-3333-4333-8333-333333333333';

function setup(avatarKey: string | null = null, exists = true) {
  const user = {
    id: ME,
    name: 'Jo',
    email: 'jo@x.test',
    avatarKey,
    notificationPreferences: {},
    createdAt: new Date(),
  } as unknown as UserEntity;
  const userService = {
    getUserById: jest.fn().mockResolvedValue(exists ? user : null),
    saveUser: jest.fn(async (u: UserEntity) => u),
  } as unknown as UserService;
  const storage = new FakeStorage();
  return {
    service: new AvatarService(userService, storage),
    storage,
    user,
    userService,
  };
}

describe('AvatarService', () => {
  it("issues a key under the caller's own prefix", async () => {
    const { service } = setup();
    const { key, uploadUrl } = await service.createUploadUrl(
      ME,
      'image/jpeg',
      1000,
    );
    expect(key).toMatch(new RegExp(`^avatars/${ME}/[0-9a-f-]{36}\\.jpg$`));
    expect(uploadUrl).toContain(key);
  });

  it('accepts a key it issued and deletes the previous photo', async () => {
    const old = `avatars/${ME}/${UUID}.jpg`;
    const { service, storage, user } = setup(old);
    const { key } = await service.createUploadUrl(ME, 'image/webp', 1000);
    const profile = await service.setAvatar(ME, key);
    expect(user.avatarKey).toBe(key);
    expect(profile.avatarUrl).toContain(key);
    expect(storage.deleted).toEqual([old]);
  });

  it("rejects another user's key", async () => {
    const { service, userService } = setup();
    await expect(
      service.setAvatar(ME, `avatars/${OTHER}/${UUID}.jpg`),
    ).rejects.toBeInstanceOf(BadRequestException);
    expect(userService.saveUser).not.toHaveBeenCalled();
  });

  it.each([
    '../etc/passwd',
    `avatars/${ME}/../${OTHER}/${UUID}.jpg`,
    `avatars/${ME}/x.jpg`,
    `avatars/${ME}/${UUID}.png`,
  ])('rejects a malformed key %s', async (key) => {
    const { service } = setup();
    await expect(service.setAvatar(ME, key)).rejects.toBeInstanceOf(
      BadRequestException,
    );
  });

  it('removes the photo and deletes the object', async () => {
    const old = `avatars/${ME}/${UUID}.jpg`;
    const { service, storage, user } = setup(old);
    const profile = await service.removeAvatar(ME);
    expect(user.avatarKey).toBeNull();
    expect(profile.avatarUrl).toBeNull();
    expect(storage.deleted).toEqual([old]);
  });

  it('404s for an unknown user', async () => {
    const { service } = setup(null, false);
    await expect(service.removeAvatar(ME)).rejects.toBeInstanceOf(
      NotFoundException,
    );
  });
});
