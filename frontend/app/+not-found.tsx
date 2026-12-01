import React from 'react';
import { View } from 'react-native';
import { Stack, useRouter } from 'expo-router';
import { SafeScreen } from '@/components/SafeScreen';
import { Text, Button } from '@/components/cleanink';
import { Space } from '@/constants/design';

export default function NotFoundScreen() {
  const router = useRouter();
  return (
    <SafeScreen style={{ flex: 1 }}>
      <Stack.Screen options={{ headerShown: false }} />
      <View style={{ flex: 1, alignItems: 'center', justifyContent: 'center', gap: Space.md, padding: Space.lg }}>
        <Text size="title" weight="bold" tone="strong">Page not found</Text>
        <Text size="body" tone="muted" style={{ textAlign: 'center' }}>
          That link doesn't lead anywhere in BoxOps.
        </Text>
        <Button variant="quiet" label="Go Home" onPress={() => router.replace('/' as never)} />
      </View>
    </SafeScreen>
  );
}
