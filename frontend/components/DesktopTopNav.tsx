import React from 'react';
import { View, Pressable, StyleSheet } from 'react-native';
import { useRouter, usePathname } from 'expo-router';
import { useTranslation } from 'react-i18next';
import { Text } from '@/components/cleanink';
import { Accent, Ground, Line, Space } from '@/constants/design';
import { NotificationBell } from '@/components/NotificationBell';
import { GymMenu } from '@/components/GymMenu';
import { useAuth } from '@/hooks/useAuth';

// testIDs deliberately match the bottom tab bar's `tabBarButtonTestID`s. The two
// bars are the same destination in different layouts — one is hidden on desktop,
// the other on mobile — so a single namespace lets a caller (a test, or anything
// else) address "the Schedule tab" without knowing which bar is on screen.
const NAV_ITEMS = [
  { labelKey: 'nav.schedule', path: '/(tabs)/schedule', testID: 'tab-schedule' },
  { labelKey: 'nav.myBookings', path: '/(tabs)/my-bookings', testID: 'tab-my-bookings' },
  { labelKey: 'nav.trainingHistory', path: '/(tabs)/training-history', testID: 'tab-training-history' },
  { labelKey: 'nav.records', path: '/(tabs)/records', testID: 'tab-records' },
  { labelKey: 'nav.profile', path: '/(tabs)/profile', testID: 'tab-profile' },
  // Not a tab: the mobile bar stays at five, and the drawer carries this one there.
  { labelKey: 'findBox.cta', path: '/find-box', testID: 'tab-find-box' },
];

export function DesktopTopNav() {
  const { t } = useTranslation();
  const router = useRouter();
  const pathname = usePathname();
  const { user } = useAuth();

  const isActive = (path: string) => {
    const segment = path.split('/').pop() ?? '';
    return pathname.includes(segment);
  };

  // Owners and coaches already have the left rail (AppSidebar's DesktopNav) with these same
  // destinations; a second bar would duplicate it.
  if (user?.role === 'owner' || user?.role === 'coach') return null;

  return (
    <View style={navStyles.topBar}>
      {/* Gym selector menu (gym name + Log Out). The name is the menu's own
          business: it reads the gym list every session loads anyway, so a
          screen that draws this bar never has to know — or guess — the name. */}
      <GymMenu />

      {/* Nav tabs */}
      <View style={navStyles.navTabs}>
        {NAV_ITEMS.map((item) => {
          const active = isActive(item.path);
          return (
            <Pressable
              key={item.path}
              testID={item.testID}
              onPress={() => router.push(item.path as never)}
            >
              {/* Clean Ink: the one accent marks the active nav item; the rest is quiet ink. */}
              <Text
                weight={active ? 'semibold' : 'medium'}
                tone={active ? Accent.base : 'muted'}
              >
                {t(item.labelKey)}
              </Text>
            </Pressable>
          );
        })}
      </View>

      {/* Notification bell */}
      <NotificationBell />
    </View>
  );
}

const navStyles = StyleSheet.create({
  topBar: {
    height: 64,
    backgroundColor: Ground.surface,
    flexDirection: 'row',
    alignItems: 'center',
    justifyContent: 'space-between',
    paddingHorizontal: 40,
    borderBottomWidth: StyleSheet.hairlineWidth,
    borderBottomColor: Line.hairline,
  },
  navTabs: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: Space.xxl,
  },
});
