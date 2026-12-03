import React from 'react';
import { View } from 'react-native';
import { Stack, useRouter } from 'expo-router';
import { SafeScreen } from '@/components/SafeScreen';
import { Text, Button } from '@/components/cleanink';
import { useTranslation } from 'react-i18next';
import { Space } from '@/constants/design';

export default function NotFoundScreen() {
  const router = useRouter();
  const { t } = useTranslation();
  return (
    <SafeScreen style={{ flex: 1 }}>
      <Stack.Screen options={{ headerShown: false }} />
      <View style={{ flex: 1, alignItems: 'center', justifyContent: 'center', gap: Space.md, padding: Space.lg }}>
        <Text size="title" weight="bold" tone="strong">{t('ui.notFound.title')}</Text>
        <Text size="body" tone="muted" style={{ textAlign: 'center' }}>
          {t('ui.notFound.body')}
        </Text>
        <Button variant="quiet" label={t('ui.notFound.home')} onPress={() => router.replace('/' as never)} />
      </View>
    </SafeScreen>
  );
}
