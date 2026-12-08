import * as ImagePicker from 'expo-image-picker';
import * as ImageManipulator from 'expo-image-manipulator';
import type { components } from '@/types/api.gen';
import type { createApiClient } from '@/utils/api-client';

type UserProfileDto = components['schemas']['UserProfileDto'];
type GymProfileDto = components['schemas']['GymProfileDto'];
type AvatarUploadUrlDto = components['schemas']['AvatarUploadUrlDto'];
type ApiClient = ReturnType<typeof createApiClient>;

const AVATAR_PX = 512;
const CONTENT_TYPE = 'image/jpeg';

export class AvatarUploadError extends Error {}

/** Pick a square photo and shrink it to a 512px JPEG. Null when the user backs out. */
async function pickAndShrink(): Promise<string | null> {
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
  return resized.uri;
}

/**
 * Upload an already shrunk image straight to storage and confirm it with the API.
 * `base` is `/api/me/avatar` or `/api/gyms/:gymId/logo`: both expose the same
 * `POST <base>/upload-url` then `PUT <base>` pair.
 */
async function uploadAndConfirm<T>(client: ApiClient, base: string, uri: string): Promise<T> {
  const blob = await (await fetch(uri)).blob();

  const { key, uploadUrl } = await client.post<AvatarUploadUrlDto>(`${base}/upload-url`, {
    contentType: CONTENT_TYPE,
    sizeBytes: blob.size,
  });

  const put = await fetch(uploadUrl, {
    method: 'PUT',
    headers: { 'Content-Type': CONTENT_TYPE },
    body: blob,
  });
  if (!put.ok) throw new AvatarUploadError(`Storage rejected the upload (${put.status})`);

  return client.put<T>(base, { key });
}

/**
 * Pick a photo, shrink it to a 512px JPEG, upload it straight to storage and
 * confirm it with the API. Resolves to the updated profile, or null when the
 * user backs out of the picker.
 */
export async function pickAndUploadAvatar(client: ApiClient): Promise<UserProfileDto | null> {
  const uri = await pickAndShrink();
  return uri ? uploadAndConfirm<UserProfileDto>(client, '/api/me/avatar', uri) : null;
}

export function removeAvatar(client: ApiClient): Promise<UserProfileDto> {
  return client.delete<UserProfileDto>('/api/me/avatar');
}

/** A box's avatar: the same flow, against the gym's own endpoints. Owner only. */
export async function pickAndUploadGymLogo(
  client: ApiClient,
  gymId: string,
): Promise<GymProfileDto | null> {
  const uri = await pickAndShrink();
  return uri ? uploadAndConfirm<GymProfileDto>(client, `/api/gyms/${gymId}/logo`, uri) : null;
}

/** The setup wizard picks before the box exists; the upload waits for the gym id. */
export const pickLogoImage = pickAndShrink;

export function uploadPickedLogo(
  client: ApiClient,
  gymId: string,
  uri: string,
): Promise<GymProfileDto> {
  return uploadAndConfirm<GymProfileDto>(client, `/api/gyms/${gymId}/logo`, uri);
}

export function removeGymLogo(client: ApiClient, gymId: string): Promise<GymProfileDto> {
  return client.delete<GymProfileDto>(`/api/gyms/${gymId}/logo`);
}
