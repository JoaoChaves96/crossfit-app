import React, { useCallback, useEffect, useMemo, useState } from 'react';
import { formatDate } from '@/utils/format-date';
import { useTranslation } from 'react-i18next';
import i18n from '@/i18n';
import { ActivityIndicator, TextInput, TouchableOpacity, View } from 'react-native';
import { showError } from '@/utils/alert';
import { createApiClient } from '@/utils/api-client';
import { components } from '@/types/api.gen';
import { Avatar, Text, Button, StatusChip, SelectField, SegmentedToggle } from '@/components/cleanink';
import { pickAndUploadGymLogo, removeGymLogo } from '@/utils/avatar-upload';
import { refreshUserGyms } from '@/hooks/useUserGyms';
import { COMMON_TIME_ZONES } from '@/constants/timezones';
import { Ink, Status } from '@/constants/design';
import { styles } from './gym-settings.styles';

type GymProfileDto = components['schemas']['GymProfileDto'];
type UpdateGymProfileDto = components['schemas']['UpdateGymProfileDto'];

function formatCreatedDate(isoDate: string): string {
  const date = new Date(isoDate);
  return formatDate(date, { month: 'short', year: 'numeric' }, 'en-US');
}

function resolveDescription(value: GymProfileDto['description']): string {
  if (value === null || value === undefined) return '';
  if (typeof value === 'string') return value;
  return '';
}

interface ProfileTabProps {
  gymId: string;
  token: string;
}

