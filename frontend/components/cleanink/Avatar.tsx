import React, { useState } from 'react';
import { View } from 'react-native';
import { Image } from 'expo-image';
import { useTranslation } from 'react-i18next';
import { Ground } from '@/constants/design';
import { Text } from './Text';

export interface AvatarProps {
  name: string;
  /** Public photo URL; absent or failing to load falls back to initials. */
  url?: string | null;
  size?: number;
}

/** Two-letter initials ("Carlos Silva" → "CS"); one word gives its first two letters. */
export function getInitials(name: string): string {
  const parts = name.trim().split(/\s+/).filter(Boolean);
  if (parts.length === 0) return '?';
  if (parts.length === 1) return parts[0].slice(0, 2).toUpperCase();
  return (parts[0][0] + parts[1][0]).toUpperCase();
}

/** The one person-circle: a photo when the user set one, initials otherwise. */
export function Avatar({ name, url, size = 32 }: AvatarProps) {
  const { t } = useTranslation();
  const [failed, setFailed] = useState(false);
  const circle = {
    width: size,
    height: size,
    borderRadius: size / 2,
    backgroundColor: Ground.sunken,
    overflow: 'hidden' as const,
    justifyContent: 'center' as const,
    alignItems: 'center' as const,
  };
  const textSize = size >= 64 ? 'display' : size >= 40 ? 'body' : 'label';

  return (
    <View style={circle} testID="avatar">
      {url && !failed ? (
        <Image
          source={{ uri: url }}
          style={{ width: size, height: size }}
          contentFit="cover"
          onError={() => setFailed(true)}
          accessibilityLabel={t('ui.avatar.photoOf', { name })}
          testID="avatar-image"
        />
      ) : (
        <Text size={textSize} weight="semibold" tone="muted">
          {getInitials(name)}
        </Text>
      )}
    </View>
  );
}
