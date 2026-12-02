import * as ImagePicker from 'expo-image-picker';
import * as ImageManipulator from 'expo-image-manipulator';
import type { components } from '@/types/api.gen';
import type { createApiClient } from '@/utils/api-client';

type UserProfileDto = components['schemas']['UserProfileDto'];
type AvatarUploadUrlDto = components['schemas']['AvatarUploadUrlDto'];
type ApiClient = ReturnType<typeof createApiClient>;

const AVATAR_PX = 512;
const CONTENT_TYPE = 'image/jpeg';

export class AvatarUploadError extends Error {}

/**
 * Pick a photo, shrink it to a 512px JPEG, upload it straight to storage and
 * confirm it with the API. Resolves to the updated profile, or null when the
 * user backs out of the picker.
 */
export async function pickAndUploadAvatar(client: ApiClient): Promise<UserProfileDto | null> {
  const picked = await ImagePicker.launchImageLibraryAsync({
    mediaTypes: ['images'],
    allowsEditing: true,
    aspect: [1, 1],
    quality: 1,
  });
  if (picked.canceled) return null;

  const resized = await ImageManipulator.manipulateAsync(
    picked.assets[0].uri,
    [{ resize: { width: AVATAR_PX } }],
    { compress: 0.8, format: ImageManipulator.SaveFormat.JPEG },
  );
  const blob = await (await fetch(resized.uri)).blob();

  const { key, uploadUrl } = await client.post<AvatarUploadUrlDto>('/api/me/avatar/upload-url', {
    contentType: CONTENT_TYPE,
    sizeBytes: blob.size,
  });

  const put = await fetch(uploadUrl, {
    method: 'PUT',
    headers: { 'Content-Type': CONTENT_TYPE },
    body: blob,
  });
  if (!put.ok) throw new AvatarUploadError(`Storage rejected the upload (${put.status})`);

  return client.put<UserProfileDto>('/api/me/avatar', { key });
}

export function removeAvatar(client: ApiClient): Promise<UserProfileDto> {
  return client.delete<UserProfileDto>('/api/me/avatar');
}
