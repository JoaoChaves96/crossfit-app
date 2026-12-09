import React from 'react';
import { act, fireEvent, screen, waitFor } from '@testing-library/react-native';
import { renderWithLocale } from '@/test-utils/renderWithLocale';
import { setActiveLocale } from '@/i18n';
import { LocaleContext } from '@/context/LocaleContext';

// jsdom is 750px wide: pin the register so the suite does not silently test mobile only.
jest.mock('@/hooks/useResponsiveLayout', () => ({
  useResponsiveLayout: () => ({ isMobile: true, isDesktop: false, width: 390 }),
}));

const mockApiClient = { get: jest.fn(), post: jest.fn(), patch: jest.fn(), put: jest.fn(), delete: jest.fn() };
jest.mock('@/utils/api-client', () => ({ createApiClient: () => mockApiClient }));
jest.mock('@/hooks/useAuth', () => ({
  useAuth: () => ({ token: 't', user: { id: 'u1', role: 'owner' } }),
}));
jest.mock('@/hooks/useGym', () => ({ useGym: () => ({ currentGymId: 'gym-1' }) }));
jest.mock('@/hooks/useNotifications', () => ({ useNotifications: () => ({ unreadCount: 0 }) }));
jest.mock('expo-router', () => ({
  useRouter: () => ({ push: jest.fn() }),
  useLocalSearchParams: () => ({}),
  useFocusEffect: () => undefined,
}));
jest.mock('@/utils/alert', () => ({
  showAlert: jest.fn(),
  showError: jest.fn(),
  showConfirm: (_t: string, _m: string, buttons: { style?: string; onPress: () => void }[]) =>
    buttons.find((b) => b.style !== 'cancel')?.onPress(),
}));

import MembersScreen from '@/app/members';
import AnnouncementsScreen from '@/app/announcements';
import InvitesScreen from '@/app/invites';
import { PlansTab } from '@/components/gym-settings/PlansTab';
import { SpacesTab } from '@/components/gym-settings/SpacesTab';
import { MemberDetailsPanel } from '@/components/MemberDetailsPanel';

afterEach(() => setActiveLocale('en'));
beforeEach(() => Object.values(mockApiClient).forEach((fn) => fn.mockReset()));

const MEMBER = {
  id: 'gm-1', userId: 'u-1', name: 'Jane Doe', email: 'jane@example.com', status: 'active',
  joinedAt: '2026-01-15T10:00:00.000Z', planId: 'plan-1', planName: 'Unlimited',
  expiresAt: '2099-01-15T00:00:00.000Z', membershipStatus: 'active', autoRoll: true, autoRollCount: 2,
};

