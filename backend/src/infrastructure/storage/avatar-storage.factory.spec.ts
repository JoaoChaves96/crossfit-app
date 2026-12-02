import { createAvatarStorage } from './avatar-storage.factory';
import { FakeStorage } from './fake.storage';
import { R2Storage } from './r2.storage';

describe('createAvatarStorage', () => {
  it('defaults to the fake driver', () => {
    expect(createAvatarStorage({})).toBeInstanceOf(FakeStorage);
  });

  it('refuses to boot r2 with any setting missing', () => {
    expect(() =>
      createAvatarStorage({ STORAGE_DRIVER: 'r2', R2_BUCKET: 'b' }),
    ).toThrow(/requires/);
  });

  it('builds r2 when fully configured', () => {
    const env = {
      STORAGE_DRIVER: 'r2',
      R2_ACCOUNT_ID: 'a',
      R2_ACCESS_KEY_ID: 'k',
      R2_SECRET_ACCESS_KEY: 's',
      R2_BUCKET: 'b',
      R2_PUBLIC_BASE_URL: 'https://img.example.test',
    };
    expect(createAvatarStorage(env)).toBeInstanceOf(R2Storage);
  });

  it('rejects an unknown jurisdiction', () => {
    const env = {
      STORAGE_DRIVER: 'r2',
      R2_ACCOUNT_ID: 'a',
      R2_ACCESS_KEY_ID: 'k',
      R2_SECRET_ACCESS_KEY: 's',
      R2_BUCKET: 'b',
      R2_PUBLIC_BASE_URL: 'https://img.example.test',
      R2_JURISDICTION: 'mars',
    };
    expect(() => createAvatarStorage(env)).toThrow(/Unknown R2_JURISDICTION/);
  });

  it('rejects an unknown driver', () => {
    expect(() => createAvatarStorage({ STORAGE_DRIVER: 'ftp' })).toThrow(
      /Unknown STORAGE_DRIVER/,
    );
  });
});
