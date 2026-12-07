import React, { useState } from 'react';
import { ActivityIndicator, ScrollView, View } from 'react-native';
import { useTranslation } from 'react-i18next';
import { useAuth } from '@/hooks/useAuth';
import { useGym } from '@/hooks/useGym';
import { useResponsiveLayout } from '@/hooks/useResponsiveLayout';
import { SafeScreen } from '@/components/SafeScreen';
import { DesktopNav } from '@/components/AppSidebar';
import { MobileHeader } from '@/components/MobileHeader';
import { MobileTabBar } from '@/components/MobileTabBar';
import { Text } from '@/components/cleanink';
import { Ink, Space } from '@/constants/design';
import { styles } from '@/components/gym-settings/gym-settings.styles';
import { SettingsTabBar, ActiveTab } from '@/components/gym-settings/SettingsTabBar';
import { SpacesTab } from '@/components/gym-settings/SpacesTab';
import { ClassTypesTab } from '@/components/gym-settings/ClassTypesTab';
import { PlansTab } from '@/components/gym-settings/PlansTab';
import { ProfileTab } from '@/components/gym-settings/ProfileTab';

function PlaceholderTab({ label }: { label: string }) {
  const { t } = useTranslation();
  return (
    <View style={styles.feedbackContainer}>
      <Text size="body" tone="faint">{t('owner.settings.comingSoon', { label })}</Text>
    </View>
  );
}

export default function GymSettings() {
  const { t } = useTranslation();
  const { token } = useAuth();
  const { currentGymId } = useGym();
  const { isMobile } = useResponsiveLayout();
  const [activeTab, setActiveTab] = useState<ActiveTab>('spaces');

  return (
    <View style={[styles.root, isMobile && styles.rootMobile]}>
      {!isMobile && <DesktopNav activeItem="settings" />}
      {isMobile && <MobileHeader activeItem="settings" title={t('owner.settings.title')} />}
      <View style={[styles.main, isMobile && styles.mainMobile]}>
        {!isMobile && (
          <SafeScreen style={styles.pageTitleRow} applyTopInset={false}>
            <Text size="screen" weight="bold" tone="strong">{t('owner.settings.title')}</Text>
          </SafeScreen>
        )}

        <SettingsTabBar activeTab={activeTab} onTabChange={setActiveTab} />

        <ScrollView style={styles.tabContent} showsVerticalScrollIndicator={false}>
          {activeTab === 'spaces' && token && currentGymId ? (
            <SpacesTab gymId={currentGymId} token={token} isMobile={isMobile} />
          ) : activeTab === 'spaces' ? (
            <View style={styles.feedbackContainer}>
              <ActivityIndicator size="large" color={Ink.strong} />
            </View>
          ) : activeTab === 'class-types' && token && currentGymId ? (
            <ClassTypesTab gymId={currentGymId} token={token} isMobile={isMobile} />
          ) : activeTab === 'class-types' ? (
            <View style={styles.feedbackContainer}>
              <ActivityIndicator size="large" color={Ink.strong} />
            </View>
          ) : activeTab === 'plans' && token && currentGymId ? (
            <PlansTab gymId={currentGymId} token={token} isMobile={isMobile} />
          ) : activeTab === 'plans' ? (
            <View style={styles.feedbackContainer}>
              <ActivityIndicator size="large" color={Ink.strong} />
            </View>
          ) : activeTab === 'profile' && token && currentGymId ? (
            <ProfileTab gymId={currentGymId} token={token} />
          ) : activeTab === 'profile' ? (
            <View style={styles.feedbackContainer}>
              <ActivityIndicator size="large" color={Ink.strong} />
            </View>
          ) : (
            <PlaceholderTab label={t('owner.settings.tabs.bookingRules')} />
          )}
        </ScrollView>
      </View>
      {isMobile && <MobileTabBar />}
    </View>
  );
}
