import React, { useContext, useState } from 'react';
import { useTranslation } from 'react-i18next';
import {
  ScrollView,
  TextInput,
  TouchableOpacity,
  View,
} from 'react-native';
import { useLocalSearchParams, useRouter } from 'expo-router';
import { AuthContext } from '@/context/AuthContext';
import { useKeyboardAwareScroll } from '@/hooks/useKeyboardAwareScroll';
import { ApiError, createApiClient } from '@/utils/api-client';
import { detectDeviceLocale } from '@/i18n/locales';
import { Ink, Status } from '@/constants/design';
import { Text, Icon, Button, PasswordField } from '@/components/cleanink';
import { styles } from '@/screen-styles/register.styles';

// ─── Types ────────────────────────────────────────────────────────────────────

interface RegisterResponse {
  accessToken: string;
}

// ─── Screen ───────────────────────────────────────────────────────────────────

export default function RegisterScreen() {
  const router = useRouter();
  const auth = useContext(AuthContext);
  const { t } = useTranslation();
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
      const response = await client.post<RegisterResponse>('/api/auth/register', {
        name,
        email,
        password,
        locale: detectDeviceLocale(),
      });

      await auth?.login(response.accessToken);

      if (fromInvite) {
        router.replace(`/invite/${inviteToken}` as never);
      } else {
        router.replace('/no-gym' as never);
      }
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

