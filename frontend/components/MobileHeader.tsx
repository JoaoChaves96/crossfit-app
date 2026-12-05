import React from 'react';
import { View } from 'react-native';
import { useResponsiveLayout } from '@/hooks/useResponsiveLayout';
import { NavButton } from '@/components/NavButton';
import { GymMenu } from '@/components/GymMenu';
import { NotificationBell } from '@/components/NotificationBell';
import { SafeScreen } from '@/components/SafeScreen';
import { Space } from '@/constants/design';
import { styles } from './MobileHeader.styles';

interface MobileHeaderProps {
  activeItem?: string;
  right?: React.ReactNode;
}

/**
 * Header for mobile screens: NavButton, gym name (GymMenu), bell, optional right action.
 * GymMenu handles fetching the gym list and displays the current gym name, with fallback
 * to a bare chevron if the list hasn't loaded yet.
 * Renders nothing on desktop.
 */
export function MobileHeader({ activeItem, right }: MobileHeaderProps) {
  const { isDesktop } = useResponsiveLayout();

  if (isDesktop) {
    return null;
  }

  return (
    <SafeScreen style={styles.header} extraTopPadding={Space.md} testID="mobile-header">
      <View style={styles.headerRow}>
        <NavButton activeItem={activeItem} />
        <GymMenu />
        <View style={styles.spacer} />
        <NotificationBell />
        {right && <View style={styles.rightAction}>{right}</View>}
      </View>
    </SafeScreen>
  );
}