export function ProfileTab({ gymId, token }: ProfileTabProps) {
  const { t } = useTranslation();
  const [profile, setProfile] = useState<GymProfileDto | null>(null);
  const [isLoading, setIsLoading] = useState(false);
  const [error, setError] = useState<string | null>(null);
  const [isSaving, setIsSaving] = useState(false);

  const [name, setName] = useState('');
  const [description, setDescription] = useState('');
  const [location, setLocation] = useState('');
  const [timezone, setTimezone] = useState('');
  const [listed, setListed] = useState(false);
  // Which logo call is in flight; only an upload says "Uploading…".
  const [logoBusy, setLogoBusy] = useState<'upload' | 'remove' | null>(null);
  const [logoError, setLogoError] = useState(false);

  const isDirty =
    profile !== null &&
    (name !== profile.name ||
      description !== resolveDescription(profile.description) ||
      location !== profile.location ||
      timezone !== profile.timezone ||
      listed !== profile.listed);

  /**
   * The picker rows. A gym whose stored zone is not in the curated list still
   * has to be able to see and keep it, so the current value is prepended when
   * missing — otherwise opening the picker would offer no row matching the
   * gym's actual zone.
   */
  const timezoneItems = useMemo(() => {
    if (!timezone || COMMON_TIME_ZONES.some((item) => item.id === timezone)) {
      return COMMON_TIME_ZONES;
    }
    return [{ id: timezone, label: timezone }, ...COMMON_TIME_ZONES];
  }, [timezone]);

  const fetchProfile = useCallback(async () => {
    setIsLoading(true);
    setError(null);
    try {
      const client = createApiClient({ token });
      const data = await client.get<GymProfileDto>(`/api/gyms/${gymId}/profile`);
      setProfile(data);
      setName(data.name);
      setDescription(resolveDescription(data.description));
      setLocation(data.location);
      setTimezone(data.timezone);
      setListed(data.listed);
    } catch (err) {
      const msg = err instanceof Error ? err.message : i18n.t('owner.settings.profile.failedLoad');
      setError(msg);
    } finally {
      setIsLoading(false);
    }
  }, [token, gymId]);

  useEffect(() => {
    fetchProfile();
  }, [fetchProfile]);

  const handleSave = useCallback(async () => {
    setIsSaving(true);
    try {
      const client = createApiClient({ token });
      const body: UpdateGymProfileDto = { name, description, location, timezone, listed };
      const updated = await client.patch<GymProfileDto>(
        `/api/gyms/${gymId}/profile`,
        body as unknown as Record<string, unknown>
      );
      setProfile(updated);
      setName(updated.name);
      setDescription(resolveDescription(updated.description));
      setLocation(updated.location);
      setTimezone(updated.timezone);
      setListed(updated.listed);
      refreshUserGyms();
    } catch (err) {
      const msg = err instanceof Error ? err.message : i18n.t('owner.settings.profile.failedSave');
      showError(i18n.t('owner.common.error'), msg);
    } finally {
      setIsSaving(false);
    }
  }, [token, gymId, name, description, location, timezone, listed]);

  // The avatar saves on its own, apart from the form: only the profile baseline
  // takes the reply, so an unsaved edit above stays in the fields and stays dirty.
  const changeLogo = async (
    kind: 'upload' | 'remove',
    action: (client: ReturnType<typeof createApiClient>, gymId: string) => Promise<GymProfileDto | null>,
  ) => {
    setLogoBusy(kind);
    setLogoError(false);
    try {
      const updated = await action(createApiClient({ token }), gymId);
      if (updated) {
        setProfile(updated);
        refreshUserGyms();
      }
    } catch {
      setLogoError(true);
    } finally {
      setLogoBusy(null);
    }
  };

  if (isLoading) {
    return (
      <View style={styles.feedbackContainer}>
        <ActivityIndicator size="large" color={Ink.strong} />
      </View>
    );
  }

  if (error) {
    return (
      <View style={styles.feedbackContainer}>
        <Text size="body" tone={Status.danger} style={styles.errorText}>{error}</Text>
        <TouchableOpacity style={styles.retryBtn} onPress={fetchProfile}>
          <Text size="body" tone="strong">{t('common.retry')}</Text>
        </TouchableOpacity>
      </View>
    );
  }

  return (
    <View style={styles.content}>
      <View style={styles.sectionRow}>
        <Text size="title" weight="semibold" tone="strong">{t('owner.settings.profile.heading')}</Text>
        <View style={styles.profileSaveBtnWrap}>
          <Button
            testID="gym-profile-save-btn"
            label={t('profile.saveChanges')}
            variant="primary"
            onPress={handleSave}
            disabled={!isDirty}
            loading={isSaving}
          />
        </View>
      </View>

      <View style={styles.profileFormCard}>
        <View style={styles.fieldGroup}>
          <Text size="label" weight="semibold" tone="faint" upper>{t('onboarding.gymSetup.gymName')}</Text>
          <TextInput
            style={styles.input}
            placeholder={t('onboarding.gymSetup.gymNamePlaceholder')}
            placeholderTextColor={Ink.faint}
            value={name}
            onChangeText={setName}
            editable={!isSaving}
          />
        </View>

        <View style={styles.fieldGroup}>
          <Text size="label" weight="semibold" tone="faint" upper>{t('onboarding.gymSetup.description')}</Text>
          <TextInput
            style={styles.profileDescInput}
            placeholder={t('owner.settings.profile.descriptionPlaceholder')}
            placeholderTextColor={Ink.faint}
            value={description}
            onChangeText={setDescription}
            multiline
            editable={!isSaving}
            textAlignVertical="top"
          />
        </View>

        <View style={styles.fieldGroup}>
          <Text size="label" weight="semibold" tone="faint" upper>{t('onboarding.gymSetup.location')}</Text>
          <TextInput
            style={styles.input}
            placeholder={t('owner.settings.profile.locationPlaceholder')}
            placeholderTextColor={Ink.faint}
            value={location}
            onChangeText={setLocation}
            editable={!isSaving}
          />
        </View>

        {/* Lifted above the rows below so the desktop menu overlays them. */}
        <View style={styles.profileTimezoneField}>
          <SelectField
            label={t('owner.settings.profile.timeZone')}
            items={timezoneItems}
            selectedId={timezone}
            onSelect={setTimezone}
            fetchState={{ status: 'success', data: timezoneItems }}
            testID="gym-timezone-select"
          />
        </View>

        <View style={styles.fieldGroup}>
          <Text size="label" weight="semibold" tone="faint" upper>{t('owner.settings.profile.listed')}</Text>
          <SegmentedToggle
            testIDPrefix="gym-listed"
            value={listed ? 'on' : 'off'}
            onChange={(v) => setListed(v === 'on')}
            options={[
              { value: 'on', label: t('owner.settings.profile.listedOn') },
              { value: 'off', label: t('owner.settings.profile.listedOff') },
            ]}
          />
          <Text size="meta" tone="faint">{t('owner.settings.profile.listedHelp')}</Text>
          {profile?.listed && profile.latitude == null ? (
            <Text size="meta" tone="muted" testID="gym-location-not-placed">
              {t('owner.settings.profile.locationNotPlaced')}
            </Text>
          ) : null}
        </View>

        <View style={styles.profileInfoRow}>
          <StatusChip tone="open" label={t('owner.common.active')} />
          {profile && (
            <Text size="meta" tone="faint">
              {t('owner.settings.profile.created', { date: formatCreatedDate(profile.createdAt) })}
            </Text>
          )}
        </View>

        <View style={styles.profileLogoSection}>
          <Text size="label" weight="semibold" tone="faint" upper>{t('owner.settings.profile.boxPhoto')}</Text>
          <View style={styles.profileLogoRow}>
            <TouchableOpacity
              testID="gym-logo-avatar-btn"
              accessibilityLabel={t('owner.settings.profile.boxPhotoA11y')}
              onPress={() => changeLogo('upload', pickAndUploadGymLogo)}
              disabled={logoBusy !== null}
              activeOpacity={0.7}
            >
              <Avatar name={profile?.name ?? name} url={profile?.logoUrl} size={64} />
            </TouchableOpacity>
            <View style={styles.profileLogoActions}>
              <TouchableOpacity
                testID="gym-logo-change-btn"
                onPress={() => changeLogo('upload', pickAndUploadGymLogo)}
                disabled={logoBusy !== null}
                hitSlop={{ top: 8, bottom: 8, left: 8, right: 8 }}
              >
                <Text size="meta" weight="semibold" tone={logoBusy ? Ink.faint : Ink.strong}>
                  {logoBusy === 'upload'
                    ? t('profile.uploading')
                    : profile?.logoUrl
                      ? t('profile.changePhoto')
                      : t('profile.addPhoto')}
                </Text>
              </TouchableOpacity>
              {profile?.logoUrl && logoBusy === null ? (
                <>
                  <Text size="meta" tone={Ink.faint}>·</Text>
                  <TouchableOpacity
                    testID="gym-logo-remove-btn"
                    onPress={() => changeLogo('remove', removeGymLogo)}
                    hitSlop={{ top: 8, bottom: 8, left: 8, right: 8 }}
                  >
                    <Text size="meta" weight="semibold" tone={Ink.muted}>{t('common.remove')}</Text>
                  </TouchableOpacity>
                </>
              ) : null}
            </View>
          </View>
          {logoError ? (
            <Text size="meta" tone={Status.danger} testID="gym-logo-error">
              {t('owner.settings.profile.boxPhotoFailed')}
            </Text>
          ) : null}
        </View>
      </View>
    </View>
  );
}
