import React from 'react';
import { View } from 'react-native';
import { useTranslation } from 'react-i18next';
import { SegmentedToggle } from '@/components/cleanink';
import { useResponsiveLayout } from '@/hooks/useResponsiveLayout';
import { styles } from './gym-settings.styles';

export type ActiveTab = 'spaces' | 'class-types' | 'plans' | 'booking-rules' | 'profile';

// `label`/`short` are locale keys, resolved at render. `short` is the label on a phone, where five segments leave ~68px each.
const TABS: { value: ActiveTab; label: string; short?: string }[] = [
  { value: 'spaces', label: 'owner.settings.tabs.spaces' },
  { value: 'class-types', label: 'owner.settings.tabs.classTypes', short: 'owner.settings.tabs.classTypesShort' },
  { value: 'plans', label: 'owner.settings.tabs.plans' },
  { value: 'booking-rules', label: 'owner.settings.tabs.bookingRules', short: 'owner.settings.tabs.bookingRulesShort' },
  { value: 'profile', label: 'owner.settings.tabs.profile' },
];

interface SettingsTabBarProps {
  activeTab: ActiveTab;
  onTabChange: (tab: ActiveTab) => void;
}

export function SettingsTabBar({ activeTab, onTabChange }: SettingsTabBarProps) {
  const { isMobile } = useResponsiveLayout();
  const { t } = useTranslation();
  return (
    <View style={styles.segmentedWrap}>
      <SegmentedToggle<ActiveTab>
        options={TABS.map((tab) => ({ value: tab.value, label: t(isMobile && tab.short ? tab.short : tab.label) }))}
        value={activeTab}
        onChange={onTabChange}
        testIDPrefix="settings-tab"
      />
    </View>
  );
}
