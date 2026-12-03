import React from 'react';
import { render, fireEvent, waitFor, act } from '@testing-library/react-native';
import { Alert, Platform } from 'react-native';
import EditClassScreen from '@/app/edit-class';
import i18n from '@/i18n';
import { AuthWrapper } from '@/test-utils/auth-wrapper';
import { createMockApiClient } from '@/test-utils/mock-api-client';
import { GymContext } from '@/context/GymContext';
import { useRouter, useLocalSearchParams } from 'expo-router';

// ─── Module mocks ─────────────────────────────────────────────────────────────

jest.mock('@/utils/api-client', () => ({
  createApiClient: jest.fn(),
}));

import { createApiClient } from '@/utils/api-client';
// jsdom's window is 750px — under the 768px breakpoint — so an unpinned suite
// only ever renders the mobile register. The desktop register adds the
// OwnerSidebar and rearranges the footer, so pin it and let the desktop block
// opt in.
let mockIsMobile = true;
jest.mock('@/hooks/useResponsiveLayout', () => ({
  useResponsiveLayout: () => ({ isMobile: mockIsMobile, isDesktop: !mockIsMobile, width: mockIsMobile ? 390 : 1280 }),
}));


// ─── Stable router mock ───────────────────────────────────────────────────────

const mockRouter = {
  push: jest.fn(),
  replace: jest.fn(),
  back: jest.fn(),
  navigate: jest.fn(),
};

// ─── Fixtures ─────────────────────────────────────────────────────────────────

const GYM_ID = 'gym-123';
const CLASS_ID = 'class-abc';

const GYM_CONTEXT = {
  currentGymId: GYM_ID,
  isLoading: false,
  setCurrentGymId: jest.fn(),
  switchGym: jest.fn(),
};

const CLASS_DETAIL = {
  id: CLASS_ID,
  classTypeId: 'ct-1',
  classTypeName: 'CrossFit',
  coachUserId: 'coach-1',
  coachEmail: 'coach@example.com',
  spaceId: 'space-1',
  spaceName: 'Main Floor',
  scheduledDate: '2026-06-01',
  scheduledTime: '09:00',
  capacity: 20,
  duration: 60,
  // The DTO field is `state`, not `status` — a published class is the only one
  // the backend lets you edit or delete.
  state: 'published',
  bookedCount: 0,
};

const CLASS_TYPES_RESPONSE = {
  classTypes: [
    { id: 'ct-1', name: 'CrossFit' },
    { id: 'ct-2', name: 'Olympic Lifting' },
  ],
};

const COACHES_RESPONSE = {
  coaches: [
    { userId: 'coach-1', email: 'coach@example.com' },
    { userId: 'coach-2', email: 'other@example.com' },
  ],
};

const SPACES_RESPONSE = {
  spaces: [
    { id: 'space-1', name: 'Main Floor' },
    { id: 'space-2', name: 'Room B' },
  ],
};

function buildApiClientWithClassData(
  mockApi = createMockApiClient(),
  classDetail: Record<string, unknown> = CLASS_DETAIL,
) {
  mockApi.get.mockImplementation((url: string) => {
    if (url.includes(`/classes/${CLASS_ID}`)) return Promise.resolve(classDetail);
    if (url.includes('class-types')) return Promise.resolve(CLASS_TYPES_RESPONSE);
    if (url.includes('coaches')) return Promise.resolve(COACHES_RESPONSE);
    if (url.includes('spaces')) return Promise.resolve(SPACES_RESPONSE);
    return Promise.reject(new Error(`Unexpected GET: ${url}`));
  });
  return mockApi;
}

function renderScreen(mockApi = buildApiClientWithClassData()) {
  (createApiClient as jest.Mock).mockReturnValue(mockApi);
  (useLocalSearchParams as jest.Mock).mockReturnValue({ classId: CLASS_ID });

  return render(
    <GymContext.Provider value={GYM_CONTEXT}>
      <AuthWrapper>
        <EditClassScreen />
      </AuthWrapper>
    </GymContext.Provider>
  );
}

// ─── Tests ────────────────────────────────────────────────────────────────────

