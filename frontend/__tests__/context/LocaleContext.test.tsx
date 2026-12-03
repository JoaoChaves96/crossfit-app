import React from 'react';
import { Text } from 'react-native';
import { render, waitFor, act } from '@testing-library/react-native';
import { useTranslation } from 'react-i18next';
import { AuthContext, AuthContextType } from '@/context/AuthContext';
import { LocaleProvider } from '@/context/LocaleContext';
import { useLocale } from '@/hooks/useLocale';
import { setActiveLocale } from '@/i18n';
import { createMockApiClient } from '@/test-utils/mock-api-client';

let mockTags = [{ languageTag: 'en-US' }];
jest.mock('expo-localization', () => ({ getLocales: () => mockTags }));
jest.mock('@/utils/api-client', () => ({ createApiClient: jest.fn() }));
const mockStore: Record<string, string> = {};
jest.mock('@/utils/storage', () => ({
  storage: {
    getItem: jest.fn((k: string) => Promise.resolve(mockStore[k] ?? null)),
    setItem: jest.fn((k: string, v: string) => {
      mockStore[k] = v;
      return Promise.resolve();
    }),
    removeItem: jest.fn((k: string) => {
      delete mockStore[k];
      return Promise.resolve();
    }),
  },
}));
import { createApiClient } from '@/utils/api-client';

const AUTHED: AuthContextType = {
  user: { id: 'u', email: 'a@b.c', role: 'athlete', gymId: 'g' },
  token: 'tok',
  isAuthenticated: true,
  isLoading: false,
  login: jest.fn(),
  logout: jest.fn(),
};
const ANON: AuthContextType = { ...AUTHED, user: null, token: null, isAuthenticated: false };

let current: ReturnType<typeof useLocale>;
function Probe() {
  const { t } = useTranslation();
  current = useLocale();
  return <Text testID="save">{t('common.save')}</Text>;
}

function mount(auth: AuthContextType) {
  return render(
    <AuthContext.Provider value={auth}>
      <LocaleProvider>
        <Probe />
      </LocaleProvider>
    </AuthContext.Provider>,
  );
}

function api(meLocale: string | null | undefined) {
  const a = createMockApiClient();
  a.get.mockResolvedValue({ id: 'u', locale: meLocale });
  a.patch.mockResolvedValue({});
  (createApiClient as jest.Mock).mockReturnValue(a);
  return a;
}

beforeEach(async () => {
  jest.clearAllMocks();
  Object.keys(mockStore).forEach((k) => delete mockStore[k]);
  mockTags = [{ languageTag: 'en-US' }];
  await setActiveLocale('en');
});

describe('LocaleProvider', () => {
  it('logged out: applies the device language', async () => {
    mockTags = [{ languageTag: 'pt-PT' }];
    const { getByTestId } = mount(ANON);
    await waitFor(() => expect(getByTestId('save').props.children).toBe('Guardar'));
    expect(current.locale).toBe('pt-PT');
  });

  it('logged out: a cached locale wins on cold start', async () => {
    mockStore.locale = 'pt-PT';
    const { getByTestId } = mount(ANON);
    await waitFor(() => expect(getByTestId('save').props.children).toBe('Guardar'));
  });

  it('after login a server pt-PT is applied and cached, with no PATCH', async () => {
    const a = api('pt-PT');
    const { getByTestId } = mount(AUTHED);
    await waitFor(() => expect(getByTestId('save').props.children).toBe('Guardar'));
    expect(mockStore.locale).toBe('pt-PT');
    expect(a.patch).not.toHaveBeenCalled();
  });

  it('after login a null server locale sends exactly one silent PATCH with the detected locale', async () => {
    mockTags = [{ languageTag: 'pt-PT' }];
    const a = api(null);
    const { getByTestId } = mount(AUTHED);
    await waitFor(() => expect(a.patch).toHaveBeenCalledTimes(1));
    expect(a.patch).toHaveBeenCalledWith('/api/me', { locale: 'pt-PT' });
    await waitFor(() => expect(getByTestId('save').props.children).toBe('Guardar'));
    expect(mockStore.locale).toBe('pt-PT');
  });

  it('a server locale that is not enabled falls back to the device mapping', async () => {
    mockTags = [{ languageTag: 'pt-PT' }];
    const a = api('ja');
    const { getByTestId } = mount(AUTHED);
    await waitFor(() => expect(getByTestId('save').props.children).toBe('Guardar'));
    expect(a.patch).not.toHaveBeenCalled();
  });

  it('setLocale applies, caches and PATCHes when authenticated', async () => {
    const a = api('en');
    const { getByTestId } = mount(AUTHED);
    await waitFor(() => expect(a.get).toHaveBeenCalled());
    await act(async () => {
      await current.setLocale('pt-PT');
    });
    expect(getByTestId('save').props.children).toBe('Guardar');
    expect(mockStore.locale).toBe('pt-PT');
    expect(a.patch).toHaveBeenCalledWith('/api/me', { locale: 'pt-PT' });
  });

  it('setLocale logged out applies and caches without a PATCH', async () => {
    const a = api('en');
    mount(ANON);
    await act(async () => {
      await current.setLocale('pt-PT');
    });
    expect(mockStore.locale).toBe('pt-PT');
    expect(a.patch).not.toHaveBeenCalled();
  });
});
