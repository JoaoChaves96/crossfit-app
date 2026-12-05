import React, { useState, useEffect } from 'react';
import i18n from '@/i18n';
import { useTranslation } from 'react-i18next';
import {
  ActivityIndicator,
  Pressable,
  ScrollView,
  View,
} from 'react-native';
import { useLocalSearchParams, useRouter } from 'expo-router';
import { useAuth } from '@/hooks/useAuth';
import { useGym } from '@/hooks/useGym';
import { useResponsiveLayout } from '@/hooks/useResponsiveLayout';
import { SafeScreen } from '@/components/SafeScreen';
import { NavButton } from '@/components/NavButton';
import { DesktopNav } from '@/components/AppSidebar';
import { MobileTabBar } from '@/components/MobileTabBar';
import { Text, Icon, StatusChip, Button, Avatar } from '@/components/cleanink';
import { Ink, Space, Status } from '@/constants/design';
import { ApiError, createApiClient } from '@/utils/api-client';
import { components } from '@/types/api.gen';
import { formatDayMonthTime } from '@/utils/datetime';
import { stateLabel, STATE_CHIP_TONE, type ClassState } from '@/components/class-management/classStates';
import { styles, mobileStyles } from '@/screen-styles/coach-mark-attendance.styles';

// ─── Types ────────────────────────────────────────────────────────────────────

type MarkAttendanceDto = components['schemas']['MarkAttendanceDto'];
type MarkAttendanceResponse = components['schemas']['MarkAttendanceResponseDto'];
type AttendanceRecordDto = components['schemas']['AttendanceRecordDto'];
type ClassBookingItem = components['schemas']['ClassBookingItemDto'];
type GetClassBookingsResponse = components['schemas']['GetClassBookingsResponseDto'];

interface AthleteSlot {
  athleteUserId: string;
  label: string;
  avatarUrl: string | null;
  present: boolean;
}

// ─── Helpers ──────────────────────────────────────────────────────────────────

/** Everyone starts marked present — a deliberate earlier UX decision. */
function buildSlotsFromBookings(bookings: ClassBookingItem[]): AthleteSlot[] {
  return bookings.map((b) => ({
    athleteUserId: b.athleteUserId,
    label: b.displayName,
    avatarUrl: b.avatarUrl,
    present: true,
  }));
}

// ─── Stat Card (desktop) ────────────────────────────────────────────────────
// Monochrome: a prominent ink count over a quiet uppercase caption. No color
// per stat — structure comes from the hairline card and tonal ground.

function StatCard({ label, value }: { label: string; value: number }) {
  return (
    <View style={styles.statCard}>
      <Text size="lead" weight="bold" tone="strong">{value}</Text>
      <Text size="label" weight="semibold" tone="faint" upper>{label}</Text>
    </View>
  );
}

// ─── Present/Absent Toggle ────────────────────────────────────────────────────
// A two-state per-row control. Selection reads through elevation + weight, not
// color: Present is the affirmative default (lifted white surface + check),
// Absent is the deliberate deviation (quiet sunken ground).

interface AttendanceToggleProps {
  slot: AthleteSlot;
  onToggle: (athleteUserId: string, present: boolean) => void;
  mobile?: boolean;
}

function AttendanceToggle({ slot, onToggle, mobile }: AttendanceToggleProps) {
  const { t } = useTranslation();
  const s = mobile ? mobileStyles : styles;
  return (
    <Pressable
      testID={`athlete-toggle-btn-${slot.athleteUserId}`}
      style={[s.toggleBtn, slot.present ? s.toggleBtnPresent : s.toggleBtnAbsent]}
      onPress={() => onToggle(slot.athleteUserId, !slot.present)}>
      <Icon
        name={slot.present ? 'check' : 'close'}
        size={16}
        tone={slot.present ? 'strong' : 'faint'}
      />
      <Text
        size={mobile ? 'body' : 'meta'}
        weight={slot.present ? 'semibold' : 'medium'}
        tone={slot.present ? 'strong' : 'faint'}>
        {slot.present ? t('classes.attendance.present') : t('classes.attendance.absent')}
      </Text>
    </Pressable>
  );
}

// ─── Athlete Row (desktop) ───────────────────────────────────────────────────

interface AthleteRowProps {
  slot: AthleteSlot;
  onToggle: (athleteUserId: string, present: boolean) => void;
}

