import React from 'react';
import { View } from 'react-native';
import { useResponsiveLayout } from '@/hooks/useResponsiveLayout';
import { NavButton } from '@/components/NavButton';
import { Text } from '@/components/cleanink';
import { GymMenu } from '@/components/GymMenu';
import { NotificationBell } from '@/components/NotificationBell';
import { SafeScreen } from '@/components/SafeScreen';
import { styles } from './MobileHeader.styles';

interface MobileHeaderProps {
  activeItem?: string;
  /** The screen's name. When set it replaces the gym menu, as on the athlete tab screens. */
  title?: string;
  right?: React.ReactNode;
}

/**
 * Header for mobile screens: NavButton, gym name (GymMenu), bell, optional right action.
 * GymMenu handles fetching the gym list and displays the current gym name, with fallback
 * to a bare chevron if the list hasn't loaded yet.
 * Renders nothing on desktop.
 */
export function MobileHeader({ activeItem, title, right }: MobileHeaderProps) {
  const { isDesktop } = useResponsiveLayout();

  if (isDesktop) {
    return null;
  }

  // No extraTopPadding: the row's own 12px matches the athlete tab headers (inset + 12); adding more made this bar taller.
  return (
    <SafeScreen style={styles.header} testID="mobile-header">
      <View style={styles.headerRow}>
        <NavButton activeItem={activeItem} />
        {title ? (
          <Text size="screen" weight="bold" tracking="tight">{title}</Text>
        ) : (
          <GymMenu />
        )}
        <View style={styles.spacer} />
        <NotificationBell />
        {right && <View style={styles.rightAction}>{right}</View>}
      </View>
    </SafeScreen>
  );
}
