import { R2Storage } from './r2.storage';

describe('R2Storage.presignUpload', () => {
  const storage = new R2Storage({
    accountId: 'acct',
    accessKeyId: 'key',
    secretAccessKey: 'secret',
    bucket: 'bucket',
  });

  it('uses the jurisdiction endpoint when one is set', async () => {
    const eu = new R2Storage({
      accountId: 'acct',
      accessKeyId: 'k',
      secretAccessKey: 's',
      bucket: 'bucket',
      jurisdiction: 'eu',
    });
    const url = new URL(
      await eu.presignUpload('avatars/u/a.jpg', 'image/jpeg', 1),
    );
    expect(url.hostname).toBe('bucket.acct.eu.r2.cloudflarestorage.com');
  });

  it('signs the exact length and no empty-body checksum, which R2 rejects', async () => {
    const url = new URL(
      await storage.presignUpload('avatars/u/a.jpg', 'image/jpeg', 1234),
    );

    expect(url.hostname).toBe('bucket.acct.r2.cloudflarestorage.com');
    expect(url.pathname).toBe('/avatars/u/a.jpg');
    expect(url.searchParams.get('X-Amz-Expires')).toBe('300');
    expect(url.searchParams.get('X-Amz-SignedHeaders')).toContain(
      'content-length',
    );
    expect(url.search.toLowerCase()).not.toContain('checksum');
  });
});
