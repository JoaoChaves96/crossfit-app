import React from 'react';
import { View } from 'react-native';
import { useTranslation } from 'react-i18next';
import { Status } from '@/constants/design';
import { Button, Text } from '@/components/cleanink';
import { styles } from './RecordsState.styles';

const SKELETON_WIDTHS = [
  [140, 90],
  [110, 70],
  [160, 100],
  [120, 80],
] as const;

/** Placeholder rows shown while a list loads (no spinners). */
export function SkeletonRows({ testID = 'records-skeleton' }: { testID?: string }) {
  return (
    <View testID={testID} style={styles.skeletonList}>
      {SKELETON_WIDTHS.map(([name, meta], i) => (
        <View key={i} style={[styles.skeletonRow, i > 0 && styles.skeletonDivider]}>
          <View style={styles.skeletonCol}>
            <View style={[styles.bar, { width: name }]} />
            <View style={[styles.bar, { width: meta }]} />
          </View>
          <View style={[styles.bar, { width: 64 }]} />
        </View>
      ))}
    </View>
  );
}

export function LoadError({ message, onRetry, testID = 'records-error' }: { message: string; onRetry: () => void; testID?: string }) {
  const { t } = useTranslation();
  return (
    <View style={styles.error}>
      <Text testID={testID} size="body" tone={Status.danger} style={{ textAlign: 'center' }}>{message}</Text>
      <View style={styles.retry}>
        <Button testID={`${testID}-retry`} variant="quiet" label={t('common.retry')} onPress={onRetry} />
      </View>
    </View>
  );
}
