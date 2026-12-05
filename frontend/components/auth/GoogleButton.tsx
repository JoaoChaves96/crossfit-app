import React, { useEffect, useRef } from 'react';
import { Platform, View } from 'react-native';
import { useTranslation } from 'react-i18next';
import { ApiError, createApiClient } from '@/utils/api-client';
import { detectDeviceLocale } from '@/i18n/locales';
import { Ink, Line, Space } from '@/constants/design';
import { Text } from '@/components/cleanink';

interface GoogleId {
  initialize: (config: {
    client_id: string;
    callback: (response: { credential: string }) => void;
  }) => void;
  renderButton: (el: unknown, options: Record<string, unknown>) => void;
}
type GoogleWindow = { google?: { accounts?: { id?: GoogleId } } };

const SCRIPT_SRC = 'https://accounts.google.com/gsi/client';
let scriptPromise: Promise<GoogleId> | null = null;

function googleId(): GoogleId | undefined {
  return (globalThis as unknown as { window?: GoogleWindow }).window?.google?.accounts?.id;
}

/** Loads Google's sign-in script once; resolves with its `accounts.id` API. */
function loadGoogle(): Promise<GoogleId> {
  const ready = googleId();
  if (ready) return Promise.resolve(ready);
  scriptPromise ??= new Promise<GoogleId>((resolve, reject) => {
    const script = document.createElement('script');
    script.src = SCRIPT_SRC;
    script.async = true;
    script.onload = () => {
      const id = googleId();
      if (id) resolve(id);
      else reject(new Error('Google sign-in did not load'));
    };
    script.onerror = () => {
      scriptPromise = null; // allow a retry after a network failure
      reject(new Error('Google sign-in did not load'));
    };
    document.head.appendChild(script);
  });
  return scriptPromise;
}

interface Props {
  /** Called with our own access token once Google's credential is accepted. */
  onToken: (accessToken: string) => Promise<void> | void;
  /** Called with user-facing copy when Google or our API refuses. */
  onError: (message: string) => void;
}

/**
 * "Continue with Google". Web only, and only when EXPO_PUBLIC_GOOGLE_CLIENT_ID
 * is set: anywhere else it renders nothing, so no environment shows a button
 * that cannot work. Google draws the button itself (and localises its text).
 */
export function GoogleButton(props: Props) {
  const clientId = process.env.EXPO_PUBLIC_GOOGLE_CLIENT_ID;
  if (Platform.OS !== 'web' || !clientId) return null;
  return <GoogleButtonWeb clientId={clientId} {...props} />;
}

function GoogleButtonWeb({ clientId, onToken, onError }: Props & { clientId: string }) {
  const { t } = useTranslation();
  const container = useRef<View>(null);
  // Google keeps the first callback it was given; read the latest props through
  // a ref so a re-render never leaves it calling stale handlers.
  const latest = useRef({ onToken, onError, t });
  latest.current = { onToken, onError, t };

  useEffect(() => {
    let cancelled = false;

    async function handleCredential(response: { credential: string }) {
      const { onToken, onError, t } = latest.current;
      try {
        const result = await createApiClient({}).post<{ accessToken: string }>(
          '/api/auth/social',
          { provider: 'google', idToken: response.credential, locale: detectDeviceLocale() },
        );
        await onToken(result.accessToken);
      } catch (err) {
        if (err instanceof ApiError && err.status === 401) onError(t('auth.social.error'));
        else if (err instanceof ApiError && err.status === 409) onError(t('auth.social.conflict'));
        else onError(t('errors.generic'));
      }
    }

    loadGoogle()
      .then((id) => {
        if (cancelled) return;
        id.initialize({ client_id: clientId, callback: handleCredential });
        id.renderButton(container.current, {
          type: 'standard',
          theme: 'outline',
          size: 'large',
          text: 'continue_with',
          width: 320,
        });
      })
      .catch(() => {
        if (!cancelled) latest.current.onError(latest.current.t('auth.social.error'));
      });

    return () => {
      cancelled = true;
    };
  }, [clientId]);

  return (
    <View style={{ gap: Space.lg, paddingTop: Space.lg }}>
      <View style={{ flexDirection: 'row', alignItems: 'center', gap: Space.md }}>
        <View style={{ flex: 1, height: 1, backgroundColor: Line.hairline }} />
        <Text size="meta" tone={Ink.muted}>
          {t('auth.social.or')}
        </Text>
        <View style={{ flex: 1, height: 1, backgroundColor: Line.hairline }} />
      </View>
      <View ref={container} testID="google-signin" style={{ alignItems: 'center' }} />
    </View>
  );
}