describe('owner area in pt-PT', () => {
  it('members: translated counts and no-plan copy, member data untouched', async () => {
    mockApiClient.get.mockResolvedValue({
      members: [MEMBER, { ...MEMBER, id: 'gm-2', name: 'Bob', planId: null, planName: null, expiresAt: null, autoRollCount: 0 }],
    });
    renderWithLocale(<MembersScreen />, 'pt-PT');
    expect(await screen.findByText('2 membros')).toBeTruthy();
    expect(screen.getByText('Sem plano')).toBeTruthy();
    expect(screen.getByText('Jane Doe')).toBeTruthy();
    expect(screen.getByPlaceholderText('Pesquisar por nome ou email')).toBeTruthy();
  });

  it('announcements: translated result count after sending', async () => {
    mockApiClient.post.mockResolvedValue({ recipientCount: 3 });
    renderWithLocale(<AnnouncementsScreen />, 'pt-PT');
    fireEvent.changeText(screen.getByTestId('announcement-input'), 'Aula extra sexta');
    fireEvent.press(screen.getByTestId('announcement-send-btn'));
    expect(await screen.findByText('Enviado para 3 pessoas')).toBeTruthy();
    expect(mockApiClient.post).toHaveBeenCalledWith('/api/gyms/gym-1/announcements', { message: 'Aula extra sexta' });
  });

  it('plans tab: translated cycle and interpolated member count', async () => {
    mockApiClient.get.mockImplementation((url: string) =>
      Promise.resolve(
        url.includes('membership-plans')
          ? { plans: [{ id: 'p1', name: 'Unlimited', pricing: 12000, billingCycle: 'monthly', classTypes: ['ct-1'], status: 'active', subscriberCount: 14 }] }
          : { classTypes: [{ id: 'ct-1', name: 'WOD' }] },
      ),
    );
    renderWithLocale(<PlansTab gymId="gym-1" token="t" isMobile />, 'pt-PT');
    expect(await screen.findByText('14 membros')).toBeTruthy();
    expect(screen.getByText('$120.00 · Mensal')).toBeTruthy();
    expect(screen.getByText('Unlimited')).toBeTruthy();
    expect(screen.getByText('WOD')).toBeTruthy();
  });

  it('spaces tab: translated card meta with the number interpolated', async () => {
    mockApiClient.get.mockResolvedValue({ spaces: [{ id: 's1', name: 'Main Floor', baseCapacity: 20 }] });
    renderWithLocale(<SpacesTab gymId="gym-1" token="t" isMobile />, 'pt-PT');
    expect(await screen.findByText('Capacidade base: 20')).toBeTruthy();
    expect(screen.getByText('Main Floor')).toBeTruthy();
  });

  it('member panel: translated renewal note', async () => {
    mockApiClient.get.mockImplementation((url: string) => Promise.resolve(url.endsWith('/payments') ? [] : { plans: [] }));
    renderWithLocale(<MemberDetailsPanel member={MEMBER as never} onClose={jest.fn()} onChanged={jest.fn()} />, 'pt-PT');
    await act(async () => {});
    expect(screen.getByText('Renovado 2× desde a tua última confirmação')).toBeTruthy();
    expect(screen.getByText('Guardar alterações')).toBeTruthy();
    expect(screen.getByText('Ainda não há pagamentos registados.')).toBeTruthy();
  });
});

describe('invite language picker', () => {
  const CREATED = { inviteToken: 'tok', inviteLink: 'https://x/invite/tok', expiresAt: '2099-01-01T00:00:00.000Z', inviteeEmail: 'dana@example.com', role: 'athlete', delivery: 'sent' };

  function renderInvites(locale: 'en' | 'pt-PT') {
    return renderWithLocale(
      <LocaleContext.Provider value={{ locale, setLocale: jest.fn() }}>
        <InvitesScreen />
      </LocaleContext.Provider>,
      locale,
    );
  }

  it('sends the current locale by default', async () => {
    mockApiClient.post.mockResolvedValue(CREATED);
    renderInvites('pt-PT');
    fireEvent.press(await screen.findByText('Convidar um atleta'));
    fireEvent.changeText(screen.getByTestId('invite-email-input'), 'dana@example.com');
    fireEvent.press(screen.getByTestId('invite-send-btn'));
    await waitFor(() => expect(mockApiClient.post).toHaveBeenCalled());
    expect(mockApiClient.post).toHaveBeenCalledWith('/api/gyms/gym-1/invites', {
      inviteeEmail: 'dana@example.com',
      locale: 'pt-PT',
    });
  });

  it('sends the picked locale', async () => {
    mockApiClient.post.mockResolvedValue(CREATED);
    renderInvites('pt-PT');
    fireEvent.press(await screen.findByText('Convidar um atleta'));
    fireEvent.changeText(screen.getByTestId('invite-email-input'), 'dana@example.com');
    fireEvent.press(screen.getByTestId('invite-language-select'));
    fireEvent.press(screen.getByTestId('invite-language-option-en'));
    fireEvent.press(screen.getByTestId('invite-send-btn'));
    await waitFor(() => expect(mockApiClient.post).toHaveBeenCalled());
    expect(mockApiClient.post.mock.calls[0][1]).toEqual({ inviteeEmail: 'dana@example.com', locale: 'en' });
  });
});
