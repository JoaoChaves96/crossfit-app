import React from 'react';
import { View, Pressable, StyleSheet } from 'react-native';
import { useRouter, usePathname } from 'expo-router';
import { Text } from '@/components/cleanink';
import { Accent, Ground, Line, Space } from '@/constants/design';
import { NotificationBell } from '@/components/NotificationBell';
import { GymMenu } from '@/components/GymMenu';

// testIDs deliberately match the bottom tab bar's `tabBarButtonTestID`s. The two
// bars are the same destination in different layouts — one is hidden on desktop,
// the other on mobile — so a single namespace lets a caller (a test, or anything
// else) address "the Schedule tab" without knowing which bar is on screen.
const NAV_ITEMS = [
  { label: 'Schedule', path: '/(tabs)/schedule', testID: 'tab-schedule' },
  { label: 'My Bookings', path: '/(tabs)/my-bookings', testID: 'tab-my-bookings' },
  { label: 'Training History', path: '/(tabs)/training-history', testID: 'tab-training-history' },
  { label: 'Records', path: '/(tabs)/records', testID: 'tab-records' },
  { label: 'Profile', path: '/(tabs)/profile', testID: 'tab-profile' },
];

export function DesktopTopNav() {
  const router = useRouter();
  const pathname = usePathname();

  const isActive = (path: string) => {
    const segment = path.split('/').pop() ?? '';
    return pathname.includes(segment);
  };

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
                {item.label}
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
