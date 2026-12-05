import { renderHook } from '@testing-library/react-native';
import { useRefreshEvery } from '@/hooks/useRefreshEvery';

describe('useRefreshEvery', () => {
  beforeEach(() => jest.useFakeTimers());
  afterEach(() => jest.useRealTimers());

  it('calls refresh once per interval and stops on unmount', () => {
    // Arrange
    const refresh = jest.fn();
    const { unmount } = renderHook(() => useRefreshEvery(refresh, 60_000));

    // Act
    jest.advanceTimersByTime(120_000);
    unmount();
    jest.advanceTimersByTime(120_000);

    // Assert
    expect(refresh).toHaveBeenCalledTimes(2);
  });
});
