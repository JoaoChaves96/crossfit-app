import React from 'react';
import { View } from 'react-native';
import { useTranslation } from 'react-i18next';
import { Text } from '@/components/cleanink';
import { Space } from '@/constants/design';

/** The schedule answers 403 NO_ACTIVE_PLAN to a member whose gym hasn't given them a plan (or it lapsed). */
export function isNoPlanError(err: unknown): boolean {
  // Duck-typed so it never depends on the ApiError class being importable (screen tests mock the client module).
  const e = err as { status?: number; detail?: string } | null;
  return e?.status === 403 && typeof e.detail === 'string' && e.detail.includes('NO_ACTIVE_PLAN');
}

/** A quiet explanation, not an error: nothing is broken, the gym just has to assign a plan. */
export function NoPlanNotice() {
  const { t } = useTranslation();
  return (
    <View testID="no-plan-notice" style={{ alignItems: 'center', gap: Space.sm, paddingHorizontal: Space.lg }}>
      <Text size="title" weight="semibold" style={{ textAlign: 'center' }}>{t('noPlan.title')}</Text>
      <Text size="body" tone="muted" style={{ textAlign: 'center' }}>{t('noPlan.body')}</Text>
    </View>
  );
}
