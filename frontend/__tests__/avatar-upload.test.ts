import * as ImagePicker from 'expo-image-picker';
import * as ImageManipulator from 'expo-image-manipulator';
import { pickAndUploadAvatar, AvatarUploadError } from '@/utils/avatar-upload';
import { createMockApiClient } from '@/test-utils/mock-api-client';

const picker = ImagePicker.launchImageLibraryAsync as jest.Mock;
const manipulate = ImageManipulator.manipulateAsync as jest.Mock;

const KEY = 'avatars/u/a.jpg';
const UPLOAD_URL = 'https://r2.example.test/signed';
const PROFILE = { id: 'u', avatarUrl: 'https://img.example.test/avatars/u/a.jpg' };

function setup(putStatus = 200) {
  const api = createMockApiClient() as ReturnType<typeof createMockApiClient> & { put: jest.Mock };
  api.put = jest.fn().mockResolvedValue(PROFILE);
  api.post.mockResolvedValue({ key: KEY, uploadUrl: UPLOAD_URL });
  picker.mockResolvedValue({ canceled: false, assets: [{ uri: 'file:///picked.heic' }] });
  manipulate.mockResolvedValue({ uri: 'file:///small.jpg' });

  const blob = { size: 4321 };
  const fetchMock = jest.fn(async (url: string) =>
    url === UPLOAD_URL
      ? { ok: putStatus < 400, status: putStatus }
      : { blob: async () => blob },
  );
  global.fetch = fetchMock as unknown as typeof fetch;
  return { api, fetchMock, blob };
}

beforeEach(() => jest.clearAllMocks());

describe('pickAndUploadAvatar', () => {
  it('shrinks to 512px JPEG, uploads straight to storage, then confirms the key', async () => {
    const { api, fetchMock, blob } = setup();

    const result = await pickAndUploadAvatar(api as never);

    expect(manipulate).toHaveBeenCalledWith(
      'file:///picked.heic',
      [{ resize: { width: 512 } }],
      expect.objectContaining({ format: 'jpeg' }),
    );
    expect(api.post).toHaveBeenCalledWith('/api/me/avatar/upload-url', {
      contentType: 'image/jpeg',
      sizeBytes: 4321,
    });
    expect(fetchMock).toHaveBeenCalledWith(
      UPLOAD_URL,
      expect.objectContaining({ method: 'PUT', body: blob, headers: { 'Content-Type': 'image/jpeg' } }),
    );
    expect(api.put).toHaveBeenCalledWith('/api/me/avatar', { key: KEY });
    expect(result).toBe(PROFILE);
  });

  it('does nothing when the user cancels the picker', async () => {
    const { api } = setup();
    picker.mockResolvedValue({ canceled: true, assets: null });

    await expect(pickAndUploadAvatar(api as never)).resolves.toBeNull();
    expect(api.post).not.toHaveBeenCalled();
  });

  it('never confirms a photo that storage rejected', async () => {
    const { api } = setup(403);

    await expect(pickAndUploadAvatar(api as never)).rejects.toBeInstanceOf(AvatarUploadError);
    expect(api.put).not.toHaveBeenCalled();
  });
});
