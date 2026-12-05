/*
 * ─── Clean Ink · Athlete Profile (restyle) ───────────────────────────────────
 * Sibling of the schedule / my-bookings pilots: white-surface hairline header,
 * hairline cards with a whisper of elevation, drawn Ionicons behind semantic
 * names (no emoji), one crimson primary action (Save Changes) and a distinct
 * deeper-red danger action (Log Out). Data, handlers, copy, testIDs and logout
 * logic are preserved exactly — only the visual world changes.
 */
import React, { useCallback, useEffect, useState } from 'react';
import { formatDate } from '@/utils/format-date';
import {
  ActivityIndicator,
  ScrollView,
  Switch,
  TextInput,
  TouchableOpacity,
  View,
} from 'react-native';
import { useRouter } from 'expo-router';
import { useAuth } from '@/hooks/useAuth';
import { createApiClient } from '@/utils/api-client';
import type { components } from '@/types/api.gen';
import { Accent, Ground, Ink, Line, Space, Status } from '@/constants/design';
import { useResponsiveLayout } from '@/hooks/useResponsiveLayout';
import { useSafeAreaTop } from '@/components/SafeScreen';
import { DesktopTopNav } from '@/components/DesktopTopNav';
import { NotificationBell } from '@/components/NotificationBell';
import { NavButton } from '@/components/NavButton';
import { useTranslation } from 'react-i18next';
import { useLocale } from '@/hooks/useLocale';
import { LOCALE_LABELS, type Locale } from '@/i18n/locales';
import { Text, Icon, Button, Avatar, SelectField } from '@/components/cleanink';
import { ChangePasswordSection } from '@/components/ChangePasswordSection';
import { pickAndUploadAvatar, removeAvatar } from '@/utils/avatar-upload';
import { styles, desktopStyles } from '@/screen-styles/profile.styles';

type UserProfileDto = components['schemas']['UserProfileDto'];
type UpdateUserProfileDto = components['schemas']['UpdateUserProfileDto'];

interface NotificationPreferences {
  booking_confirmations: boolean;
  waitlist_updates: boolean;
  class_changes: boolean;
  class_reminders: boolean;
}

function formatMemberSince(dateString: string): string {
  const date = new Date(dateString);
  return formatDate(date, { month: 'long', year: 'numeric' }, 'en-US');
}

const NOTIFICATION_ITEMS: { key: keyof NotificationPreferences; labelKey: string; subtitleKey: string }[] = [
  { key: 'booking_confirmations', labelKey: 'profile.notifBookingConfirmations', subtitleKey: 'profile.notifBookingConfirmationsSub' },
  { key: 'waitlist_updates', labelKey: 'profile.notifWaitlistUpdates', subtitleKey: 'profile.notifWaitlistUpdatesSub' },
  { key: 'class_changes', labelKey: 'profile.notifClassChanges', subtitleKey: 'profile.notifClassChangesSub' },
  { key: 'class_reminders', labelKey: 'profile.notifClassReminders', subtitleKey: 'profile.notifClassRemindersSub' },
];

type ScreenState =
  | { status: 'loading' }
  | { status: 'error'; message: string }
  | { status: 'success'; profile: UserProfileDto };

// ─── Log Out (danger — distinct deeper red, never the accent) ─────────────────
// The Button primitive is label-only; this action pairs a drawn logout glyph
// with its label, so it composes the danger visual from tokens directly.
function LogoutButton({ onPress }: { onPress: () => void }) {
  const { t } = useTranslation();
  return (
    <TouchableOpacity
      testID="profile-logout-btn"
      style={styles.logoutButton}
      onPress={onPress}
      activeOpacity={0.8}
    >
      <Icon name="logout" size={18} tone={Status.danger} />
      <Text size="body" weight="semibold" tone={Status.danger}>{t('common.logOut')}</Text>
    </TouchableOpacity>
  );
}

