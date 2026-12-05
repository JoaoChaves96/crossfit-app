import React from 'react';
import { Pressable, ScrollView, View } from 'react-native';
import { useTranslation } from 'react-i18next';
import { useResponsiveLayout } from '@/hooks/useResponsiveLayout';
import { Ink, Space } from '@/constants/design';
import { DesktopTopNav } from '@/components/DesktopTopNav';
import { useSafeAreaTop } from '@/components/SafeScreen';
import { Icon, Text } from '@/components/cleanink';
import { styles, desktopStyles } from './ScreenShell.styles';

interface ScreenShellProps {
  title: string;
  /** When set, a back control is shown (label is the desktop breadcrumb). */
  onBack?: () => void;
  backLabel?: string;
  /** The screen's one primary action: beside the title on desktop, first in the content on mobile. */
  action?: React.ReactNode;
  /** Mobile header, left slot (the nav button on the Records tab). */
  headerLeft?: React.ReactNode;
  /** Mobile header, right slot. */
  headerRight?: React.ReactNode;
  /** Desktop content width. */
  maxWidth?: number;
  children: React.ReactNode;
}

/** Desktop top nav + centred column, or mobile header + scrolling content, shared by the records screens. */
export function ScreenShell({ title, onBack, backLabel, action, headerLeft, headerRight, maxWidth = 720, children }: ScreenShellProps) {
  const { t } = useTranslation();
  const { isDesktop } = useResponsiveLayout();
  const safeTop = useSafeAreaTop();

  if (isDesktop) {
    return (
      <View style={styles.screen}>
        <DesktopTopNav />
        <ScrollView contentContainerStyle={desktopStyles.contentArea}>
          <View style={[desktopStyles.inner, { maxWidth }]}>
            {onBack && (
              <Pressable testID="records-back" accessibilityLabel={t('common.back')} onPress={onBack} style={desktopStyles.backRow}>
                <Icon name="back" size={18} tone={Ink.muted} />
                <Text size="meta" weight="semibold" tone={Ink.muted}>{backLabel ?? t('common.back')}</Text>
              </Pressable>
            )}
            <View style={desktopStyles.titleRow}>
              <Text size="display" weight="bold" tracking="tight" accessibilityRole="header">{title}</Text>
              {action ? <View style={desktopStyles.action}>{action}</View> : null}
            </View>
            {children}
          </View>
        </ScrollView>
      </View>
    );
  }

  return (
    <View style={styles.screen}>
      <View style={[styles.header, { paddingTop: safeTop + Space.md }]}>
        {headerLeft}
        {onBack && (
          <Pressable testID="records-back" accessibilityLabel={t('common.back')} onPress={onBack} style={styles.backBtn}>
            <Icon name="back" size={22} tone={Ink.strong} />
          </Pressable>
        )}
        <Text size="screen" weight="bold" tracking="tight" style={styles.headerTitle} numberOfLines={1} accessibilityRole="header">
          {title}
        </Text>
        {headerRight}
      </View>
      <ScrollView contentContainerStyle={styles.content}>
        {action}
        {children}
      </ScrollView>
    </View>
  );
}
