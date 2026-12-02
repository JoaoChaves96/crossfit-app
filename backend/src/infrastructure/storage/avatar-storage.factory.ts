import { FakeStorage } from './fake.storage';
import { R2Storage } from './r2.storage';
import { AvatarStorage } from './storage.types';

/**
 * Boot-time selection, like the mail driver: a half-configured R2 fails the
 * deploy, not the first photo a user uploads.
 */
export function createAvatarStorage(env: NodeJS.ProcessEnv): AvatarStorage {
  const name = env.STORAGE_DRIVER || 'fake';

  switch (name) {
    case 'fake':
      return new FakeStorage();
    case 'r2': {
      const {
        R2_ACCOUNT_ID,
        R2_ACCESS_KEY_ID,
        R2_SECRET_ACCESS_KEY,
        R2_BUCKET,
        R2_PUBLIC_BASE_URL,
      } = env;
      if (
        !R2_ACCOUNT_ID ||
        !R2_ACCESS_KEY_ID ||
        !R2_SECRET_ACCESS_KEY ||
        !R2_BUCKET ||
        !R2_PUBLIC_BASE_URL
      ) {
        throw new Error(
          'STORAGE_DRIVER=r2 requires R2_ACCOUNT_ID, R2_ACCESS_KEY_ID, R2_SECRET_ACCESS_KEY, R2_BUCKET and R2_PUBLIC_BASE_URL.',
        );
      }
      const jurisdiction = env.R2_JURISDICTION || undefined;
      if (jurisdiction && !['eu', 'fedramp'].includes(jurisdiction)) {
        throw new Error(
          `Unknown R2_JURISDICTION "${jurisdiction}". Leave it unset, or use "eu" or "fedramp".`,
        );
      }
      return new R2Storage({
        jurisdiction,
        accountId: R2_ACCOUNT_ID,
        accessKeyId: R2_ACCESS_KEY_ID,
        secretAccessKey: R2_SECRET_ACCESS_KEY,
        bucket: R2_BUCKET,
      });
    }
    default:
      throw new Error(
        `Unknown STORAGE_DRIVER "${name}". Valid values are "fake" and "r2".`,
      );
  }
}