export default function ProfileScreen() {
  const { token, logout } = useAuth();
  const { t } = useTranslation();
  const { locale, setLocale } = useLocale();
  const router = useRouter();
  const { isDesktop } = useResponsiveLayout();
  const safeTop = useSafeAreaTop();
  const [screenState, setScreenState] = useState<ScreenState>({ status: 'loading' });
  const [isEditing, setIsEditing] = useState(false);
  const [editedName, setEditedName] = useState('');
  const [isSaving, setIsSaving] = useState(false);
  const [saveError, setSaveError] = useState<string | null>(null);
  const [photoBusy, setPhotoBusy] = useState(false);
  const [photoError, setPhotoError] = useState<string | null>(null);
  const [notificationPrefs, setNotificationPrefs] = useState<NotificationPreferences>({
    booking_confirmations: true,
    waitlist_updates: true,
    class_changes: true,
    class_reminders: true,
  });

  const fetchProfile = useCallback(async () => {
    // The token lands a render after mount; fetching before it does is a 401.
    if (!token) return;
    setScreenState({ status: 'loading' });
    try {
      const client = createApiClient({ token });
      const profile = await client.get<UserProfileDto>('/api/me');
      setScreenState({ status: 'success', profile });
      setEditedName(profile.name);
      if (profile.notificationPreferences) {
        setNotificationPrefs(profile.notificationPreferences as unknown as NotificationPreferences);
      }
    } catch {
      setScreenState({ status: 'error', message: t('profile.failedLoad') });
    }
  }, [token, t]);

  useEffect(() => {
    fetchProfile();
  }, [fetchProfile]);

  const handleToggle = async (key: keyof NotificationPreferences, value: boolean) => {
    const previous = notificationPrefs;
    setNotificationPrefs((prev) => ({ ...prev, [key]: value }));
    try {
      const client = createApiClient({ token });
      await client.patch('/api/me', { notificationPreferences: { [key]: value } } as unknown as Record<string, unknown>);
    } catch {
      setNotificationPrefs(previous);
    }
  };

  const handleEditPress = () => {
    setIsEditing(true);
    setSaveError(null);
  };

  const handleSave = async () => {
    if (screenState.status !== 'success') return;
    setIsSaving(true);
    setSaveError(null);
    try {
      const client = createApiClient({ token });
      const body: UpdateUserProfileDto = { name: editedName.trim() };
      const updated = await client.patch<UserProfileDto>('/api/me', body as unknown as Record<string, unknown>);
      setScreenState({ status: 'success', profile: updated });
      setEditedName(updated.name);
      setIsEditing(false);
    } catch {
      setSaveError(t('profile.saveFailed'));
    } finally {
      setIsSaving(false);
    }
  };

  // The photo belongs to the user, not to a gym, so there is no gym id in these calls.
  const changePhoto = async (action: (client: ReturnType<typeof createApiClient>) => Promise<UserProfileDto | null>) => {
    setPhotoBusy(true);
    setPhotoError(null);
    try {
      const updated = await action(createApiClient({ token }));
      if (updated) setScreenState({ status: 'success', profile: updated });
    } catch {
      setPhotoError(t('profile.photoFailed'));
    } finally {
      setPhotoBusy(false);
    }
  };

  const handleLogout = async () => {
    await logout();
    router.replace('/login' as never);
  };

  if (screenState.status === 'loading') {
    return (
      <View style={isDesktop ? desktopStyles.screen : styles.screen}>
        {isDesktop && <DesktopTopNav />}
        <View style={styles.centeredState}>
          <ActivityIndicator size="large" color={Accent.base} />
        </View>
      </View>
    );
  }

  if (screenState.status === 'error') {
    return (
      <View style={isDesktop ? desktopStyles.screen : styles.screen}>
        {isDesktop && <DesktopTopNav />}
        <View style={styles.centeredState}>
          <Text size="body" tone={Status.danger} style={{ textAlign: 'center' }}>
            {screenState.message}
          </Text>
          <View style={styles.retryButton}>
            <Button variant="quiet" label={t('common.retry')} onPress={fetchProfile} />
          </View>
        </View>
      </View>
    );
  }

  const { profile } = screenState;

  // ── Shared content (avatar / info card / notifications / actions) ──────────
  const content = (
    <>
      {/* Avatar section */}
      <View style={styles.avatarSection}>
        <TouchableOpacity
          testID="profile-avatar-btn"
          accessibilityLabel={t('profile.changePhotoA11y')}
          onPress={() => changePhoto(pickAndUploadAvatar)}
          disabled={photoBusy}
          activeOpacity={0.7}>
          <Avatar name={profile.name} url={profile.avatarUrl} size={80} />
        </TouchableOpacity>
        <View style={styles.photoActions}>
          <TouchableOpacity
            testID="profile-change-photo-btn"
            onPress={() => changePhoto(pickAndUploadAvatar)}
            disabled={photoBusy}
            hitSlop={{ top: 8, bottom: 8, left: 8, right: 8 }}>
            <Text size="meta" weight="semibold" tone={photoBusy ? Ink.faint : Ink.strong}>
              {photoBusy ? t('profile.uploading') : profile.avatarUrl ? t('profile.changePhoto') : t('profile.addPhoto')}
            </Text>
          </TouchableOpacity>
          {profile.avatarUrl && !photoBusy && (
            <>
              <Text size="meta" tone={Ink.faint}>·</Text>
              <TouchableOpacity
                testID="profile-remove-photo-btn"
                onPress={() => changePhoto(removeAvatar)}
                hitSlop={{ top: 8, bottom: 8, left: 8, right: 8 }}>
                <Text size="meta" weight="semibold" tone={Ink.muted}>{t('common.remove')}</Text>
              </TouchableOpacity>
            </>
          )}
        </View>
        {photoError && (
          <Text size="meta" tone={Status.danger} testID="profile-photo-error">{photoError}</Text>
        )}
        <View style={styles.nameRow}>
          <Text size="lead" weight="bold" tracking="tight">
            {isEditing ? editedName : profile.name}
          </Text>
          {!isEditing && (
            <TouchableOpacity onPress={handleEditPress} hitSlop={{ top: 8, bottom: 8, left: 8, right: 8 }}>
              <Icon name="edit" size={16} tone={Ink.faint} />
            </TouchableOpacity>
          )}
        </View>
        <Text size="body" tone={Ink.muted}>{profile.email}</Text>
        <View style={styles.memberSinceRow}>
          <Text size="meta" tone={Ink.faint}>
            {t('profile.memberSince', { date: formatMemberSince(profile.createdAt) })}
          </Text>
        </View>
      </View>

      {/* Divider */}
      <View style={styles.dividerWrap}>
        <View style={styles.divider} />
      </View>

      {/* Info card */}
      <View style={styles.infoCard}>
        <View style={styles.fieldRow}>
          <Text size="label" weight="semibold" tone={Ink.faint} upper>{t('profile.nameLabel')}</Text>
          <View style={[styles.fieldInputWrap, isEditing && styles.fieldInputWrapActive]}>
            {isEditing ? (
              <TextInput
                style={styles.fieldInput}
                value={editedName}
                onChangeText={setEditedName}
                autoFocus
                returnKeyType="done"
                onSubmitEditing={handleSave}
              />
            ) : (
              <Text size="body">{profile.name}</Text>
            )}
          </View>
        </View>

        <View style={styles.cardDivider} />

        <View style={styles.fieldRow}>
          <Text size="label" weight="semibold" tone={Ink.faint} upper>{t('profile.emailLabel')}</Text>
          <View style={styles.emailValueRow}>
            <Text size="body">{profile.email}</Text>
          </View>
        </View>
      </View>

      {/* Language */}
      <SelectField
        testID="profile-language-select"
        label={t('profile.language')}
        items={(Object.keys(LOCALE_LABELS) as Locale[]).map((id) => ({
          id,
          label: LOCALE_LABELS[id],
          testID: `profile-language-option-${id}`,
        }))}
        selectedId={locale}
        onSelect={(id) => void setLocale(id as Locale)}
        fetchState={{ status: 'success', data: null }}
        style={styles.languageField}
      />

      {/* Notification Preferences */}
      <View style={styles.notificationSection}>
        <Text size="label" weight="semibold" tone={Ink.faint} upper>{t('profile.notificationsHeading')}</Text>
        <Text size="body" tone={Ink.muted} style={styles.notificationDescription}>
          {t('profile.notificationsIntro')}
        </Text>
        <View style={styles.notificationCard}>
          {NOTIFICATION_ITEMS.map((item, index) => (
            <React.Fragment key={item.key}>
              {index > 0 && <View style={styles.notificationDivider} />}
              <View style={styles.notificationRow}>
                <View style={styles.notificationTextWrap}>
                  <Text size="body" weight="semibold">{t(item.labelKey)}</Text>
                  <Text size="meta" tone={Ink.faint} style={styles.notificationSubtitle}>
                    {t(item.subtitleKey)}
                  </Text>
                </View>
                <Switch
                  testID={`notification-toggle-${item.key}`}
                  value={notificationPrefs[item.key]}
                  onValueChange={(val) => handleToggle(item.key, val)}
                  trackColor={{ false: Line.divider, true: Accent.base }}
                  thumbColor={Ground.surface}
                  ios_backgroundColor={Line.divider}
                  // activeThumbColor is a react-native-web-only prop (absent from
                  // core RN Switch types) — keep the thumb white in the on-state
                  // instead of the web default green.
                  {...{ activeThumbColor: Ground.surface }}
                />
              </View>
            </React.Fragment>
          ))}
        </View>
      </View>

      {/* Save button */}
      {isEditing && (
        <View style={styles.saveButtonWrap}>
          <Button
            testID="profile-save-btn"
            variant="primary"
            label={t('profile.saveChanges')}
            loading={isSaving}
            disabled={editedName.trim().length === 0}
            onPress={handleSave}
          />
        </View>
      )}

      {/* Save error */}
      {saveError !== null && (
        <Text size="meta" tone={Status.danger} style={styles.saveError}>{saveError}</Text>
      )}

      {/* Email cannot be changed note */}
      <View style={styles.noteRow}>
        <Text size="meta" tone={Ink.faint}>{t('profile.emailNote')}</Text>
      </View>

      {/* Security — change password. Below the details form and its Save on
          purpose: Save belongs to the fields above it, and a section between the
          two made the form's CTA and its "Email cannot be changed" note read as
          if they belonged to the password fields. */}
      <ChangePasswordSection token={token} />

      {/* Log out */}
      <View style={styles.logoutButtonWrap}>
        <LogoutButton onPress={handleLogout} />
      </View>
    </>
  );

  // ── Desktop layout ──────────────────────────────────────────────────────────
  if (isDesktop) {
    return (
      <View style={desktopStyles.screen}>
        <DesktopTopNav />
        <ScrollView contentContainerStyle={desktopStyles.contentArea}>
          <View style={desktopStyles.innerWrap}>{content}</View>
        </ScrollView>
      </View>
    );
  }

  // ── Mobile layout ─────────────────────────────────────────────────────────
  return (
    <View style={styles.screen}>
      {/* Header — white surface bar with a hairline bottom rule */}
      <View style={[styles.header, { paddingTop: safeTop + Space.md }]}>
        <View style={styles.headerLeft}>
          <NavButton activeItem="profile" />
          <Text size="screen" weight="bold" tracking="tight">{t('nav.profile')}</Text>
        </View>
        <NotificationBell />
      </View>

      <ScrollView style={styles.screen} contentContainerStyle={styles.contentWrap}>
        {content}
      </ScrollView>
    </View>
  );
}
