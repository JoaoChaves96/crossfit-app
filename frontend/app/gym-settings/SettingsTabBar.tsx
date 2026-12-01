import React from 'react';
import { View } from 'react-native';
import { SegmentedToggle } from '@/components/cleanink';
import { useResponsiveLayout } from '@/hooks/useResponsiveLayout';
import { styles } from './gym-settings.styles';

export type ActiveTab = 'spaces' | 'class-types' | 'plans' | 'booking-rules' | 'profile';

// `short` is the label on a phone, where five segments leave ~68px each.
const TABS: { value: ActiveTab; label: string; short?: string }[] = [
  { value: 'spaces', label: 'Spaces' },
  { value: 'class-types', label: 'Class Types', short: 'Types' },
  { value: 'plans', label: 'Plans' },
  { value: 'booking-rules', label: 'Booking Rules', short: 'Rules' },
  { value: 'profile', label: 'Profile' },
];

interface SettingsTabBarProps {
  activeTab: ActiveTab;
  onTabChange: (tab: ActiveTab) => void;
}

export function SettingsTabBar({ activeTab, onTabChange }: SettingsTabBarProps) {
  const { isMobile } = useResponsiveLayout();
  return (
    <View style={styles.segmentedWrap}>
      <SegmentedToggle<ActiveTab>
        options={TABS.map((t) => ({ value: t.value, label: isMobile && t.short ? t.short : t.label }))}
        value={activeTab}
        onChange={onTabChange}
        testIDPrefix="settings-tab"
      />
    </View>
  );
}
