import React from 'react';
import { View, Pressable } from 'react-native';
import { useRouter } from 'expo-router';
import { useTranslation } from 'react-i18next';
import { useSafeAreaInsets } from 'react-native-safe-area-context';
import { useResponsiveLayout } from '@/hooks/useResponsiveLayout';
import { IconSymbol } from '@/components/ui/icon-symbol';
import { Text } from '@/components/cleanink';
import { Ink } from '@/constants/design';
import { styles } from './MobileTabBar.styles';

interface TabItem {
  key: string;
  route: string;
  labelKey: string;
  icon: 'calendar' | 'checkmark.circle.fill' | 'clock.fill' | 'trophy.fill' | 'person.fill';
}

const TABS: TabItem[] = [
  { key: 'schedule', route: '/(tabs)/schedule', labelKey: 'nav.schedule', icon: 'calendar' },
  { key: 'my-bookings', route: '/(tabs)/my-bookings', labelKey: 'nav.tabBookings', icon: 'checkmark.circle.fill' },
  { key: 'training-history', route: '/(tabs)/training-history', labelKey: 'nav.tabTraining', icon: 'clock.fill' },
  { key: 'records', route: '/(tabs)/records', labelKey: 'nav.records', icon: 'trophy.fill' },
  { key: 'profile', route: '/(tabs)/profile', labelKey: 'nav.profile', icon: 'person.fill' },
];

/**
 * Bottom tab bar for mobile screens: five tabs with icons and labels.
 * Renders nothing on desktop. Each tab is pressable and routes to /(tabs)/<key>.
 */
export function MobileTabBar() {
  const { isDesktop } = useResponsiveLayout();
  const router = useRouter();
  const { t } = useTranslation();
  const insets = useSafeAreaInsets();

  if (isDesktop) {
    return null;
  }

  return (
    <View style={[styles.tabBar, { paddingBottom: insets.bottom + 6, height: 68 + insets.bottom }]} testID="mobile-tab-bar">
      {TABS.map((tab) => (
        <Pressable
          key={tab.key}
          testID={`tab-${tab.key}`}
          accessibilityRole="tab"
          accessibilityLabel={t(tab.labelKey)}
          onPress={() => router.push(tab.route as never)}
          style={styles.tabItem}
        >
          <IconSymbol size={28} name={tab.icon} color={Ink.faint} />
          <Text size="label" tone="faint" weight="medium">
            {t(tab.labelKey)}
          </Text>
        </Pressable>
      ))}
    </View>
  );
}
