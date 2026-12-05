import React from 'react';
import { Platform } from 'react-native';
import { render, waitFor, act } from '@testing-library/react-native';

const mockPost = jest.fn();
jest.mock('@/utils/api-client', () => {
  class ApiError extends Error {
    status: number;
    constructor(status: number, message: string) {
      super(message);
      this.status = status;
    }
  }
  return { ApiError, createApiClient: () => ({ post: mockPost }) };
});
jest.mock('expo-localization', () => ({ getLocales: () => [{ languageTag: 'pt-PT' }] }));

import { GoogleButton } from '@/components/auth/GoogleButton';

const CLIENT_ID = 'client-123.apps.googleusercontent.com';

// jest runs in a node environment: stand in for the browser global Google's
// script would create.
const initialize = jest.fn();
const renderButton = jest.fn();
function installGoogle() {
  (globalThis as unknown as { window: unknown }).window = {
    google: { accounts: { id: { initialize, renderButton } } },
  };
}

const original = process.env.EXPO_PUBLIC_GOOGLE_CLIENT_ID;
const originalOS = Platform.OS;

beforeEach(() => {
  jest.clearAllMocks();
  process.env.EXPO_PUBLIC_GOOGLE_CLIENT_ID = CLIENT_ID;
  Platform.OS = 'web';
  installGoogle();
});
afterAll(() => {
  process.env.EXPO_PUBLIC_GOOGLE_CLIENT_ID = original;
  Platform.OS = originalOS;
});

const credentialCallback = () => initialize.mock.calls[0][0].callback as (r: { credential: string }) => Promise<void>;

describe('GoogleButton', () => {
  it('renders nothing when the client id is not configured', () => {
    delete process.env.EXPO_PUBLIC_GOOGLE_CLIENT_ID;
    const { toJSON } = render(<GoogleButton onToken={jest.fn()} onError={jest.fn()} />);
    expect(toJSON()).toBeNull();
    expect(initialize).not.toHaveBeenCalled();
  });

  it('renders nothing on native', () => {
    Platform.OS = 'ios';
    const { toJSON } = render(<GoogleButton onToken={jest.fn()} onError={jest.fn()} />);
    expect(toJSON()).toBeNull();
    expect(initialize).not.toHaveBeenCalled();
  });

  it("initialises Google with our client id and renders Google's button", async () => {
    render(<GoogleButton onToken={jest.fn()} onError={jest.fn()} />);
    await waitFor(() => expect(renderButton).toHaveBeenCalled());
    expect(initialize.mock.calls[0][0].client_id).toBe(CLIENT_ID);
  });

  it('posts the credential with the device locale and hands the token on', async () => {
    mockPost.mockResolvedValue({ accessToken: 'jwt' });
    const onToken = jest.fn();
    render(<GoogleButton onToken={onToken} onError={jest.fn()} />);
    await waitFor(() => expect(initialize).toHaveBeenCalled());

    await act(async () => {
      await credentialCallback()({ credential: 'google-id-token' });
    });

    expect(mockPost).toHaveBeenCalledWith('/api/auth/social', {
      provider: 'google',
      idToken: 'google-id-token',
      locale: 'pt-PT',
    });
    expect(onToken).toHaveBeenCalledWith('jwt');
  });

  it.each([
    [401, "We couldn't sign you in with Google. Please try again."],
    [409, 'This email is linked to a different Google account.'],
  ])('maps a %s to its message', async (status, message) => {
    const { ApiError } = jest.requireMock('@/utils/api-client');
    mockPost.mockRejectedValue(new ApiError(status, 'x'));
    const onError = jest.fn();
    render(<GoogleButton onToken={jest.fn()} onError={onError} />);
    await waitFor(() => expect(initialize).toHaveBeenCalled());

    await act(async () => {
      await credentialCallback()({ credential: 't' });
    });

    expect(onError).toHaveBeenCalledWith(message);
  });
});
