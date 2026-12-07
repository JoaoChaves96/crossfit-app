import React, { useState } from 'react';
import { ScrollView, TextInput, View } from 'react-native';
import { useTranslation } from 'react-i18next';
import { useAuth } from '@/hooks/useAuth';
import { useGym } from '@/hooks/useGym';
import { useResponsiveLayout } from '@/hooks/useResponsiveLayout';
import { createApiClient } from '@/utils/api-client';
import { showConfirm, showError } from '@/utils/alert';
import { components } from '@/types/api.gen';
import { Ink, Space, Status } from '@/constants/design';
import { Text, Button } from '@/components/cleanink';
import { SafeScreen } from '@/components/SafeScreen';
import { DesktopNav } from '@/components/AppSidebar';
import { MobileHeader } from '@/components/MobileHeader';
import { MobileTabBar } from '@/components/MobileTabBar';
import { styles } from '@/screen-styles/announcements.styles';

type PostAnnouncementRequest = components['schemas']['PostAnnouncementRequestDto'];
type PostAnnouncementResponse = components['schemas']['PostAnnouncementResponseDto'];

const MAX_LENGTH = 1000;

export default function AnnouncementsScreen() {
  const { t } = useTranslation();
  const { token, user } = useAuth();
  const { currentGymId } = useGym();
  const { isMobile } = useResponsiveLayout();

  const [message, setMessage] = useState('');
  const [isSending, setIsSending] = useState(false);
  const [sentCount, setSentCount] = useState<number | null>(null);

  async function send() {
    const body: PostAnnouncementRequest = { message: message.trim() };
    try {
      setIsSending(true);
      const client = createApiClient({ token });
      const res = await client.post<PostAnnouncementResponse>(
        `/api/gyms/${currentGymId}/announcements`,
        body,
      );
      setMessage('');
      setSentCount(res.recipientCount);
    } catch {
      showError(t('owner.announcements.failedTitle'), t('owner.announcements.failedMessage'));
    } finally {
      setIsSending(false);
    }
  }

  function confirmAndSend() {
    if (!message.trim()) return;
    showConfirm(
      t('owner.announcements.confirmTitle'),
      t('owner.announcements.confirmMessage'),
      [
        { text: t('common.cancel'), style: 'cancel', onPress: () => {} },
        { text: t('owner.announcements.send'), style: 'default', onPress: () => void send() },
      ],
    );
  }

  if (!user || user.role !== 'owner') {
    return (
      <View style={[styles.root, isMobile && styles.rootMobile]}>
        {!isMobile && <DesktopNav activeItem="announcements" />}
        {isMobile && <MobileHeader activeItem="announcements" title={t('nav.announcements')} />}
        <View style={styles.main}>
          <View style={styles.centeredState}>
            <Text size="body" tone={Status.danger} style={styles.errorText}>
              {t('owner.common.accessDeniedOwners')}
            </Text>
          </View>
        </View>
        {isMobile && <MobileTabBar />}
      </View>
    );
  }

  return (
    <View style={[styles.root, isMobile && styles.rootMobile]}>
      {!isMobile && <DesktopNav activeItem="announcements" />}
      {isMobile && <MobileHeader activeItem="announcements" title={t('nav.announcements')} />}
      <View style={[styles.main, isMobile && styles.mainMobile]}>
        {!isMobile && (
          <>
            <SafeScreen style={styles.pageHeader} applyTopInset={false}>
              <View style={styles.pageHeaderLeft}>
                <Text size="screen" weight="bold">{t('nav.announcements')}</Text>
              </View>
            </SafeScreen>
            <View style={styles.headerDivider} />
          </>
        )}

        <ScrollView contentContainerStyle={styles.body} keyboardShouldPersistTaps="handled">
          <Text size="meta" tone="muted">
            {t('owner.announcements.intro')}
          </Text>
          <TextInput
            testID="announcement-input"
            style={styles.input}
            placeholder={t('owner.announcements.placeholder')}
            placeholderTextColor={Ink.faint}
            value={message}
            onChangeText={(t) => {
              setMessage(t);
              setSentCount(null);
            }}
            maxLength={MAX_LENGTH}
            multiline
            editable={!isSending}
            textAlignVertical="top"
          />
          <View style={styles.footerRow}>
            <Text size="meta" tone="faint" testID="announcement-count">
              {`${message.length}/${MAX_LENGTH}`}
            </Text>
            <Button
              testID="announcement-send-btn"
              label={t('owner.announcements.send')}
              onPress={confirmAndSend}
              loading={isSending}
              disabled={!message.trim()}
            />
          </View>
          {sentCount !== null && (
            <Text size="meta" tone="muted" testID="announcement-result">
              {t(sentCount === 1 ? 'owner.announcements.sentOne' : 'owner.announcements.sentMany', { n: sentCount })}
            </Text>
          )}
        </ScrollView>
      </View>
      {isMobile && <MobileTabBar />}
    </View>
  );
}
