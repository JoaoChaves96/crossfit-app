/*
 * ─── Clean Ink · No-Gym zero-state (restyle) ─────────────────────────────────
 * The onboarding empty state shown to an athlete with no gym membership.
 * Mirrors the athlete pilot's empty-state treatment: a centered icon-circle on
 * a sunken tonal ground, an ink title + muted description, and a single primary
 * action. Only the visual world changes — behavior, navigation, and copy are
 * preserved exactly. No emoji as UI; drawn Ionicons via the Icon primitive.
 */
import React, { useContext } from 'react';
import { useTranslation } from 'react-i18next';
import { View } from 'react-native';
import { useRouter } from 'expo-router';
import { AuthContext } from '@/context/AuthContext';
import { Ink } from '@/constants/design';
import { Text, Icon, Button } from '@/components/cleanink';
import { styles } from '@/screen-styles/no-gym.styles';

export default function NoGymScreen() {
  const router = useRouter();
  const auth = useContext(AuthContext);
  const { t } = useTranslation();

  const handleLogout = async () => {
    if (auth) {
      await auth.logout();
    }
    router.replace('/login' as never);
  };

  return (
    <View style={styles.screen}>
      <View style={styles.emptyContainer}>
        <View style={styles.emptyIconCircle}>
          <Icon name="gym" size={30} tone={Ink.faint} />
        </View>
        <Text size="title" weight="bold" tracking="snug" style={styles.title}>
          {t('onboarding.noGym.title')}
        </Text>
        <Text size="body" tone={Ink.muted} style={styles.emptyDesc}>
          {t('onboarding.noGym.description')}
        </Text>
        {/* This screen is the only landing place for a user with no gym, which
            covers two people: an athlete waiting on an invite, and an owner who
            has registered but not yet created their gym. The invite path needs
            nothing from us, so the gym-creation path leads. */}
        <View style={styles.emptyButton}>
          <Button
            testID="no-gym-create-gym-btn"
            variant="primary"
            label={t('onboarding.noGym.setUp')}
            onPress={() => router.push('/gym-setup' as never)}
          />
        </View>
        <View style={styles.secondaryButton}>
          <Button
            testID="no-gym-find-box-btn"
            variant="quiet"
            label={t('findBox.cta')}
            onPress={() => router.push('/find-box' as never)}
          />
        </View>
        <View style={styles.secondaryButton}>
          <Button variant="danger" label={t('onboarding.noGym.logOut')} onPress={handleLogout} />
        </View>
      </View>
    </View>
  );
}
