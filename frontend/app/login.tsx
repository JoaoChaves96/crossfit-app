import React, { useContext, useEffect, useState } from 'react';
import { useTranslation } from 'react-i18next';
import {
  ScrollView,
  TextInput,
  TouchableOpacity,
  View,
} from 'react-native';
import { useLocalSearchParams, useRouter } from 'expo-router';
import { AuthContext } from '@/context/AuthContext';
import { GymContext } from '@/context/GymContext';
import { useKeyboardAwareScroll } from '@/hooks/useKeyboardAwareScroll';
import { createApiClient, ApiError } from '@/utils/api-client';
import { routeForRole } from '@/utils/routeForRole';
import { finishLogin } from '@/utils/finishLogin';
import { Ink, Space, Status } from '@/constants/design';
import { Text, Icon, Button, PasswordField } from '@/components/cleanink';
import { ResendVerification } from '@/components/auth/ResendVerification';
import { GoogleButton } from '@/components/auth/GoogleButton';
import { styles } from '@/screen-styles/login.styles';

// ─── Local type for login response (not in Swagger schema) ────────────────────

interface LoginResponse {
  accessToken: string;
}

// ─── Screen ───────────────────────────────────────────────────────────────────

export default function LoginScreen() {
  const router = useRouter();
  const auth = useContext(AuthContext);
  const gym = useContext(GymContext);
  const { t } = useTranslation();
  // Arriving from an invite link: prefill the invited address and, once logged
  // in, go back to the invite page to join instead of to the role's home.
  const params = useLocalSearchParams<{ inviteToken?: string; email?: string }>();
  const inviteToken = typeof params.inviteToken === 'string' && params.inviteToken ? params.inviteToken : null;
  const afterLogin = inviteToken ? `/invite/${inviteToken}` : null;

  const [email, setEmail] = useState(typeof params.email === 'string' ? params.email : '');
  const [password, setPassword] = useState('');
  const [isLoading, setIsLoading] = useState(false);
  const [error, setError] = useState<string | null>(null);
  const [notVerified, setNotVerified] = useState(false);

  // Keep the focused field above the on-screen keyboard (mobile only).
  const kb = useKeyboardAwareScroll();

  // If the user is already authenticated (a valid token was restored from
  // storage on app start), skip the login form and send them to their home
  // screen. Wait for AuthContext to finish loading so we don't redirect on a
  // stale null user.
  useEffect(() => {
    if (!auth || auth.isLoading) return;
    if (auth.isAuthenticated && auth.user) {
      if (afterLogin) router.replace(afterLogin as never);
      else routeForRole(router, auth.user.role);
    }
  }, [auth, router, afterLogin]);

  async function handleSubmit() {
    if (!auth || !gym || isLoading) return;

    if (!email.trim() || !password) {
      setError(t('auth.login.missingFields'));
      return;
    }

    setError(null);
    setNotVerified(false);
    setIsLoading(true);

    try {
      const client = createApiClient({});
      const response = await client.post<LoginResponse>('/api/auth/login', {
        email,
        password,
      });

      await finishLogin({ token: response.accessToken, auth, gym, router, route: !afterLogin });
      if (afterLogin) router.replace(afterLogin as never);
    } catch (err) {
      if (err instanceof ApiError && err.status === 401) {
        setError(t('auth.login.wrongCredentials'));
      } else if (
        err instanceof ApiError &&
        err.status === 403 &&
        err.detail.includes('EMAIL_NOT_VERIFIED')
      ) {
        setNotVerified(true);
      } else if (err instanceof ApiError) {
        // The api-client already maps network failure, 429 and 5xx to user copy.
        setError(err.message);
      } else {
        setError(t('errors.generic'));
      }
    } finally {
      setIsLoading(false);
    }
  }

  return (
    <View style={styles.root}>
      <ScrollView
        ref={kb.scrollRef}
        contentContainerStyle={[styles.scroll, kb.contentInsetStyle]}
        showsVerticalScrollIndicator={false}
        {...kb.scrollViewProps}>

        {/* Brand */}
        <View style={styles.brand}>
          <View style={styles.appIcon}>
            <Icon name="gym" size={26} tone={Ink.inverse} />
          </View>
          <Text size="screen" weight="bold" tracking="snug" style={styles.appName}>
            BoxOps
          </Text>
          <Text size="body" tone={Ink.muted} style={styles.tagline}>
            {t('auth.login.tagline')}
          </Text>
        </View>

        {/* Form Card */}
        <View style={styles.card}>

          {/* Email field */}
          <View style={styles.field}>
            <Text size="meta" weight="semibold">{t('common.email')}</Text>
            <TextInput
              testID="login-email-input"
              onFocus={kb.onInputFocus}
              onBlur={kb.onInputBlur}
              style={styles.input}
              placeholder={t('auth.emailPlaceholder')}
              placeholderTextColor={Ink.faint}
              value={email}
              onChangeText={(text) => {
                setEmail(text);
                if (error) setError(null);
              }}
              keyboardType="email-address"
              autoCapitalize="none"
              autoCorrect={false}
              editable={!isLoading}
            />
          </View>

          {/* Password field */}
          <PasswordField
            testID="login-password-input"
            label={t('common.password')}
            value={password}
            onChangeText={(text) => {
              setPassword(text);
              if (error) setError(null);
            }}
            editable={!isLoading}
            onFocus={kb.onInputFocus}
            onBlur={kb.onInputBlur}
            returnKeyType="done"
            onSubmitEditing={handleSubmit}
          />

          {/* Inline error */}
          {error !== null ? (
            <Text size="meta" tone={Status.danger} style={styles.errorText}>{error}</Text>
          ) : null}

          {/* Correct password, unverified address: say so and offer the link again. */}
          {notVerified ? (
            <View style={{ gap: Space.sm }}>
              <Text testID="login-not-verified" size="meta" tone={Ink.muted}>
                {t('auth.login.notVerified')}
              </Text>
              <ResendVerification email={email.trim()} />
            </View>
          ) : null}

          {/* Submit button */}
          <Button
            testID="login-submit-btn"
            label={t('auth.login.submit')}
            variant="primary"
            onPress={handleSubmit}
            loading={isLoading}
          />

          {/* Quiet, not accented: the Log In button owns the one accent on this
              view (One Accent Rule). */}
          <TouchableOpacity
            testID="login-forgot-link"
            onPress={() => router.push('/forgot-password' as never)}>
            <Text size="meta" tone={Ink.muted} style={styles.forgotLink}>
              {t('auth.login.forgotLink')}
            </Text>
          </TouchableOpacity>
        </View>

        {/* Google draws its own button; it renders nothing without a client id. */}
        <GoogleButton
          onToken={async (token) => {
            if (!auth || !gym) return;
            await finishLogin({ token, auth, gym, router, route: !afterLogin });
            if (afterLogin) router.replace(afterLogin as never);
          }}
          onError={setError}
        />

        {/* Footer */}
        <View style={styles.footer}>
          <Text size="body" tone={Ink.muted}>{t('auth.login.noAccount')}</Text>
          <TouchableOpacity testID="login-register-link" onPress={() => router.push('/register' as never)}>
            <Text size="body" weight="semibold">{t('auth.login.signUp')}</Text>
          </TouchableOpacity>
        </View>

      </ScrollView>
    </View>
  );
}
