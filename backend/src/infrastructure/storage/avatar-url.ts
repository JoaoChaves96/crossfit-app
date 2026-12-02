const FAKE_BASE_URL = 'http://fake-storage.test/public';

/** The public URL of a stored avatar, or null when the user has none. */
export function toAvatarUrl(key: string | null | undefined): string | null {
  if (!key) return null;
  const base = (process.env.R2_PUBLIC_BASE_URL || FAKE_BASE_URL).replace(
    /\/$/,
    '',
  );
  return `${base}/${key}`;
}
