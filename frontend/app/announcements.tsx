import React, { useState } from 'react';
import { ScrollView, TextInput, TouchableOpacity, View } from 'react-native';
import { useRouter } from 'expo-router';
import { useAuth } from '@/hooks/useAuth';
import { useGym } from '@/hooks/useGym';
import { useResponsiveLayout } from '@/hooks/useResponsiveLayout';
import { createApiClient } from '@/utils/api-client';
import { showConfirm, showError } from '@/utils/alert';
import { components } from '@/types/api.gen';
import { Ink, Space, Status } from '@/constants/design';
import { Text, Icon, Button } from '@/components/cleanink';
import { SafeScreen } from '@/components/SafeScreen';
import { OwnerSidebar, OWNER_NAV_ITEMS } from '@/components/OwnerSidebar';
import { OwnerNavDrawer } from '@/components/OwnerNavDrawer';
import { NotificationBell } from '@/components/NotificationBell';
import { styles } from '@/screen-styles/announcements.styles';

type PostAnnouncementRequest = components['schemas']['PostAnnouncementRequestDto'];
type PostAnnouncementResponse = components['schemas']['PostAnnouncementResponseDto'];

const MAX_LENGTH = 1000;

export default function AnnouncementsScreen() {
  const router = useRouter();
  const { token, user } = useAuth();
  const { currentGymId } = useGym();
  const { isMobile } = useResponsiveLayout();

  const [message, setMessage] = useState('');
  const [isSending, setIsSending] = useState(false);
  const [sentCount, setSentCount] = useState<number | null>(null);
  const [drawerOpen, setDrawerOpen] = useState(false);

  const handleSidebarNav = (key: string) => {
    setDrawerOpen(false);
    const target = OWNER_NAV_ITEMS.find((item) => item.key === key);
    if (target?.route) router.push(target.route as never);
  };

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
      showError('Announcement not sent', 'Something went wrong. Your text is still here; try again.');
    } finally {
      setIsSending(false);
    }
  }

  function confirmAndSend() {
    if (!message.trim()) return;
    showConfirm(
      'Send announcement',
      "This sends your message to all members and coaches of your gym. It can't be taken back.",
      [
        { text: 'Cancel', style: 'cancel', onPress: () => {} },
        { text: 'Send', style: 'default', onPress: () => void send() },
      ],
    );
  }

  if (!user || user.role !== 'owner') {
    return (
      <View style={styles.root}>
        {!isMobile && <OwnerSidebar activeItem="announcements" onNavigate={handleSidebarNav} />}
        <View style={styles.main}>
          <View style={styles.centeredState}>
            <Text size="body" tone={Status.danger} style={styles.errorText}>
              Access denied. This screen is for gym owners only.
            </Text>
          </View>
        </View>
      </View>
    );
  }

  return (
    <View style={styles.root}>
      {!isMobile && <OwnerSidebar activeItem="announcements" onNavigate={handleSidebarNav} />}
      {isMobile && (
        <OwnerNavDrawer visible={drawerOpen} onClose={() => setDrawerOpen(false)}>
          <OwnerSidebar activeItem="announcements" onNavigate={handleSidebarNav} />
        </OwnerNavDrawer>
      )}

      <View style={[styles.main, isMobile && styles.mainMobile]}>
        <SafeScreen style={styles.pageHeader} applyTopInset={isMobile} extraTopPadding={Space.base}>
          <View style={styles.pageHeaderLeft}>
            {isMobile && (
              <TouchableOpacity
                testID="hamburger-btn"
                style={styles.hamburgerBtn}
                onPress={() => setDrawerOpen(true)}>
                <Icon name="menu" size={24} tone="strong" />
              </TouchableOpacity>
            )}
            <Text size="screen" weight="bold">Announcements</Text>
          </View>
          <View style={styles.headerActions}>{isMobile && <NotificationBell />}</View>
        </SafeScreen>
        <View style={styles.headerDivider} />

        <ScrollView contentContainerStyle={styles.body} keyboardShouldPersistTaps="handled">
          <Text size="meta" tone="muted">
            Write a message for your gym. Every active member and coach gets it as a
            notification. It can’t be edited or taken back; send a new one to correct it.
          </Text>
          <TextInput
            testID="announcement-input"
            style={styles.input}
            placeholder="e.g. Open box Friday at noon: bench press class, so no benches."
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
              label="Send"
              onPress={confirmAndSend}
              loading={isSending}
              disabled={!message.trim()}
            />
          </View>
          {sentCount !== null && (
            <Text size="meta" tone="muted" testID="announcement-result">
              {`Sent to ${sentCount} ${sentCount === 1 ? 'person' : 'people'}`}
            </Text>
          )}
        </ScrollView>
      </View>
    </View>
  );
}
