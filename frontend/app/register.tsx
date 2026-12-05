import React, { useContext, useState } from 'react';
import { useTranslation } from 'react-i18next';
import {
  ScrollView,
  TextInput,
  TouchableOpacity,
  View,
} from 'react-native';
import { useLocalSearchParams, useRouter } from 'expo-router';
import { useKeyboardAwareScroll } from '@/hooks/useKeyboardAwareScroll';
import { ApiError, createApiClient } from '@/utils/api-client';
import { detectDeviceLocale } from '@/i18n/locales';
import { Ink, Status } from '@/constants/design';
import { Text, Icon, Button, PasswordField } from '@/components/cleanink';
import { ResendVerification } from '@/components/auth/ResendVerification';
import { GoogleButton } from '@/components/auth/GoogleButton';
import { finishLogin } from '@/utils/finishLogin';
import { AuthContext } from '@/context/AuthContext';
import { GymContext } from '@/context/GymContext';
import { styles } from '@/screen-styles/register.styles';

// ─── Screen ───────────────────────────────────────────────────────────────────

export default function RegisterScreen() {
  const router = useRouter();
  const { t } = useTranslation();
  const auth = useContext(AuthContext);
  const gym = useContext(GymContext);
  const { email: emailParam, inviteToken } = useLocalSearchParams<{
    email?: string;
    inviteToken?: string;
  }>();

  const prefillEmail = emailParam ?? '';
  const fromInvite = typeof inviteToken === 'string' && inviteToken.length > 0;

  const [name, setName] = useState('');
  const [email, setEmail] = useState(prefillEmail);
  const [password, setPassword] = useState('');
  const [error, setError] = useState<string | null>(null);
  const [isLoading, setIsLoading] = useState(false);
  // Set once the account exists: registering no longer signs anyone in, the
  // address must be verified first.
  const [registeredEmail, setRegisteredEmail] = useState<string | null>(null);

  // Keep the focused field above the on-screen keyboard (mobile only).
  const kb = useKeyboardAwareScroll();

  const handleRegister = async () => {
    if (isLoading) return;
    if (!name.trim() || !email.trim() || !password) {
      setError(t('auth.register.missingFields'));
      return;
    }
    setError(null);
    setIsLoading(true);

    try {
      const client = createApiClient({});
      await client.post('/api/auth/register', {
        name,
        email,
        password,
        locale: detectDeviceLocale(),
      });
      setRegisteredEmail(email.trim());
    } catch (err) {
      const status = err instanceof ApiError ? err.status : (err as { status?: number }).status;
      if (status === 409) {
        setError(t('auth.register.emailTaken'));
      } else if (status === 400) {
        setError(t('auth.register.badRequest'));
      } else if (err instanceof ApiError) {
        setError(err.message);
      } else {
        setError(t('errors.generic'));
      }
    } finally {
      setIsLoading(false);
    }
  };

  return (
    <View style={styles.screen}>
      <ScrollView
        ref={kb.scrollRef}
        contentContainerStyle={[styles.scrollContent, kb.contentInsetStyle]}
        {...kb.scrollViewProps}>
        {/* Status Bar placeholder */}
        <View style={styles.statusBar} />

        {/* Content */}
        <View style={styles.content}>
          {/* Brand */}
          <View style={styles.brand}>
            <View style={styles.appIcon}>
              <Icon name="gym" size={26} tone={Ink.inverse} />
            </View>
            <Text size="screen" weight="bold" tracking="snug" style={styles.brandName}>
              BoxOps
            </Text>
            <Text size="body" tone={Ink.muted} style={styles.brandTagline}>
              {t('auth.register.tagline')}
            </Text>
          </View>

          {registeredEmail !== null ? (
            <View style={styles.formCard}>
              <View style={styles.sentBody}>
                <View style={styles.sentIcon}>
                  <Icon name="mail" size={24} tone={Ink.faint} />
                </View>
                <Text size="title" weight="semibold">
                  {t('auth.register.checkInboxTitle')}
                </Text>
                <Text
                  testID="register-check-inbox"
                  size="body"
                  tone={Ink.muted}
                  style={styles.sentMessage}>
                  {t('auth.register.checkInboxBody', { email: registeredEmail })}
                </Text>
                <ResendVerification email={registeredEmail} />
              </View>
            </View>
          ) : (
            <>
          {/* Form Card */}
          <View style={styles.formCard}>
            {/* Name Field */}
            <View style={styles.field}>
              <Text size="meta" weight="semibold">{t('common.name')}</Text>
              <TextInput
                testID="register-name-input"
                onFocus={kb.onInputFocus}
                onBlur={kb.onInputBlur}
                style={styles.input}
                placeholder={t('auth.register.namePlaceholder')}
                placeholderTextColor={Ink.faint}
                value={name}
                onChangeText={setName}
                autoCapitalize="words"
                autoCorrect={false}
                returnKeyType="next"
              />
            </View>

            {/* Email Field */}
            <View style={styles.field}>
              <Text size="meta" weight="semibold">{t('common.email')}</Text>
              <TextInput
                testID="register-email-input"
                onFocus={kb.onInputFocus}
                onBlur={kb.onInputBlur}
                style={[styles.input, fromInvite && styles.inputReadOnly]}
                placeholder={t('auth.emailPlaceholder')}
                placeholderTextColor={Ink.faint}
                value={email}
                onChangeText={fromInvite ? undefined : setEmail}
                editable={!fromInvite}
                keyboardType="email-address"
                autoCapitalize="none"
                autoCorrect={false}
                returnKeyType="next"
              />
            </View>

            {/* Password Field */}
            <PasswordField
              testID="register-password-input"
              label={t('common.password')}
              value={password}
              onChangeText={setPassword}
              onFocus={kb.onInputFocus}
              onBlur={kb.onInputBlur}
              returnKeyType="done"
              onSubmitEditing={handleRegister}
            />

            {/* Inline error */}
            {error !== null ? (
              <Text size="meta" tone={Status.danger} style={styles.errorText}>{error}</Text>
            ) : null}

            {/* Submit Button */}
            <Button
              testID="register-submit-btn"
              label={t('auth.register.submit')}
              variant="primary"
              onPress={handleRegister}
              loading={isLoading}
            />
          </View>
            </>
          )}

          {/* Google draws its own button; it renders nothing without a client id.
              An invitee who signs in this way goes back to the invite to accept it. */}
          {registeredEmail === null ? (
            <GoogleButton
              onToken={async (token) => {
                if (!auth || !gym) return;
                await finishLogin({ token, auth, gym, router, route: !fromInvite });
                if (fromInvite) router.replace(`/invite/${inviteToken}` as never);
              }}
              onError={setError}
            />
          ) : null}

          {/* Footer */}
          <View style={styles.footer}>
            <Text size="body" tone={Ink.muted}>{t('auth.register.haveAccount')}</Text>
            <TouchableOpacity onPress={() => router.replace('/login' as never)}>
              <Text size="body" weight="semibold">{t('auth.register.logIn')}</Text>
            </TouchableOpacity>
          </View>
        </View>
      </ScrollView>
    </View>
  );
}

