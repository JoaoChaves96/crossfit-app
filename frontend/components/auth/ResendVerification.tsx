import React, { useState } from 'react';
import { View } from 'react-native';
import { useTranslation } from 'react-i18next';
import { createApiClient } from '@/utils/api-client';
import { Ink, Space } from '@/constants/design';
import { Text, Button } from '@/components/cleanink';

/**
 * "Resend the verification email". Shared by register (after sign-up) and login
 * (after a 403 EMAIL_NOT_VERIFIED). The backend answers identically for every
 * address, so a failure is swallowed — the user's recovery is to press again —
 * and the confirmation is quiet meta text, not a banner (no success role).
 */
export function ResendVerification({ email }: { email: string }) {
  const { t } = useTranslation();
  const [busy, setBusy] = useState(false);
  const [sent, setSent] = useState(false);

  async function resend() {
    if (busy) return;
    setBusy(true);
    try {
      await createApiClient({}).post('/api/auth/resend-verification', { email });
    } catch {
      // Deliberately swallowed; see above.
    } finally {
      setBusy(false);
      setSent(true);
    }
  }

  return (
    <View style={{ gap: Space.sm }}>
      <Button
        testID="resend-verification-btn"
        label={t('auth.verify.resend')}
        variant="quiet"
        onPress={resend}
        loading={busy}
      />
      {sent ? (
        <Text testID="resend-verification-sent" size="meta" tone={Ink.muted}>
          {t('auth.verify.resent')}
        </Text>
      ) : null}
    </View>
  );
}
