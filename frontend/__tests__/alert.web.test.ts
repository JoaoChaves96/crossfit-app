/**
 * @jest-environment jsdom
 *
 * utils/alert.ts reads `Platform.OS` once, at import time, and the default jest
 * project is native, so its web branch was never executed by any suite. That is
 * how react-native-web's no-op Alert (a silent dead confirm) went unnoticed.
 * This suite pins the web register and imports the module fresh under it.
 */

type AlertModule = typeof import('@/utils/alert');

const nativeAlert = jest.fn();

function loadWebAlert(): AlertModule {
  let mod!: AlertModule;
  jest.isolateModules(() => {
    jest.doMock('react-native', () => ({
      Platform: { OS: 'web' },
      Alert: { alert: nativeAlert },
    }));
    mod = require('@/utils/alert');
  });
  return mod;
}

describe('utils/alert on web', () => {
  let alertSpy: jest.SpyInstance;
  let confirmSpy: jest.SpyInstance;
  let alerts: AlertModule;

  beforeEach(() => {
    nativeAlert.mockClear();
    alertSpy = jest.spyOn(window, 'alert').mockImplementation(() => {});
    confirmSpy = jest.spyOn(window, 'confirm');
    alerts = loadWebAlert();
  });

  afterEach(() => {
    jest.restoreAllMocks();
  });

  it('showAlert and showError use window.alert, never the native Alert', () => {
    alerts.showAlert('Title', 'Body');
    alerts.showError('Oops', 'Failed');

    expect(alertSpy).toHaveBeenNthCalledWith(1, 'Title\n\nBody');
    expect(alertSpy).toHaveBeenNthCalledWith(2, 'Oops\n\nFailed');
    expect(nativeAlert).not.toHaveBeenCalled();
  });

  describe('showConfirm', () => {
    const buttons = () => {
      const onCancel = jest.fn();
      const onConfirm = jest.fn();
      return {
        onCancel,
        onConfirm,
        list: [
          { text: 'Cancel', style: 'cancel' as const, onPress: onCancel },
          { text: 'Delete', style: 'destructive' as const, onPress: onConfirm },
        ],
      };
    };

    it('runs the confirm button when the user accepts', () => {
      confirmSpy.mockReturnValue(true);
      const { onCancel, onConfirm, list } = buttons();

      alerts.showConfirm('Delete?', 'Gone for good', list);

      expect(confirmSpy).toHaveBeenCalledWith('Delete?\n\nGone for good');
      expect(onConfirm).toHaveBeenCalledTimes(1);
      expect(onCancel).not.toHaveBeenCalled();
      expect(nativeAlert).not.toHaveBeenCalled();
    });

    it('runs the cancel button when the user declines', () => {
      confirmSpy.mockReturnValue(false);
      const { onCancel, onConfirm, list } = buttons();

      alerts.showConfirm('Delete?', 'Gone for good', list);

      expect(onCancel).toHaveBeenCalledTimes(1);
      expect(onConfirm).not.toHaveBeenCalled();
    });

    it('falls back to window.alert when there is no confirm button', () => {
      const onCancel = jest.fn();

      alerts.showConfirm('Heads up', 'Nothing to confirm', [
        { text: 'Cancel', style: 'cancel', onPress: onCancel },
      ]);

      expect(confirmSpy).not.toHaveBeenCalled();
      expect(alertSpy).toHaveBeenCalledWith('Heads up\n\nNothing to confirm');
    });
  });

  it('confirm() resolves with the window.confirm answer', async () => {
    confirmSpy.mockReturnValueOnce(true).mockReturnValueOnce(false);

    await expect(alerts.confirm('A', 'B')).resolves.toBe(true);
    await expect(alerts.confirm('A', 'B')).resolves.toBe(false);
    expect(nativeAlert).not.toHaveBeenCalled();
  });
});
