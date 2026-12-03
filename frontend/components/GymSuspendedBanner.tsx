import React from 'react';
import { View, StyleSheet } from 'react-native';
import { Text, Icon } from '@/components/cleanink';
import { Line, Space, Status } from '@/constants/design';
import { useTranslation } from 'react-i18next';
import { useUserGyms } from '@/hooks/useUserGyms';

/**
 * Says so when the current gym is frozen (`docs/DECISIONS.md` → *Gym Suspension
 * Is A Read-Only Freeze*). Reads still work and every write 403s, and the
 * api-client turns every 403 into one generic line, so without this nobody
 * learns why. Quiet by design: danger ink on the wash, no fill, no accent.
 *
 * Fed by the gym list's `status`, so it shows for every role and stays hidden
 * until the list arrives.
 */
export function GymSuspendedBanner() {
  const { t } = useTranslation();
  const { gyms, currentGymId } = useUserGyms();
  const status = gyms.find((gym) => gym.gymId === currentGymId)?.status;

  if (!status || status === 'active') return null;

  return (
    <View style={styles.bar} accessibilityRole="alert" testID="gym-suspended-banner">
      <Icon name="info" size={16} tone={Status.danger} />
      <Text size="meta" tone={Status.danger} style={styles.text}>
        {t('nav.gymSuspended')}
      </Text>
    </View>
  );
}

const styles = StyleSheet.create({
  bar: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: Space.sm,
    paddingVertical: Space.sm,
    paddingHorizontal: Space.base,
    backgroundColor: Status.dangerWash,
    borderBottomWidth: StyleSheet.hairlineWidth,
    borderBottomColor: Line.hairline,
  },
  text: { flex: 1 },
});
