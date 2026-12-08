import * as ImagePicker from 'expo-image-picker';
import * as ImageManipulator from 'expo-image-manipulator';
import {
  pickAndUploadGymLogo,
  pickLogoImage,
  uploadPickedLogo,
  removeGymLogo,
  AvatarUploadError,
} from '@/utils/avatar-upload';
import { createMockApiClient } from '@/test-utils/mock-api-client';

const picker = ImagePicker.launchImageLibraryAsync as jest.Mock;
const manipulate = ImageManipulator.manipulateAsync as jest.Mock;

const GYM = '11111111-1111-4111-8111-111111111111';
const KEY = `gym-logos/${GYM}/a.jpg`;
const UPLOAD_URL = 'https://r2.example.test/signed';
const PROFILE = { id: GYM, logoUrl: `https://img.example.test/${KEY}` };

function setup(putStatus = 200) {
  const api = createMockApiClient() as ReturnType<typeof createMockApiClient> & {
    put: jest.Mock;
  };
  api.put = jest.fn().mockResolvedValue(PROFILE);
  api.post.mockResolvedValue({ key: KEY, uploadUrl: UPLOAD_URL });
  picker.mockResolvedValue({ canceled: false, assets: [{ uri: 'file:///picked.heic' }] });
  manipulate.mockResolvedValue({ uri: 'file:///small.jpg' });
  const blob = { size: 999 };
  global.fetch = jest.fn(async (url: string) =>
    url === UPLOAD_URL ? { ok: putStatus < 400, status: putStatus } : { blob: async () => blob },
  ) as unknown as typeof fetch;
  return { api };
}

beforeEach(() => jest.clearAllMocks());

describe('gym logo upload', () => {
  it("uploads to the gym's own logo endpoints and confirms the key", async () => {
    const { api } = setup();
    const result = await pickAndUploadGymLogo(api as never, GYM);
    expect(api.post).toHaveBeenCalledWith(`/api/gyms/${GYM}/logo/upload-url`, {
      contentType: 'image/jpeg',
      sizeBytes: 999,
    });
    expect(api.put).toHaveBeenCalledWith(`/api/gyms/${GYM}/logo`, { key: KEY });
    expect(result).toBe(PROFILE);
  });

  it('does nothing when the user cancels the picker', async () => {
    const { api } = setup();
    picker.mockResolvedValue({ canceled: true, assets: null });
    await expect(pickAndUploadGymLogo(api as never, GYM)).resolves.toBeNull();
    expect(api.post).not.toHaveBeenCalled();
  });

  it('can pick and shrink first, and upload later (the setup wizard has no gym yet)', async () => {
    const { api } = setup();
    const uri = await pickLogoImage();
    expect(uri).toBe('file:///small.jpg');
    expect(api.post).not.toHaveBeenCalled();

    const result = await uploadPickedLogo(api as never, GYM, uri!);
    expect(api.put).toHaveBeenCalledWith(`/api/gyms/${GYM}/logo`, { key: KEY });
    expect(result).toBe(PROFILE);
  });

  it('pickLogoImage resolves to null when the picker is cancelled', async () => {
    setup();
    picker.mockResolvedValue({ canceled: true, assets: null });
    await expect(pickLogoImage()).resolves.toBeNull();
  });

  it('never confirms a logo that storage rejected', async () => {
    const { api } = setup(403);
    await expect(pickAndUploadGymLogo(api as never, GYM)).rejects.toBeInstanceOf(
      AvatarUploadError,
    );
    expect(api.put).not.toHaveBeenCalled();
  });

  it('removes the logo through the gym endpoint', async () => {
    const api = createMockApiClient();
    api.delete.mockResolvedValue({ id: GYM, logoUrl: null });
    await removeGymLogo(api as never, GYM);
    expect(api.delete).toHaveBeenCalledWith(`/api/gyms/${GYM}/logo`);
  });
});