function AthleteRow({ slot, onToggle }: AthleteRowProps) {
  return (
    <View style={styles.tableRow}>
      <View style={styles.colAthlete}>
        <Avatar name={slot.label} url={slot.avatarUrl} size={24} />
        <Text size="meta">{slot.label}</Text>
      </View>
      <View style={styles.colStatus}>
        <AttendanceToggle slot={slot} onToggle={onToggle} />
      </View>
    </View>
  );
}

// ─── Mobile Athlete Row (generous touch target) ──────────────────────────────

function MobileAthleteRow({ slot, onToggle, isFirst }: AthleteRowProps & { isFirst?: boolean }) {
  return (
    <View style={[mobileStyles.athleteRow, isFirst && mobileStyles.athleteRowFirst]}>
      <View style={mobileStyles.athleteNameCell}>
        <Avatar name={slot.label} url={slot.avatarUrl} size={32} />
        <Text size="body" weight="medium">{slot.label}</Text>
      </View>
      <AttendanceToggle slot={slot} onToggle={onToggle} mobile />
    </View>
  );
}

// ─── Main Screen ──────────────────────────────────────────────────────────────

export default function CoachMarkAttendanceScreen() {
  const { t } = useTranslation();
  const router = useRouter();
  const { token } = useAuth();
  const { currentGymId } = useGym();
  const { isMobile } = useResponsiveLayout();

  const params = useLocalSearchParams<{
    classId: string;
    classTypeName: string;
    scheduledDate: string;
    scheduledTime: string;
    spaceName: string;
    capacity: string;
    bookedCount: string;
    state: ClassState;
  }>();

  const {
    classId,
    classTypeName,
    scheduledDate,
    scheduledTime,
    spaceName,
    bookedCount,
    state,
  } = params;

  const bookedCountNum = bookedCount ? parseInt(bookedCount, 10) : 0;
  const classState: ClassState = state ?? 'in_progress';

  const [slots, setSlots] = useState<AthleteSlot[]>([]);
  const [isLoadingBookings, setIsLoadingBookings] = useState(true);
  const [bookingsError, setBookingsError] = useState<string | null>(null);

  const [isSubmitting, setIsSubmitting] = useState(false);
  const [submitError, setSubmitError] = useState<string | null>(null);
  const [successMessage, setSuccessMessage] = useState<string | null>(null);

  useEffect(() => {
    if (!token || !currentGymId || !classId) return;

    let cancelled = false;
    const client = createApiClient({ token });

    setIsLoadingBookings(true);
    setBookingsError(null);

    client
      .get<GetClassBookingsResponse>(
        `/api/gyms/${currentGymId}/classes/${classId}/bookings`,
      )
      .then((response) => {
        if (!cancelled) {
          setSlots(buildSlotsFromBookings(response.bookings));
        }
      })
      .catch((err) => {
        if (!cancelled) {
          const msg = err instanceof Error ? err.message : i18n.t('classes.attendance.failedLoad');
          setBookingsError(msg);
        }
      })
      .finally(() => {
        if (!cancelled) {
          setIsLoadingBookings(false);
        }
      });

    return () => {
      cancelled = true;
    };
  }, [token, currentGymId, classId]);

  const markedPresentCount = slots.filter((s) => s.present).length;
  const markedAbsentCount = slots.filter((s) => !s.present).length;

  const handleToggle = (athleteUserId: string, present: boolean) => {
    setSlots((prev) =>
      prev.map((s) => (s.athleteUserId === athleteUserId ? { ...s, present } : s)),
    );
    setSuccessMessage(null);
    setSubmitError(null);
  };

  const allPresent = slots.length > 0 && slots.every((s) => s.present);

  const handleSelectAll = () => {
    setSlots((prev) => prev.map((s) => ({ ...s, present: !allPresent })));
    setSuccessMessage(null);
    setSubmitError(null);
  };

  const handleSubmit = async () => {
    if (!token || !currentGymId || !classId) return;

    setIsSubmitting(true);
    setSubmitError(null);
    setSuccessMessage(null);

    const attendanceRecords: AttendanceRecordDto[] = slots.map((s) => ({
      athleteUserId: s.athleteUserId,
      present: s.present,
    }));

    const body: MarkAttendanceDto = {
      classId,
      attendanceRecords,
    };

    try {
      const client = createApiClient({ token });
      await client.post<MarkAttendanceResponse>(
        `/api/gyms/${currentGymId}/classes/${classId}/attendance`,
        body,
      );
      setSuccessMessage(t('classes.attendance.submitted'));
    } catch (err) {
      // A 400 here is the lifecycle invariant: attendance requires in_progress
      // or completed. The shared 400 copy ("check your details") is wrong — the
      // coach's selections are fine, the class simply has not started.
      if (err instanceof ApiError && err.status === 400) {
        setSubmitError(t('classes.attendance.notStarted'));
        return;
      }
      const msg = err instanceof Error ? err.message : t('classes.attendance.failedSubmit');
      setSubmitError(msg);
    } finally {
      setIsSubmitting(false);
    }
  };

  const headerTitle = scheduledDate && scheduledTime
    ? t('classes.attendance.headerTitle', { when: formatDayMonthTime(scheduledDate, scheduledTime) })
    : classTypeName ?? t('classes.markAttendance');

  // ─── Mobile Layout ─────────────────────────────────────────────────────────

  if (isMobile) {
    const ms = mobileStyles;
    return (
      <View style={ms.root} testID="mark-attendance-screen">
        <SafeScreen style={{ flex: 1 }} extraTopPadding={Space.base}>
          <ScrollView
            style={ms.main}
            contentContainerStyle={ms.scrollContent}
            showsVerticalScrollIndicator={false}>
            {/* Header */}
            <View style={ms.header}>
              <View style={ms.headerLeading}>
                <NavButton activeItem="coach-classes" />
                <Pressable style={ms.backBtn} onPress={() => router.back()}>
                  <Icon name="back" size={18} tone="muted" />
                  <Text size="body" tone="muted">{t('common.back')}</Text>
                </Pressable>
              </View>
              <Text size="screen" weight="bold" tone="strong" numberOfLines={2}>{headerTitle}</Text>
            </View>

            {/* Subheader with Select All */}
            <View style={ms.subHeaderRow}>
              <Text size="meta" tone="muted">
                {t('classes.athleteBookedMany', { n: isLoadingBookings ? bookedCountNum : slots.length })}
              </Text>
              {slots.length > 0 && !isLoadingBookings ? (
                <Pressable testID="select-all-btn" style={ms.selectAllBtn} onPress={handleSelectAll}>
                  <Text size="meta" weight="semibold" tone="strong">
                    {allPresent ? t('classes.attendance.deselectAll') : t('classes.attendance.selectAll')}
                  </Text>
                </Pressable>
              ) : null}
            </View>

            {/* Attendance card */}
            <View style={ms.attendanceCard}>
              {isLoadingBookings ? (
                <View style={ms.emptyState}>
                  <ActivityIndicator size="small" color={Ink.muted} />
                </View>
              ) : bookingsError !== null ? (
                <View style={ms.emptyState}>
                  <Text size="meta" tone={Ink.muted} style={{ textAlign: 'center' }}>{bookingsError}</Text>
                </View>
              ) : slots.length === 0 ? (
                <View style={ms.emptyState}>
                  <Text size="title" weight="semibold" tone="muted" style={{ textAlign: 'center' }}>
                    {t('classes.attendance.noAthletes')}
                  </Text>
                </View>
              ) : (
                slots.map((slot, index) => (
                  <MobileAthleteRow
                    key={slot.athleteUserId}
                    slot={slot}
                    onToggle={handleToggle}
                    isFirst={index === 0}
                  />
                ))
              )}

              {/* Feedback — Clean Ink has no success role; a quiet meta line marks it saved. */}
              {successMessage !== null && (
                <View style={ms.feedbackRow}>
                  <Text size="meta" tone="muted">{successMessage}</Text>
                </View>
              )}
              {submitError !== null && (
                <View style={ms.feedbackRow}>
                  <Text size="meta" tone={Status.danger}>{submitError}</Text>
                </View>
              )}

              {/* Footer count */}
              {slots.length > 0 && !isLoadingBookings ? (
                <View style={ms.footerRow}>
                  <Text size="meta" tone="muted">
                    {t('classes.attendance.markedPresent', { present: markedPresentCount, total: slots.length })}
                  </Text>
                </View>
              ) : null}

              {/* Submit */}
              {slots.length > 0 && !isLoadingBookings && (
                <Button
                  testID="submit-attendance-btn"
                  label={t('classes.attendance.submit')}
                  variant="primary"
                  loading={isSubmitting}
                  onPress={handleSubmit}
                />
              )}
            </View>
          </ScrollView>
        </SafeScreen>
        <MobileTabBar />
      </View>
    );
  }

  // ─── Desktop Layout ────────────────────────────────────────────────────────

  return (
    <View style={styles.root} testID="mark-attendance-screen">
      <DesktopNav activeItem="coach-classes" />
      <SafeScreen style={styles.main} applyTopInset={false}>
        {/* Header */}
        <View style={styles.header}>
          <Pressable style={styles.backBtn} onPress={() => router.back()}>
            <Icon name="back" size={18} tone="muted" />
            <Text size="body" tone="muted">{t('classes.attendance.backToDetails')}</Text>
          </Pressable>
          <View style={styles.headerTitleWrap}>
            <Text size="screen" weight="bold" tone="strong" numberOfLines={1}>{headerTitle}</Text>
          </View>
          <View style={styles.headerSpacer} />
        </View>

        {/* Info Card */}
        <View style={styles.infoCard}>
          {classTypeName ? (
            <View style={styles.infoItem}>
              <Text size="label" weight="semibold" tone="faint" upper>{t('classes.label.classType')}</Text>
              <Text size="body" weight="medium">{classTypeName}</Text>
            </View>
          ) : null}
          {scheduledDate && scheduledTime ? (
            <View style={styles.infoItem}>
              <Text size="label" weight="semibold" tone="faint" upper>{t('classes.label.dateTime')}</Text>
              <Text size="body" weight="medium">{formatDayMonthTime(scheduledDate, scheduledTime)}</Text>
            </View>
          ) : null}
          {spaceName ? (
            <View style={styles.infoItem}>
              <Text size="label" weight="semibold" tone="faint" upper>{t('classes.label.space')}</Text>
              <Text size="body" weight="medium">{spaceName}</Text>
            </View>
          ) : null}
          <View style={styles.infoItem}>
            <Text size="label" weight="semibold" tone="faint" upper>{t('classes.label.status')}</Text>
            <StatusChip tone={STATE_CHIP_TONE[classState]} label={stateLabel(classState)} />
          </View>
        </View>

        {/* Summary stat cards */}
        <View style={styles.statsRow}>
          <StatCard label={t('classes.attendance.statBooked')} value={bookedCountNum} />
          <StatCard label={t('classes.attendance.statPresent')} value={markedPresentCount} />
          <StatCard label={t('classes.attendance.statAbsent')} value={markedAbsentCount} />
        </View>

        {/* Attendance card */}
        <View style={styles.attendanceCard}>
          {/* Section header */}
          <View style={styles.sectionHeader}>
            <Text size="title" weight="semibold">{t('classes.bookings.attendanceList')}</Text>
            <StatusChip
              tone="neutral"
              label={t('classes.bookings.nBooked', { n: isLoadingBookings ? bookedCountNum : slots.length })}
            />
          </View>

          {isLoadingBookings ? (
            <View style={styles.emptyState}>
              <ActivityIndicator size="small" color={Ink.muted} />
            </View>
          ) : bookingsError !== null ? (
            <View style={styles.emptyState}>
              <Text size="meta" tone={Ink.muted} style={{ textAlign: 'center' }}>{bookingsError}</Text>
            </View>
          ) : slots.length === 0 ? (
            <View style={styles.emptyState}>
              <Text size="title" weight="semibold" tone="muted">{t('classes.attendance.noAthletes')}</Text>
            </View>
          ) : (
            <View style={styles.table}>
              {/* Table header */}
              <View style={styles.tableHeader}>
                <View style={styles.colAthlete}>
                  <Text size="label" weight="semibold" tone="faint" upper>{t('classes.label.athlete')}</Text>
                </View>
                <View style={styles.colStatus}>
                  <Text size="label" weight="semibold" tone="faint" upper>{t('classes.label.status')}</Text>
                </View>
              </View>

              {/* Athlete rows */}
              <ScrollView showsVerticalScrollIndicator={false} style={styles.tableBody}>
                {slots.map((slot) => (
                  <AthleteRow key={slot.athleteUserId} slot={slot} onToggle={handleToggle} />
                ))}
              </ScrollView>
            </View>
          )}

          {/* Feedback — Clean Ink has no success role; a quiet meta line marks it saved. */}
          {successMessage !== null && (
            <View style={styles.feedbackRow}>
              <Text size="meta" tone="muted">{successMessage}</Text>
            </View>
          )}
          {submitError !== null && (
            <View style={styles.feedbackRow}>
              <Text size="meta" tone={Status.danger}>{submitError}</Text>
            </View>
          )}

          {/* Submit */}
          {slots.length > 0 && !isLoadingBookings && (
            <View style={styles.submitWrap}>
              <Button
                testID="submit-attendance-btn"
                label={t('classes.attendance.submit')}
                variant="primary"
                loading={isSubmitting}
                onPress={handleSubmit}
              />
            </View>
          )}
        </View>
      </SafeScreen>
    </View>
  );
}
