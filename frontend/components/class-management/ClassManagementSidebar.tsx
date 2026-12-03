import React from 'react';
import { useTranslation } from 'react-i18next';
import { TouchableOpacity, View } from 'react-native';
import { SafeScreen } from '@/components/SafeScreen';
import { Text, Icon, type IconName } from '@/components/cleanink';
import { Space } from '@/constants/design';
import { styles } from './class-management.styles';

const NAV_ITEMS: { labelKey: string; key: string; enabled: boolean; icon: IconName }[] = [
  { labelKey: 'nav.dashboard', key: 'dashboard', enabled: false, icon: 'dashboard' },
  { labelKey: 'nav.schedule', key: 'schedule', enabled: true, icon: 'schedule' },
  { labelKey: 'nav.classes', key: 'classes', enabled: true, icon: 'classes' },
  { labelKey: 'nav.members', key: 'members', enabled: true, icon: 'members' },
  { labelKey: 'nav.coaches', key: 'coaches', enabled: true, icon: 'coach' },
  { labelKey: 'nav.settings', key: 'settings', enabled: true, icon: 'settings' },
];

interface ClassManagementSidebarProps {
  onNavigate: (key: string) => void;
}

export function ClassManagementSidebar({ onNavigate }: ClassManagementSidebarProps) {
  const { t } = useTranslation();
  return (
    <SafeScreen style={styles.sidebar} extraTopPadding={Space.lg}>
      <View style={styles.sidebarLogo}>
        <Icon name="gym" size={20} tone="strong" />
        <Text weight="bold" size="title" tone="strong">BoxOps</Text>
      </View>
      <View style={styles.navGroup}>
        {NAV_ITEMS.map((item) => {
          const isActive = item.key === 'classes';
          const isDisabled = !item.enabled;
          const tone = isDisabled ? 'faint' : isActive ? 'strong' : 'muted';
          return (
            <TouchableOpacity
              key={item.key}
              testID={`nav-${item.key}`}
              style={[
                styles.navItem,
                isActive && styles.navItemActive,
                isDisabled && styles.navItemDisabled,
              ]}
              onPress={isDisabled ? undefined : () => onNavigate(item.key)}
              disabled={isDisabled}
              activeOpacity={isDisabled ? 1 : 0.7}>
              <Icon name={item.icon} size={18} tone={tone} />
              <Text weight={isActive ? 'semibold' : 'medium'} tone={tone}>
                {t(item.labelKey)}
              </Text>
            </TouchableOpacity>
          );
        })}
      </View>
    </SafeScreen>
  );
}