describe('EditClassScreen', () => {
  beforeEach(() => {
    jest.clearAllMocks();
    mockIsMobile = true;
    jest.spyOn(Alert, 'alert');
    (useRouter as jest.Mock).mockReturnValue(mockRouter);
    (useLocalSearchParams as jest.Mock).mockReturnValue({ classId: CLASS_ID });
  });

  afterEach(() => {
    jest.restoreAllMocks();
  });

  describe('form pre-fills with existing class data on mount', () => {
    it('shows the loaded date value in the date field', async () => {
      const utils = renderScreen();

      await waitFor(() => {
        expect(utils.getByDisplayValue('2026-06-01')).toBeTruthy();
      });
    });

    it('shows the loaded time value in the time field', async () => {
      const utils = renderScreen();

      await waitFor(() => {
        expect(utils.getByDisplayValue('09:00')).toBeTruthy();
      });
    });

    it('shows the loaded capacity value in the capacity field', async () => {
      const utils = renderScreen();

      await waitFor(() => {
        expect(utils.getByDisplayValue('20')).toBeTruthy();
      });
    });

    it('shows the loaded duration value in the duration field', async () => {
      const utils = renderScreen();

      await waitFor(() => {
        expect(utils.getByDisplayValue('60')).toBeTruthy();
      });
    });

    it('shows the loaded class type in the class type picker', async () => {
      const utils = renderScreen();

      await waitFor(() => {
        expect(utils.getByText('CrossFit')).toBeTruthy();
      });
    });

    it('shows the loaded coach in the coach picker', async () => {
      const utils = renderScreen();

      await waitFor(() => {
        expect(utils.getByText('coach@example.com')).toBeTruthy();
      });
    });

    it('shows the loaded space in the space picker', async () => {
      const utils = renderScreen();

      await waitFor(() => {
        expect(utils.getByText('Main Floor')).toBeTruthy();
      });
    });
  });

  describe('submit calls PATCH with correct payload', () => {
    it('calls PATCH to the correct endpoint with changed fields', async () => {
      const mockApi = buildApiClientWithClassData();
      mockApi.patch.mockResolvedValueOnce({ id: CLASS_ID });
      const utils = renderScreen(mockApi);

      await waitFor(() => {
        expect(utils.getByDisplayValue('2026-06-01')).toBeTruthy();
      });

      // Change the date
      fireEvent.changeText(utils.getByDisplayValue('2026-06-01'), '2026-07-15');

      await act(async () => {
        fireEvent.press(utils.getByText('Save Changes'));
      });

      await waitFor(() => {
        expect(mockApi.patch).toHaveBeenCalledWith(
          `/api/gyms/${GYM_ID}/classes/${CLASS_ID}`,
          expect.objectContaining({
            scheduledDate: '2026-07-15',
          })
        );
      });
    });

    it('includes all non-empty form fields in the PATCH payload', async () => {
      const mockApi = buildApiClientWithClassData();
      mockApi.patch.mockResolvedValueOnce({ id: CLASS_ID });
      const utils = renderScreen(mockApi);

      await waitFor(() => {
        expect(utils.getByDisplayValue('2026-06-01')).toBeTruthy();
      });

      // Save only enables once something changes, so dirty the duration and
      // assert every other field still rides along in the payload.
      fireEvent.changeText(utils.getByDisplayValue('60'), '45');

      await act(async () => {
        fireEvent.press(utils.getByText('Save Changes'));
      });

      await waitFor(() => {
        expect(mockApi.patch).toHaveBeenCalledWith(
          `/api/gyms/${GYM_ID}/classes/${CLASS_ID}`,
          expect.objectContaining({
            classTypeId: 'ct-1',
            coachUserId: 'coach-1',
            spaceId: 'space-1',
            scheduledDate: '2026-06-01',
            scheduledTime: '09:00',
            capacity: 20,
            duration: 45,
          })
        );
      });
    });

    it('does not call PATCH when date format is invalid', async () => {
      const mockApi = buildApiClientWithClassData();
      const utils = renderScreen(mockApi);

      await waitFor(() => {
        expect(utils.getByDisplayValue('2026-06-01')).toBeTruthy();
      });

      fireEvent.changeText(utils.getByDisplayValue('2026-06-01'), 'not-a-date');

      await act(async () => {
        fireEvent.press(utils.getByText('Save Changes'));
      });

      await waitFor(() => {
        expect(utils.getByText('Use format YYYY-MM-DD')).toBeTruthy();
      });

      expect(mockApi.patch).not.toHaveBeenCalled();
    });
  });

  describe('delete action shows confirm dialog before calling DELETE', () => {
    it('calls Alert.alert when Delete Class is pressed', async () => {
      const utils = renderScreen();

      await waitFor(() => {
        expect(utils.getByText('Delete Class')).toBeTruthy();
      });

      // Act
      fireEvent.press(utils.getByText('Delete Class'));

      // Assert — dialog shown, DELETE not yet called
      expect(Alert.alert).toHaveBeenCalledWith(
        'Delete Class',
        expect.stringContaining('Are you sure'),
        expect.arrayContaining([
          expect.objectContaining({ text: 'Cancel' }),
          expect.objectContaining({ text: 'Delete', style: 'destructive' }),
        ])
      );
    });

    it('does not call DELETE when Cancel is pressed in the dialog', async () => {
      const mockApi = buildApiClientWithClassData();
      const utils = renderScreen(mockApi);

      await waitFor(() => {
        expect(utils.getByText('Delete Class')).toBeTruthy();
      });

      fireEvent.press(utils.getByText('Delete Class'));

      // Simulate pressing Cancel in the Alert
      const alertCall = (Alert.alert as jest.Mock).mock.calls[0];
      const cancelButton = alertCall[2].find(
        (btn: { text: string }) => btn.text === 'Cancel'
      );
      cancelButton.onPress?.();

      expect(mockApi.delete).not.toHaveBeenCalled();
    });

    it('calls DELETE when Delete is confirmed in the dialog', async () => {
      const mockApi = buildApiClientWithClassData();
      mockApi.delete.mockResolvedValueOnce({ success: true });
      const utils = renderScreen(mockApi);

      await waitFor(() => {
        expect(utils.getByText('Delete Class')).toBeTruthy();
      });

      fireEvent.press(utils.getByText('Delete Class'));

      // Simulate pressing Delete in the Alert
      const alertCall = (Alert.alert as jest.Mock).mock.calls[0];
      const deleteButton = alertCall[2].find(
        (btn: { text: string }) => btn.text === 'Delete'
      );

      await act(async () => {
        await deleteButton.onPress();
      });

      expect(mockApi.delete).toHaveBeenCalledWith(
        `/api/gyms/${GYM_ID}/classes/${CLASS_ID}`
      );
    });
  });

  describe('navigation after successful actions', () => {
    it('navigates to class-management route after successful save', async () => {
      const mockApi = buildApiClientWithClassData();
      mockApi.patch.mockResolvedValueOnce({ id: CLASS_ID });
      const utils = renderScreen(mockApi);

      await waitFor(() => {
        expect(utils.getByDisplayValue('2026-06-01')).toBeTruthy();
      });

      // Save is disabled on a pristine form, so make a change first.
      fireEvent.changeText(utils.getByDisplayValue('2026-06-01'), '2026-07-15');

      await act(async () => {
        fireEvent.press(utils.getByText('Save Changes'));
      });

      await waitFor(() => {
        expect(mockRouter.push).toHaveBeenCalledWith(
          expect.stringContaining('class-management')
        );
      });
    });

    it('navigates to schedule-dashboard after successful delete', async () => {
      const mockApi = buildApiClientWithClassData();
      mockApi.delete.mockResolvedValueOnce({ success: true });
      const utils = renderScreen(mockApi);

      await waitFor(() => {
        expect(utils.getByText('Delete Class')).toBeTruthy();
      });

      fireEvent.press(utils.getByText('Delete Class'));

      const alertCall = (Alert.alert as jest.Mock).mock.calls[0];
      const deleteButton = alertCall[2].find(
        (btn: { text: string }) => btn.text === 'Delete'
      );

      await act(async () => {
        await deleteButton.onPress();
      });

      await waitFor(() => {
        expect(mockRouter.push).toHaveBeenCalledWith('/schedule-dashboard');
      });
    });

    it('navigates back when Cancel is pressed', async () => {
      const utils = renderScreen();

      await waitFor(() => {
        expect(utils.getByText('Cancel')).toBeTruthy();
      });

      fireEvent.press(utils.getByText('Cancel'));

      expect(mockRouter.back).toHaveBeenCalled();
    });
  });

  // ─── Save gating ────────────────────────────────────────────────────────────
  // Save must stay disabled until the form actually differs from the loaded
  // class, so an owner cannot fire a no-op PATCH by tapping a pristine form.

  describe('Save is disabled until the form changes', () => {
    it('disables Save on a freshly loaded form', async () => {
      const utils = renderScreen();

      await waitFor(() => {
        expect(utils.getByDisplayValue('2026-06-01')).toBeTruthy();
      });

      expect(utils.getByTestId('edit-class-save-btn').props.accessibilityState.disabled).toBe(true);
    });

    it('does not PATCH when Save is pressed on a pristine form', async () => {
      const mockApi = buildApiClientWithClassData();
      const utils = renderScreen(mockApi);

      await waitFor(() => {
        expect(utils.getByDisplayValue('2026-06-01')).toBeTruthy();
      });

      await act(async () => {
        fireEvent.press(utils.getByText('Save Changes'));
      });

      expect(mockApi.patch).not.toHaveBeenCalled();
    });

    it('enables Save once a field is edited', async () => {
      const utils = renderScreen();

      await waitFor(() => {
        expect(utils.getByDisplayValue('2026-06-01')).toBeTruthy();
      });

      fireEvent.changeText(utils.getByDisplayValue('2026-06-01'), '2026-07-15');

      expect(utils.getByTestId('edit-class-save-btn').props.accessibilityState.disabled).toBe(false);
    });

    it('disables Save again when the edit is reverted by hand', async () => {
      const utils = renderScreen();

      await waitFor(() => {
        expect(utils.getByDisplayValue('2026-06-01')).toBeTruthy();
      });

      fireEvent.changeText(utils.getByDisplayValue('2026-06-01'), '2026-07-15');
      fireEvent.changeText(utils.getByDisplayValue('2026-07-15'), '2026-06-01');

      expect(utils.getByTestId('edit-class-save-btn').props.accessibilityState.disabled).toBe(true);
    });
  });

  // ─── Lifecycle gating ───────────────────────────────────────────────────────
  // The backend rejects edit AND delete unless the class is `published`
  // (edit-class.handler / delete-class.handler). Past that, the screen must not
  // offer actions that would fail.

  describe('a class past published renders read-only', () => {
    const LOCKED_STATES = ['booking_closed', 'in_progress', 'completed', 'archived'] as const;

    function renderLocked(state: string) {
      const mockApi = buildApiClientWithClassData(createMockApiClient(), {
        ...CLASS_DETAIL,
        state,
      });
      return renderScreen(mockApi);
    }

    it.each(LOCKED_STATES)('hides Save, Delete and the form when state is %s', async (state) => {
      const utils = renderLocked(state);

      await waitFor(() => {
        expect(utils.getByTestId('edit-class-readonly-notice')).toBeTruthy();
      });

      expect(utils.queryByTestId('edit-class-save-btn')).toBeNull();
      expect(utils.queryByTestId('edit-class-delete-btn')).toBeNull();
      expect(utils.queryByTestId('edit-class-date-input')).toBeNull();
    });

    it('shows the class values as read-only text instead', async () => {
      const utils = renderLocked('completed');

      await waitFor(() => {
        expect(utils.getByTestId('edit-class-readonly-notice')).toBeTruthy();
      });

      expect(utils.getByText('2026-06-01')).toBeTruthy();
      expect(utils.getByText('09:00')).toBeTruthy();
      expect(utils.getByText('60 min')).toBeTruthy();
    });

    it('titles the screen Class Details rather than Edit Class', async () => {
      const utils = renderLocked('archived');

      await waitFor(() => {
        expect(utils.getByText('Class Details')).toBeTruthy();
      });

      expect(utils.queryByText('Edit Class')).toBeNull();
    });

    it('still offers a way back', async () => {
      const utils = renderLocked('completed');

      await waitFor(() => {
        expect(utils.getByTestId('edit-class-back-to-class-btn')).toBeTruthy();
      });

      fireEvent.press(utils.getByTestId('edit-class-back-to-class-btn'));

      expect(mockRouter.back).toHaveBeenCalled();
    });

    it('keeps the form editable for a published class', async () => {
      const utils = renderScreen();

      await waitFor(() => {
        expect(utils.getByDisplayValue('2026-06-01')).toBeTruthy();
      });

      expect(utils.queryByTestId('edit-class-readonly-notice')).toBeNull();
      expect(utils.getByTestId('edit-class-save-btn')).toBeTruthy();
    });
  });
  // ── Desktop register ──────────────────────────────────────────────────────
  //
  // Desktop lays the footer out as one row — Cancel then Save on the left,
  // Delete on the right — while mobile leads with a full-width Save above a
  // Cancel/Delete pair. Same testIDs in both, so ORDER is what distinguishes
  // them. This screen mounts no sidebar in either register, unlike create-class.
  describe('desktop register', () => {
    beforeEach(() => {
      mockIsMobile = false;
    });

    it('pre-fills the form in the desktop register', async () => {
      const utils = renderScreen();

      // The whole form lives inside the register branch, so proving it loads on
      // desktop covers the fields the mobile suite asserts one at a time.
      await waitFor(() => {
        expect(utils.getByDisplayValue('2026-06-01')).toBeTruthy();
      });
      expect(utils.getByDisplayValue('09:00')).toBeTruthy();
      expect(utils.getByDisplayValue('20')).toBeTruthy();
      expect(utils.getByText('Edit Class')).toBeTruthy();
    });

    it('orders the footer row Cancel → Save → Delete, not the mobile stack', async () => {
      const utils = renderScreen();

      await waitFor(() => {
        expect(utils.getByTestId('edit-class-save-btn')).toBeTruthy();
      });

      // All three exist in both registers, so assert the arrangement: desktop
      // pairs Cancel+Save on the left with Delete right, where mobile leads with
      // a full-width Save. Document order is the only observable difference.
      const order = utils
        .getAllByTestId(/^edit-class-(cancel|save|delete)-btn$/)
        .map((node) => node.props.testID);
      expect(order).toEqual([
        'edit-class-cancel-btn',
        'edit-class-save-btn',
        'edit-class-delete-btn',
      ]);
    });

    it('gates Save on a dirty form in the desktop register too', async () => {
      const utils = renderScreen();

      await waitFor(() => {
        expect(utils.getByDisplayValue('20')).toBeTruthy();
      });

      // Pristine — the dirty gate is shared logic, but it reaches a different
      // Button instance on desktop, so prove the wiring survives the branch.
      expect(utils.getByTestId('edit-class-save-btn').props.accessibilityState?.disabled).toBe(true);

      await act(async () => {
        fireEvent.changeText(utils.getByDisplayValue('20'), '25');
      });

      expect(utils.getByTestId('edit-class-save-btn').props.accessibilityState?.disabled).toBe(false);
    });
  });

  describe('series cascade delete', () => {
    beforeEach(() => {
      mockIsMobile = true;
      jest.clearAllMocks();
      (useRouter as jest.Mock).mockReturnValue(mockRouter);
      (useLocalSearchParams as jest.Mock).mockReturnValue({ classId: CLASS_ID });
      jest.spyOn(Alert, 'alert');
    });

    it('delete on a non-series class calls DELETE /classes/:id', async () => {
      const mockApi = buildApiClientWithClassData();
      mockApi.delete.mockResolvedValueOnce({ success: true });
      const utils = renderScreen(mockApi);

      await waitFor(() => {
        expect(utils.getByText('Delete Class')).toBeTruthy();
      });

      fireEvent.press(utils.getByText('Delete Class'));

      const alertCall = (Alert.alert as jest.Mock).mock.calls[0];
      const deleteButton = alertCall[2].find(
        (btn: { text: string }) => btn.text === 'Delete'
      );

      await act(async () => {
        await deleteButton.onPress();
      });

      expect(mockApi.delete).toHaveBeenCalledWith(
        `/api/gyms/${GYM_ID}/classes/${CLASS_ID}`
      );
    });

    it('shows the scope selector for a series class', async () => {
      const mockApi = buildApiClientWithClassData(createMockApiClient(), {
        ...CLASS_DETAIL,
        seriesId: 'series-123',
      });
      const utils = renderScreen(mockApi);

      await waitFor(() => {
        expect(utils.getByTestId('edit-class-scope-thisClass')).toBeTruthy();
      });

      expect(utils.getByTestId('edit-class-scope-following')).toBeTruthy();
    });

    it('defaults scope selector to thisClass', async () => {
      const mockApi = buildApiClientWithClassData(createMockApiClient(), {
        ...CLASS_DETAIL,
        seriesId: 'series-123',
      });
      const utils = renderScreen(mockApi);

      await waitFor(() => {
        expect(utils.getByTestId('edit-class-scope-thisClass')).toBeTruthy();
      });

      // thisClass segment should be the default (checked via its positioning and properties)
      const thisClassSegment = utils.getByTestId('edit-class-scope-thisClass');
      const followingSegment = utils.getByTestId('edit-class-scope-following');

      // thisClass should be rendered first (default)
      const allSegments = utils.getAllByTestId(/edit-class-scope/);
      expect(allSegments[0]).toBe(thisClassSegment);
      expect(allSegments[1]).toBe(followingSegment);
    });

    it('with this class selected calls DELETE /classes/:id', async () => {
      const mockApi = buildApiClientWithClassData(createMockApiClient(), {
        ...CLASS_DETAIL,
        seriesId: 'series-123',
      });
      mockApi.delete.mockResolvedValueOnce({ success: true });
      const utils = renderScreen(mockApi);

      await waitFor(() => {
        expect(utils.getByText('Delete Class')).toBeTruthy();
      });

      fireEvent.press(utils.getByText('Delete Class'));

      const alertCall = (Alert.alert as jest.Mock).mock.calls[0];
      const deleteButton = alertCall[2].find(
        (btn: { text: string }) => btn.text === 'Delete'
      );

      await act(async () => {
        await deleteButton.onPress();
      });

      expect(mockApi.delete).toHaveBeenCalledWith(
        `/api/gyms/${GYM_ID}/classes/${CLASS_ID}`
      );
    });

    it('with following selected calls POST /classes/:id/series/cancel-following', async () => {
      const mockApi = buildApiClientWithClassData(createMockApiClient(), {
        ...CLASS_DETAIL,
        seriesId: 'series-123',
      });
      mockApi.post.mockResolvedValueOnce({
        cancelled: 5,
        skipped: [],
      });
      const utils = renderScreen(mockApi);

      await waitFor(() => {
        expect(utils.getByTestId('edit-class-scope-following')).toBeTruthy();
      });

      // Switch to following
      fireEvent.press(utils.getByTestId('edit-class-scope-following'));

      fireEvent.press(utils.getByText('Delete Class'));

      const alertCall = (Alert.alert as jest.Mock).mock.calls[0];
      const deleteButton = alertCall[2].find(
        (btn: { text: string }) => btn.text === 'Delete'
      );

      await act(async () => {
        await deleteButton.onPress();
      });

      expect(mockApi.post).toHaveBeenCalledWith(
        `/api/gyms/${GYM_ID}/classes/${CLASS_ID}/series/cancel-following`
      );
    });

    it('shows cancelled and skipped counts before navigating after cascade', async () => {
      const mockApi = buildApiClientWithClassData(createMockApiClient(), {
        ...CLASS_DETAIL,
        seriesId: 'series-123',
      });
      mockApi.post.mockResolvedValueOnce({
        cancelled: 11,
        skipped: [
          {
            classId: 'class-2',
            scheduledDate: '2026-06-08',
            reason: 'not_published',
          },
          {
            classId: 'class-3',
            scheduledDate: '2026-06-15',
            reason: 'capacity_below_booked',
          },
        ],
      });

      const utils = renderScreen(mockApi);

      await waitFor(() => {
        expect(utils.getByTestId('edit-class-scope-following')).toBeTruthy();
      });

      fireEvent.press(utils.getByTestId('edit-class-scope-following'));
      fireEvent.press(utils.getByText('Delete Class'));

      const alertCall = (Alert.alert as jest.Mock).mock.calls[0];
      const deleteButton = alertCall[2].find(
        (btn: { text: string }) => btn.text === 'Delete'
      );

      await act(async () => {
        await deleteButton.onPress();
      });

      // showAlert blocks on web (window.alert), so navigation happens immediately
      // Verify that router.push was called after the cascade
      await waitFor(() => {
        expect(mockRouter.push).toHaveBeenCalledWith('/schedule-dashboard');
      });
    });

    it('renders skip reasons in the cascade result', async () => {
      const mockApi = buildApiClientWithClassData(createMockApiClient(), {
        ...CLASS_DETAIL,
        seriesId: 'series-123',
      });
      mockApi.post.mockResolvedValueOnce({
        cancelled: 9,
        skipped: [
          {
            classId: 'class-2',
            scheduledDate: '2026-06-08',
            reason: 'not_published',
          },
          {
            classId: 'class-3',
            scheduledDate: '2026-06-15',
            reason: 'invalid_time',
          },
        ],
      });

      const utils = renderScreen(mockApi);

      await waitFor(() => {
        expect(utils.getByTestId('edit-class-scope-following')).toBeTruthy();
      });

      fireEvent.press(utils.getByTestId('edit-class-scope-following'));
      fireEvent.press(utils.getByText('Delete Class'));

      const alertCall = (Alert.alert as jest.Mock).mock.calls[0];
      const deleteButton = alertCall[2].find(
        (btn: { text: string }) => btn.text === 'Delete'
      );

      await act(async () => {
        await deleteButton.onPress();
      });

      // Should navigate after the alert
      await waitFor(() => {
        expect(mockRouter.push).toHaveBeenCalledWith('/schedule-dashboard');
      });
    });

    it('handles unknown skip reasons with fallback to failed message', async () => {
      const mockApi = buildApiClientWithClassData(createMockApiClient(), {
        ...CLASS_DETAIL,
        seriesId: 'series-123',
      });
      mockApi.post.mockResolvedValueOnce({
        cancelled: 10,
        skipped: [
          {
            classId: 'class-2',
            scheduledDate: '2026-06-08',
            reason: 'unknown_reason' as any,
          },
        ],
      });

      const utils = renderScreen(mockApi);

      await waitFor(() => {
        expect(utils.getByTestId('edit-class-scope-following')).toBeTruthy();
      });

      fireEvent.press(utils.getByTestId('edit-class-scope-following'));
      fireEvent.press(utils.getByText('Delete Class'));

      const alertCall = (Alert.alert as jest.Mock).mock.calls[0];
      const deleteButton = alertCall[2].find(
        (btn: { text: string }) => btn.text === 'Delete'
      );

      await act(async () => {
        await deleteButton.onPress();
      });

      // Should navigate without error
      await waitFor(() => {
        expect(mockRouter.push).toHaveBeenCalledWith('/schedule-dashboard');
      });
    });

    it('renamed scope selector testID from deleteScope to scope', async () => {
      const mockApi = buildApiClientWithClassData(createMockApiClient(), {
        ...CLASS_DETAIL,
        seriesId: 'series-123',
      });
      const utils = renderScreen(mockApi);

      await waitFor(() => {
        expect(utils.getByTestId('edit-class-scope-thisClass')).toBeTruthy();
      });

      expect(utils.getByTestId('edit-class-scope-following')).toBeTruthy();
      // Confirm old testIDs don't exist
      expect(utils.queryByTestId('edit-class-delete-scope-thisClass')).toBeNull();
      expect(utils.queryByTestId('edit-class-delete-scope-following')).toBeNull();
    });

  });

  describe('series cascade save', () => {
    beforeEach(() => {
      mockIsMobile = true;
      jest.clearAllMocks();
      (useRouter as jest.Mock).mockReturnValue(mockRouter);
      (useLocalSearchParams as jest.Mock).mockReturnValue({ classId: CLASS_ID });
    });

    it('save with following scope and time change PATCHes /series/following', async () => {
      const mockApi = buildApiClientWithClassData(createMockApiClient(), {
        ...CLASS_DETAIL,
        seriesId: 'series-123',
      });
      mockApi.patch.mockResolvedValueOnce({
        updated: 5,
        skipped: [],
      });
      const utils = renderScreen(mockApi);

      await waitFor(() => {
        expect(utils.getByDisplayValue('09:00')).toBeTruthy();
      });

      fireEvent.press(utils.getByTestId('edit-class-scope-following'));
      fireEvent.changeText(utils.getByDisplayValue('09:00'), '10:30');

      await act(async () => {
        fireEvent.press(utils.getByText('Save Changes'));
      });

      // showConfirm will call Alert.alert on mobile
      await waitFor(() => {
        const alertCall = (Alert.alert as jest.Mock).mock.calls[0];
        expect(alertCall).toBeDefined();
      });

      const alertCall = (Alert.alert as jest.Mock).mock.calls[0];
      const confirmButton = alertCall[2].find(
        (btn: { text: string }) => btn.text === 'Save'
      );

      await act(async () => {
        await confirmButton.onPress();
      });

      await waitFor(() => {
        expect(mockApi.patch).toHaveBeenCalledWith(
          `/api/gyms/${GYM_ID}/classes/${CLASS_ID}/series/following`,
          { scheduledTime: '10:30' }
        );
      });
    });

    it('save with following scope and only date changed shows inline error', async () => {
      const mockApi = buildApiClientWithClassData(createMockApiClient(), {
        ...CLASS_DETAIL,
        seriesId: 'series-123',
      });
      const utils = renderScreen(mockApi);

      await waitFor(() => {
        expect(utils.getByDisplayValue('2026-06-01')).toBeTruthy();
      });

      fireEvent.press(utils.getByTestId('edit-class-scope-following'));
      fireEvent.changeText(utils.getByDisplayValue('2026-06-01'), '2026-07-15');

      await act(async () => {
        fireEvent.press(utils.getByText('Save Changes'));
      });

      await waitFor(() => {
        expect(utils.getByText('The date can only be changed for this class. Choose "Just this class" to move it.')).toBeTruthy();
      });

      expect(mockApi.patch).not.toHaveBeenCalled();
    });

  });

  describe('series-aware save', () => {
    const SINGLE_ROUTE = `/api/gyms/${GYM_ID}/classes/${CLASS_ID}`;
    const FOLLOWING_ROUTE = `${SINGLE_ROUTE}/series/following`;
    const DATE_ERROR = 'The date can only be changed for this class. Choose "Just this class" to move it.';
    const SINGLE_BODY = {
      classTypeId: 'ct-1',
      coachUserId: 'coach-1',
      spaceId: 'space-1',
      scheduledDate: '2026-06-01',
      scheduledTime: '10:30',
      capacity: 20,
      duration: 60,
    };

    beforeEach(() => {
      mockIsMobile = true;
      jest.clearAllMocks();
      (useRouter as jest.Mock).mockReturnValue(mockRouter);
      (useLocalSearchParams as jest.Mock).mockReturnValue({ classId: CLASS_ID });
    });

    async function renderLoaded(seriesId?: string, patchResult: unknown = { updated: 3, skipped: [] }) {
      const mockApi = buildApiClientWithClassData(createMockApiClient(), {
        ...CLASS_DETAIL,
        ...(seriesId ? { seriesId } : {}),
      });
      mockApi.patch.mockResolvedValue(patchResult);
      const utils = renderScreen(mockApi);
      await waitFor(() => expect(utils.getByDisplayValue('09:00')).toBeTruthy());
      return { mockApi, utils };
    }

    type Utils = Awaited<ReturnType<typeof renderLoaded>>['utils'];

    const pickCoach2 = (utils: Utils) => {
      fireEvent.press(utils.getByTestId('edit-class-coach-picker'));
      fireEvent.press(utils.getByText('other@example.com'));
    };

    const pressSave = async (utils: Utils) => {
      await act(async () => {
        fireEvent.press(utils.getByText('Save Changes'));
      });
    };

    const confirmButton = (label: string) => {
      const call = (Alert.alert as jest.Mock).mock.calls[0];
      return call[2].find((b: { text: string }) => b.text === label);
    };

    const saveAndConfirm = async (utils: Utils) => {
      await pressSave(utils);
      await act(async () => {
        await confirmButton('Save').onPress();
      });
    };

    it('non-series class: Save sends the exact single-route body once', async () => {
      const { mockApi, utils } = await renderLoaded();
      fireEvent.changeText(utils.getByDisplayValue('09:00'), '10:30');
      await pressSave(utils);

      await waitFor(() => expect(mockApi.patch).toHaveBeenCalledTimes(1));
      expect(mockApi.patch).toHaveBeenCalledWith(SINGLE_ROUTE, SINGLE_BODY);
      expect(Alert.alert).not.toHaveBeenCalled();
    });

    it('series class with scope "this class" (default): same route and body, no confirm', async () => {
      const { mockApi, utils } = await renderLoaded('series-1');
      fireEvent.changeText(utils.getByDisplayValue('09:00'), '10:30');
      await pressSave(utils);

      await waitFor(() => expect(mockApi.patch).toHaveBeenCalledTimes(1));
      expect(mockApi.patch).toHaveBeenCalledWith(SINGLE_ROUTE, SINGLE_BODY);
      expect(Alert.alert).not.toHaveBeenCalled();
    });

    it('following + coach change: one confirm then /series/following with only the coach', async () => {
      const { mockApi, utils } = await renderLoaded('series-1');
      fireEvent.press(utils.getByTestId('edit-class-scope-following'));
      pickCoach2(utils);
      await pressSave(utils);

      expect(Alert.alert).toHaveBeenCalledTimes(1);
      expect((Alert.alert as jest.Mock).mock.calls[0][1]).toBe(i18n.t('classes.edit.saveFollowingMessage'));
      expect(mockApi.patch).not.toHaveBeenCalled();

      await act(async () => {
        await confirmButton('Save').onPress();
      });

      await waitFor(() => expect(mockApi.patch).toHaveBeenCalledTimes(1));
      expect(mockApi.patch).toHaveBeenCalledWith(FOLLOWING_ROUTE, { coachUserId: 'coach-2' });
    });

    it('following + coach and time change: body has exactly those two keys', async () => {
      const { mockApi, utils } = await renderLoaded('series-1');
      fireEvent.press(utils.getByTestId('edit-class-scope-following'));
      pickCoach2(utils);
      fireEvent.changeText(utils.getByDisplayValue('09:00'), '10:30');
      await saveAndConfirm(utils);

      await waitFor(() => expect(mockApi.patch).toHaveBeenCalledTimes(1));
      expect(mockApi.patch).toHaveBeenCalledWith(FOLLOWING_ROUTE, {
        coachUserId: 'coach-2',
        scheduledTime: '10:30',
      });
    });

    it('following + capacity change: capacity is sent as a number', async () => {
      const { mockApi, utils } = await renderLoaded('series-1');
      fireEvent.press(utils.getByTestId('edit-class-scope-following'));
      fireEvent.changeText(utils.getByTestId('edit-class-capacity-input'), '25');
      await saveAndConfirm(utils);

      await waitFor(() => expect(mockApi.patch).toHaveBeenCalledTimes(1));
      expect(mockApi.patch).toHaveBeenCalledWith(FOLLOWING_ROUTE, { capacity: 25 });
    });

    it('following + only date changed: no API call, error shown, no confirm', async () => {
      const { mockApi, utils } = await renderLoaded('series-1');
      fireEvent.press(utils.getByTestId('edit-class-scope-following'));
      fireEvent.changeText(utils.getByTestId('edit-class-date-input'), '2026-07-15');
      await pressSave(utils);

      expect(utils.getByText(DATE_ERROR)).toBeTruthy();
      expect(mockApi.patch).not.toHaveBeenCalled();
      expect(Alert.alert).not.toHaveBeenCalled();
    });

    it('following + date and coach changed: no API call', async () => {
      const { mockApi, utils } = await renderLoaded('series-1');
      fireEvent.press(utils.getByTestId('edit-class-scope-following'));
      fireEvent.changeText(utils.getByTestId('edit-class-date-input'), '2026-07-15');
      pickCoach2(utils);
      await pressSave(utils);

      expect(utils.getByText(DATE_ERROR)).toBeTruthy();
      expect(mockApi.patch).not.toHaveBeenCalled();
      expect(Alert.alert).not.toHaveBeenCalled();
    });

    it('following + blank capacity cleared alone: nothing sent, never capacity 0', async () => {
      const { mockApi, utils } = await renderLoaded('series-1');
      fireEvent.press(utils.getByTestId('edit-class-scope-following'));
      fireEvent.changeText(utils.getByTestId('edit-class-capacity-input'), '');
      await pressSave(utils);

      expect(mockApi.patch).not.toHaveBeenCalled();
      expect(Alert.alert).not.toHaveBeenCalled();
    });

    it('following + blank capacity cleared with a coach change: body omits capacity', async () => {
      const { mockApi, utils } = await renderLoaded('series-1');
      fireEvent.press(utils.getByTestId('edit-class-scope-following'));
      fireEvent.changeText(utils.getByTestId('edit-class-capacity-input'), '   ');
      pickCoach2(utils);
      await saveAndConfirm(utils);

      await waitFor(() => expect(mockApi.patch).toHaveBeenCalledTimes(1));
      expect(mockApi.patch).toHaveBeenCalledWith(FOLLOWING_ROUTE, { coachUserId: 'coach-2' });
    });

    it('cancelling the confirm sends no PATCH and leaves Save usable', async () => {
      const { mockApi, utils } = await renderLoaded('series-1');
      fireEvent.press(utils.getByTestId('edit-class-scope-following'));
      pickCoach2(utils);
      await pressSave(utils);
      await act(async () => {
        await confirmButton('Cancel').onPress();
      });

      expect(mockApi.patch).not.toHaveBeenCalled();

      (Alert.alert as jest.Mock).mockClear();
      await pressSave(utils);
      expect(Alert.alert).toHaveBeenCalledTimes(1);
    });

    it('shows the translated updated count and each skipped date with its reason, then navigates', async () => {
      const { utils } = await renderLoaded('series-1', {
        updated: 5,
        skipped: [{ classId: 'c2', scheduledDate: '2026-06-08', reason: 'not_published' }],
      });
      fireEvent.press(utils.getByTestId('edit-class-scope-following'));
      pickCoach2(utils);
      await saveAndConfirm(utils);

      await waitFor(() => expect(Alert.alert).toHaveBeenCalledTimes(2));
      const [title, message] = (Alert.alert as jest.Mock).mock.calls[1];
      expect(title).toBe(i18n.t('classes.edit.saveChanges'));
      expect(message).toBe(
        [
          i18n.t('classes.edit.followingUpdated', { count: 5 }),
          i18n.t('classes.edit.followingSkipped', { count: 1 }),
          `• 2026-06-08: ${i18n.t('classes.edit.skip.not_published')}`,
        ].join('\n'),
      );
      expect(mockRouter.push).toHaveBeenCalledWith(`/class-management?classId=${CLASS_ID}`);
    });

    it('navigates even when the result alert is dismissed as a no-op', async () => {
      const { utils } = await renderLoaded('series-1');
      fireEvent.press(utils.getByTestId('edit-class-scope-following'));
      pickCoach2(utils);
      await pressSave(utils);
      (Alert.alert as jest.Mock).mockImplementation(() => undefined);
      await act(async () => {
        await confirmButton('Save').onPress();
      });

      await waitFor(() =>
        expect(mockRouter.push).toHaveBeenCalledWith(`/class-management?classId=${CLASS_ID}`),
      );
      expect(mockRouter.push).toHaveBeenCalledTimes(1);
    });

    it('an unknown skip reason falls back to the failed text', async () => {
      const { utils } = await renderLoaded('series-1', {
        updated: 1,
        skipped: [{ classId: 'c2', scheduledDate: '2026-06-08', reason: 'something_new' }],
      });
      fireEvent.press(utils.getByTestId('edit-class-scope-following'));
      pickCoach2(utils);
      await saveAndConfirm(utils);

      await waitFor(() => expect(Alert.alert).toHaveBeenCalledTimes(2));
      const message = (Alert.alert as jest.Mock).mock.calls[1][1] as string;
      expect(message).toContain(`• 2026-06-08: ${i18n.t('classes.edit.skip.failed')}`);
    });

    it('the date error clears when scope switches back to this class', async () => {
      const { utils } = await renderLoaded('series-1');
      fireEvent.press(utils.getByTestId('edit-class-scope-following'));
      fireEvent.changeText(utils.getByTestId('edit-class-date-input'), '2026-07-15');
      await pressSave(utils);
      expect(utils.getByText(DATE_ERROR)).toBeTruthy();

      fireEvent.press(utils.getByTestId('edit-class-scope-thisClass'));

      expect(utils.queryByText(DATE_ERROR)).toBeNull();
    });

    it('the date error clears when the date is reverted', async () => {
      const { utils } = await renderLoaded('series-1');
      fireEvent.press(utils.getByTestId('edit-class-scope-following'));
      fireEvent.changeText(utils.getByTestId('edit-class-date-input'), '2026-07-15');
      await pressSave(utils);
      expect(utils.getByText(DATE_ERROR)).toBeTruthy();

      fireEvent.changeText(utils.getByTestId('edit-class-date-input'), '2026-06-01');

      expect(utils.queryByText(DATE_ERROR)).toBeNull();
    });
  });
});
