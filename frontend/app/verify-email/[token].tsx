import React, { useContext, useEffect, useRef, useState } from 'react';
import { useTranslation } from 'react-i18next';
import { ActivityIndicator, ScrollView, View } from 'react-native';
import { useLocalSearchParams, useRouter } from 'expo-router';
import { AuthContext } from '@/context/AuthContext';
import { createApiClient } from '@/utils/api-client';
import { routeForRole } from '@/utils/routeForRole';
import { Ink, Status } from '@/constants/design';
import { Text, Icon, Button } from '@/components/cleanink';
import { styles } from '@/screen-styles/reset-password.styles';

type Phase = 'verifying' | 'invalid';

/**
 * Landing page of the emailed verification link. The token is spent by a POST
 * from here, not by a GET from the link itself, so a mail scanner that
 * prefetches the URL cannot use it up. Success signs the user in (the backend
 * returns a JWT), as the reset-password screen does.
 */
export default function VerifyEmailScreen() {
  const router = useRouter();
  const auth = useContext(AuthContext);
  const { t } = useTranslation();
  const { token } = useLocalSearchParams<{ token: string }>();

  const [phase, setPhase] = useState<Phase>('verifying');
  // The token is single-use: a strict-mode double mount must not spend it twice.
  const started = useRef(false);

  useEffect(() => {
    if (started.current) return;
    started.current = true;

    async function verify() {
      try {
        const client = createApiClient({});
        const response = await client.post<{ accessToken: string }>(
          '/api/auth/verify-email',
          { token },
        );
        await auth?.login(response.accessToken);
        routeForRole(router, getRoleFromToken(response.accessToken));
      } catch {
        // Unknown, expired and spent links are indistinguishable by design, and a
        // network error leaves the same way out: log in, where resend lives.
        setPhase('invalid');
      }
    }
    void verify();
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, []);

  if (phase === 'verifying') {
    return (
      <View style={styles.root}>
        <View style={styles.loadingContainer}>
          <ActivityIndicator size="large" color={Ink.strong} />
          <Text size="body" tone={Ink.muted}>
            {t('auth.verify.verifying')}
          </Text>
        </View>
      </View>
    );
  }

  return (
    <View style={styles.root}>
      <ScrollView contentContainerStyle={styles.scroll} showsVerticalScrollIndicator={false}>
        <View style={styles.brand}>
          <View style={styles.appIcon}>
            <Icon name="gym" size={26} tone={Ink.inverse} />
          </View>
          <Text size="screen" weight="bold" tracking="snug" style={styles.appName}>
            BoxOps
          </Text>
          <Text size="body" tone={Ink.muted} style={styles.tagline}>
            {t('auth.verify.invalidTitle')}
          </Text>
        </View>

        <View style={styles.card}>
          <View style={styles.invalidBody}>
            <View style={styles.invalidIcon}>
              <Icon name="info" size={24} tone={Ink.faint} />
            </View>
            <Text
              testID="verify-invalid-message"
              size="body"
              tone={Status.danger}
              style={styles.invalidMessage}>
              {t('auth.verify.invalid')}
            </Text>
          </View>

          {/* The one accent in this phase: the only way forward. */}
          <Button
            testID="verify-go-to-login"
            label={t('auth.verify.requestNew')}
            variant="primary"
            onPress={() => router.replace('/login' as never)}
          />
        </View>
      </ScrollView>
    </View>
  );
}

// Copied from login.tsx / reset-password, as that screen does: a private helper there.
function getRoleFromToken(token: string): string | null {
  try {
    const base64 = token.split('.')[1];
    const padded = base64.replace(/-/g, '+').replace(/_/g, '/');
    const payload = JSON.parse(atob(padded)) as Record<string, unknown>;
    return typeof payload.role === 'string' ? payload.role : null;
  } catch {
    return null;
  }
}
