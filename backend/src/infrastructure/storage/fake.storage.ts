import { AvatarStorage } from './storage.types';

/** Test and offline driver: signs nothing, remembers deletes so specs can assert on them. */
export class FakeStorage implements AvatarStorage {
  readonly deleted: string[] = [];

  async presignUpload(key: string): Promise<string> {
    return `http://fake-storage.test/upload/${key}`;
  }

  async delete(key: string): Promise<void> {
    this.deleted.push(key);
  }
}
