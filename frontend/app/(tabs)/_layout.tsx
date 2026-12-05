import { Tabs, usePathname } from 'expo-router';
import { View } from 'react-native';
import React from 'react';
import { StyleSheet } from 'react-native';
import { useTranslation } from 'react-i18next';
import { useSafeAreaInsets } from 'react-native-safe-area-context';

import { HapticTab } from '@/components/haptic-tab';
import { IconSymbol } from '@/components/ui/icon-symbol';
import { Accent, Ground, Ink, Line, Type } from '@/constants/design';
import { useResponsiveLayout } from '@/hooks/useResponsiveLayout';
import { useAuth } from '@/hooks/useAuth';
import { DesktopNav } from '@/components/AppSidebar';
import { styles } from '@/screen-styles/tabs-layout.styles';

export default function TabLayout() {
  const { t } = useTranslation();
  const { isDesktop } = useResponsiveLayout();
  const insets = useSafeAreaInsets();
  const { user } = useAuth();
  const pathname = usePathname();
  // Staff reach the tab screens from their sidebar on desktop, so the rail stays
  // beside them; athletes keep the top nav alone, and mobile has the bottom bar.
  const showRail = isDesktop && (user?.role === 'owner' || user?.role === 'coach');
  const activeTab = pathname.split('/').filter(Boolean).pop() ?? 'schedule';
  // Base bar content height; the home-indicator inset (0 in Chrome, non-zero on
  // device) is added on top so the Hanken label never gets clipped on web.
  // RN-web is border-box, so the 6px top and bottom padding below come out of this;
  // 68 leaves the 56px the icon + label need.
  const barContentHeight = 68;

  const tabs = (
    <Tabs
      screenOptions={{
        // Clean Ink: the one accent marks the active tab; everything else is quiet ink.
        tabBarActiveTintColor: Accent.base,
        tabBarInactiveTintColor: Ink.faint,
        tabBarLabelStyle: {
          fontFamily: Type.family.medium,
          fontSize: Type.size.label,
          letterSpacing: Type.tracking.normal,
        },
        tabBarIconStyle: { marginTop: 2 },
        headerShown: false,
        tabBarButton: HapticTab,
        // Hide bottom tab bar on desktop — top nav is used instead
        tabBarStyle: isDesktop
          ? { display: 'none' }
          : {
              // White surface lifted from the recessed screen ground by a single hairline.
              backgroundColor: Ground.surface,
              borderTopWidth: StyleSheet.hairlineWidth,
              borderTopColor: Line.hairline,
              // Reserve room for icon + label + the home-indicator inset so the
              // label isn't clipped on web (where the inset is 0 and the default
              // height is too tight for the Hanken face).
              height: barContentHeight + insets.bottom,
              paddingBottom: insets.bottom + 6,
              paddingTop: 6,
            },
      }}>
      <Tabs.Screen
        name="schedule"
        options={{
          title: t('nav.schedule'),
          tabBarIcon: ({ color }) => <IconSymbol size={28} name="calendar" color={color} />,
          tabBarButtonTestID: 'tab-schedule',
        }}
      />
      <Tabs.Screen
        name="my-bookings"
        options={{
          title: t('nav.tabBookings'),
          tabBarIcon: ({ color }) => <IconSymbol size={28} name="checkmark.circle.fill" color={color} />,
          tabBarButtonTestID: 'tab-my-bookings',
        }}
      />
      <Tabs.Screen
        name="training-history"
        options={{
          title: t('nav.tabTraining'),
          tabBarIcon: ({ color }) => <IconSymbol size={28} name="clock.fill" color={color} />,
          tabBarButtonTestID: 'tab-training-history',
        }}
      />
      <Tabs.Screen
        name="records"
        options={{
          title: t('nav.records'),
          tabBarIcon: ({ color }) => <IconSymbol size={28} name="trophy.fill" color={color} />,
          tabBarButtonTestID: 'tab-records',
        }}
      />
      <Tabs.Screen
        name="profile"
        options={{
          title: t('nav.profile'),
          tabBarIcon: ({ color }) => <IconSymbol size={28} name="person.fill" color={color} />,
          tabBarButtonTestID: 'tab-profile',
        }}
      />
    </Tabs>
  );

  if (!showRail) return tabs;

  return (
    <View style={styles.row}>
      <DesktopNav activeItem={activeTab} />
      <View style={styles.content}>{tabs}</View>
    </View>
  );
}
