import React, { useCallback, useEffect, useRef, useState } from 'react';
import i18n from '@/i18n';
import { useTranslation } from 'react-i18next';
import {
  View,
  ScrollView,
  Pressable,
  ActivityIndicator,
} from 'react-native';
import { useLocalSearchParams, useRouter } from 'expo-router';
import { useAuth } from '@/hooks/useAuth';
import { useGym } from '@/hooks/useGym';
import { createApiClient } from '@/utils/api-client';
import { showConfirm, showError } from '@/utils/alert';
import { components } from '@/types/api.gen';
import { Ink, Accent, Status, Space } from '@/constants/design';
import { SafeScreen } from '@/components/SafeScreen';
import { formatShortDate, formatTimeRange } from '@/utils/datetime';
import { formatResultValue, formatMetricLabel } from '@/utils/result-format';
import { useResponsiveLayout } from '@/hooks/useResponsiveLayout';
import { useRefreshOnAppActive } from '@/hooks/useRefreshOnAppActive';
import { useRefreshEvery } from '@/hooks/useRefreshEvery';
import { useNotifications } from '@/hooks/useNotifications';
import { DesktopTopNav } from '@/components/DesktopTopNav';
import { BookingsPanel } from '@/components/class-management/BookingsPanel';
import { Text, Icon, IconName, StatusChip, ChipTone, Button } from '@/components/cleanink';
import { styles, desktopStyles } from '@/screen-styles/class-details.styles';

// --- Types ---
type ClassDetailsItem = components['schemas']['ClassScheduleItemDto'];
type GetUserBookingsResponse = components['schemas']['GetUserBookingsResponseDto'];
type GetClassScheduleResponse = components['schemas']['GetClassScheduleResponseDto'];
type GetClassProgrammingResponse = components['schemas']['GetClassProgrammingResponseDto'];
type ClassBookingItem = components['schemas']['ClassBookingItemDto'];
type GetClassBookingsResponse = components['schemas']['GetClassBookingsResponseDto'];
type GetMyClassResultResponse = components['schemas']['GetMyClassResultResponseDto'];
type OwnResult = components['schemas']['ClassResultItemDto'];

type BookingStatus = 'booked' | 'waitlisted' | 'open' | 'full';

// --- Sub-components ---

function MetaRow({
  iconName,
  text,
}: {
  iconName: IconName;
  text: string;
}) {
  return (
    <View style={styles.metaRow}>
      <Icon name={iconName} size={16} tone={Ink.faint} />
      <Text size="body" tone={Ink.muted}>{text}</Text>
    </View>
  );
}

function Divider() {
  return <View style={styles.divider} />;
}

function SectionLabel({ text }: { text: string }) {
  return (
    <Text size="label" weight="semibold" tone={Ink.muted} upper tracking="wide">
      {text}
    </Text>
  );
}

function CapacitySection({
  capacity,
  bookedCount,
}: {
  capacity: number;
  bookedCount: number;
}) {
  const { t } = useTranslation();
  const fillRatio = capacity > 0 ? bookedCount / capacity : 0;
  const remaining = capacity - bookedCount;
  const pct = Math.round(fillRatio * 100);

  return (
    <View style={styles.sectionGap8}>
      <SectionLabel text={t('classes.label.capacity')} />
      <View style={styles.capacityHeader}>
        <Text size="title" weight="semibold">{`${bookedCount} / ${capacity}`}</Text>
      </View>
      {/* Monochrome fill on a sunken track — capacity reads through weight, not hue. */}
      <View style={styles.capacityBarBg}>
        <View style={[styles.capacityBarFill, { flex: fillRatio }]} />
      </View>
      <Text size="meta" tone={Ink.muted}>
        {t(remaining !== 1 ? 'classes.details.fillMany' : 'classes.details.fillOne', { pct, remaining })}
      </Text>
    </View>
  );
}

function BookingStatusSection({
  status,
  waitlistPosition,
}: {
  status: BookingStatus;
  waitlistPosition: number | null;
}) {
  const { t } = useTranslation();
  const isBooked = status === 'booked';
  const isWaitlisted = status === 'waitlisted';
  const isFull = status === 'full';

  if (!isBooked && !isWaitlisted && !isFull) return null;

  // Tone + short label mirror the schedule pilot's CHIP_CONFIG exactly:
  // booked/waitlisted = accent (the athlete's own held spot), full = danger.
  const chip: { tone: ChipTone; label: string } = isBooked
    ? { tone: 'accent', label: t('tabs.schedule.chipBooked') }
    : isWaitlisted
      ? { tone: 'accent', label: t('tabs.schedule.chipWaitlisted') }
      : { tone: 'danger', label: t('tabs.schedule.chipFull') };

  const waitlistLabel =
    waitlistPosition != null
      ? t('classes.details.waitlistPosition', { position: waitlistPosition })
      : t('classes.details.waitlisted');
  const labelText = isBooked
    ? t('classes.details.booked')
    : isFull
      ? t('classes.details.full')
      : waitlistLabel;
  const detailTone = isFull ? Status.danger : isBooked ? Ink.strong : Ink.muted;

  return (
    <View style={styles.sectionGap8}>
      <SectionLabel text={t('classes.details.bookingStatus')} />
      <View style={styles.statusRow}>
        <StatusChip tone={chip.tone} label={chip.label} />
        <Text size="body" weight="semibold" tone={detailTone} style={styles.statusText}>
          {labelText}
        </Text>
      </View>
    </View>
  );
}

function ProgrammingSection({
  content,
  isLoading,
}: {
  content: string | null;
  isLoading: boolean;
}) {
  const { t } = useTranslation();
  return (
    <View style={styles.sectionGap10}>
      <SectionLabel text={t('classes.label.programming')} />
      <Text size="body" weight="semibold" tone={Ink.muted}>WOD</Text>
      <View style={styles.programBlock}>
        {isLoading ? (
          <ActivityIndicator size="small" color={Ink.faint} />
        ) : content && content.trim().length > 0 ? (
          <Text size="body" tone={Ink.muted} style={styles.programText}>{content}</Text>
        ) : (
          <Text size="body" tone={Ink.muted} style={styles.programText}>
            {t('classes.details.noProgramming')}
          </Text>
        )}
      </View>
    </View>
  );
}

function ResultsSection({
  result,
  isLoading,
}: {
  result: OwnResult | null;
  isLoading: boolean;
}) {
  const { t } = useTranslation();
  return (
    <View style={styles.sectionGap10}>
      <SectionLabel text={t('classes.details.recentResults')} />
      {isLoading ? (
        <ActivityIndicator size="small" color={Ink.faint} />
      ) : result ? (
        <View style={styles.resultRow}>
          <Text size="body" tone={Ink.muted}>{formatMetricLabel(result.metricType)}</Text>
          <Text size="body" weight="semibold">{formatResultValue(result)}</Text>
        </View>
      ) : (
        <Text size="body" tone={Ink.muted} style={styles.programText}>{t('classes.details.noResult')}</Text>
      )}
    </View>
  );
}

// --- Loading / Error screens ---

function LoadingScreen() {
  return (
    <View style={styles.centered}>
      <ActivityIndicator size="large" color={Accent.base} />
    </View>
  );
}

function ErrorScreen({ message, onBack }: { message: string; onBack: () => void }) {
  const { t } = useTranslation();
  return (
    <View style={styles.centered}>
      <Text testID="class-details-error" size="body" tone={Status.danger} style={{ textAlign: 'center' }}>{message}</Text>
      <Button variant="quiet" label={t('classes.goBack')} onPress={onBack} />
    </View>
  );
}

// --- Main screen ---

export default function ClassDetailsScreen() {
  const { t } = useTranslation();
  const router = useRouter();
  const { token, isLoading: authLoading } = useAuth();
  const { currentGymId, isLoading: gymLoading } = useGym();
  const { classId } = useLocalSearchParams();
  const { isDesktop } = useResponsiveLayout();
  const { refresh: refreshNotifications } = useNotifications();

  const [classData, setClassData] = useState<ClassDetailsItem | null>(null);
  const [bookingStatus, setBookingStatus] = useState<BookingStatus>('open');
  const [bookingId, setBookingId] = useState<string | null>(null);
  const [waitlistPosition, setWaitlistPosition] = useState<number | null>(null);
  const [isLoading, setIsLoading] = useState(true);
  const [isSubmitting, setIsSubmitting] = useState(false);
  const [fetchError, setFetchError] = useState<string | null>(null);
  const [mutationError, setMutationError] = useState<string | null>(null);
  const [programming, setProgramming] = useState<string | null>(null);
  const [isLoadingProgramming, setIsLoadingProgramming] = useState(true);
  const [ownResult, setOwnResult] = useState<OwnResult | null>(null);
  const [isLoadingResult, setIsLoadingResult] = useState(true);
  const [roster, setRoster] = useState<ClassBookingItem[]>([]);

  const hasLoadedRef = useRef(false);

  const loadAll = useCallback(() => {
    if (authLoading || gymLoading || !token || !currentGymId || !classId) {
      setIsLoading(false);
      return;
    }

    const client = createApiClient({ token });

    const load = async () => {
      if (!hasLoadedRef.current) setIsLoading(true);
      setFetchError(null);
      try {
        const [scheduleRes, bookingsRes] = await Promise.all([
          client.get<GetClassScheduleResponse>(`/api/gyms/${currentGymId}/classes`),
          client.get<GetUserBookingsResponse>('/api/me/bookings'),
        ]);

        const found = scheduleRes.classes.find((c) => c.id === classId);
        if (!found) {
          setFetchError(i18n.t('classes.details.notFound'));
          return;
        }

        const booking = bookingsRes.bookings.find((b) => b.classId === classId);
        const resolved: BookingStatus = booking
          ? booking.status
          : found.bookedCount >= found.capacity
            ? 'full'
            : 'open';

        setClassData(found);
        setBookingStatus(resolved);
        setBookingId(booking?.id ?? null);
        setWaitlistPosition(booking?.waitlistPosition ?? null);
      } catch (err) {
        setFetchError(err instanceof Error ? err.message : i18n.t('classes.details.failedLoad'));
      } finally {
        hasLoadedRef.current = true;
        setIsLoading(false);
      }
    };

    // Programming + the athlete's own result are secondary content: a failure
    // here should not blank the whole screen, so they load independently and
    // swallow their own errors (rendering the empty/placeholder state instead).
    const loadProgramming = async () => {
      setIsLoadingProgramming(true);
      try {
        const res = await client.get<GetClassProgrammingResponse>(
          `/api/gyms/${currentGymId}/classes/${classId}/programming`,
        );
        setProgramming(res.content);
      } catch {
        setProgramming(null);
      } finally {
        setIsLoadingProgramming(false);
      }
    };

    const loadOwnResult = async () => {
      setIsLoadingResult(true);
      try {
        const res = await client.get<GetMyClassResultResponse>(
          `/api/gyms/${currentGymId}/classes/${classId}/results/me`,
        );
        setOwnResult(res.result);
      } catch {
        setOwnResult(null);
      } finally {
        setIsLoadingResult(false);
      }
    };

    // Who is booked / waitlisted is secondary too: a failure leaves the tables empty.
    const loadRoster = async () => {
      try {
        const res = await client.get<GetClassBookingsResponse>(
          `/api/gyms/${currentGymId}/classes/${classId}/bookings`,
        );
        setRoster(res.bookings);
      } catch {
        setRoster([]);
      }
    };

    load();
    loadProgramming();
    loadOwnResult();
    loadRoster();
  }, [authLoading, gymLoading, token, currentGymId, classId]);

  useEffect(() => {
    loadAll();
  }, [loadAll]);

  // Refetch class details on foreground resume — the booking/waitlist state may
  // have changed while the app was backgrounded (e.g. a waitlist promotion).
  useRefreshOnAppActive(loadAll);
  useRefreshEvery(loadAll);

  const handleBook = async () => {
    if (!token || !currentGymId || !classId) return;
    setIsSubmitting(true);
    setMutationError(null);
    try {
      const client = createApiClient({ token });
      await client.post(`/api/gyms/${currentGymId}/classes/${classId}/bookings`, {
        classId,
        gymId: currentGymId,
      });
      const bookingsRes = await client.get<GetUserBookingsResponse>('/api/me/bookings');
      const booking = bookingsRes.bookings.find((b) => b.classId === classId);
      if (booking) {
        setBookingStatus(booking.status);
        setBookingId(booking.id);
        setWaitlistPosition(booking.waitlistPosition ?? null);
      }
      // The tables show who holds a spot: pull them again now this athlete is in.
      try {
        const rosterRes = await client.get<GetClassBookingsResponse>(
          `/api/gyms/${currentGymId}/classes/${classId}/bookings`,
        );
        setRoster(rosterRes.bookings);
      } catch {
        // Secondary content: keep the previous tables.
      }
      // Booking creates a server-side notification; refresh the shared badge
      // count once so it updates deterministically rather than on next mount.
      void refreshNotifications();
    } catch (err) {
      const msg = err instanceof Error ? err.message : t('classes.details.failedBook');
      setMutationError(msg);
      showError(t('classes.details.bookingError'), msg);
    } finally {
      setIsSubmitting(false);
    }
  };

  const handleCancel = () => {
    const isWaitlisted = bookingStatus === 'waitlisted';
    showConfirm(
      isWaitlisted ? t('tabs.schedule.leaveWaitlist') : t('tabs.schedule.cancelBooking'),
      isWaitlisted
        ? t('classes.details.leaveWaitlistMessage')
        : t('tabs.schedule.cancelBookingMessage'),
      [
      { text: isWaitlisted ? t('classes.details.stayOnWaitlist') : t('tabs.schedule.keepBooking'), style: 'cancel', onPress: () => {} },
      {
        text: isWaitlisted ? t('tabs.schedule.leaveWaitlist') : t('tabs.schedule.cancelBooking'),
        style: 'destructive',
        onPress: async () => {
          if (!token || !currentGymId || !bookingId) {
            showError(t('classes.errorTitle'), t('classes.details.missingInfo'));
            return;
          }
          setIsSubmitting(true);
          setMutationError(null);
          try {
            const client = createApiClient({ token });
            await client.delete(`/api/gyms/${currentGymId}/classes/bookings/${bookingId}`);

            // Re-read the class from the server rather than re-deriving from
            // what is held here. The seat this athlete just gave up is one of
            // the seats the open/full decision is made from, and `classData`
            // still carries the pre-cancellation `bookedCount` — so deriving
            // locally told the athlete who had just freed the last spot that
            // the class was FULL, and offered them its waitlist. `loadAll`
            // refetches the schedule and /api/me/bookings together, which is
            // the same path mount and foreground-resume take.
            loadAll();
          } catch (err) {
            const msg = err instanceof Error ? err.message : t('tabs.schedule.failedCancel');
            setMutationError(msg);
            showError(t('tabs.schedule.cancellationError'), msg);
          } finally {
            setIsSubmitting(false);
          }
        },
      },
    ]);
  };

  if (isLoading) return <LoadingScreen />;
  if (fetchError || !classData) {
    return (
      <ErrorScreen
        message={fetchError ?? t('classes.details.notFound')}
        onBack={() => router.back()}
      />
    );
  }

  const isClassPublished = classData.state === 'published';
  const canBook = isClassPublished && bookingStatus === 'open';
  const canJoinWaitlist = isClassPublished && bookingStatus === 'full';
  // Cancelling and leaving the waitlist are gated on the lifecycle state too,
  // not just on holding a booking. USER_JOURNEYS.md § Step 4 is explicit — at
  // Booking Closed the "athlete can no longer book or cancel" — and
  // cancel-booking.handler refuses any class past `published` outright. Offering
  // the control anyway produced a button whose only possible outcome was an
  // error, and it is the same reasoning classStates.ts already applies to
  // programming: the backend refuses permanently, so the UI must not offer the
  // action at all rather than imply a temporary lock.
  const canCancel =
    isClassPublished && (bookingStatus === 'booked' || bookingStatus === 'waitlisted');

  const formattedDate = `${formatShortDate(classData.scheduledDate)} · ${formatTimeRange(classData.scheduledTime, classData.duration)}`;
  const coachLabel = t('classes.details.coach', { name: classData.coachName });

  // ── Action buttons (shared) ────────────────────────────────────────────────
  // Variants mirror the schedule pilot's CardActionButton: primary book,
  // danger cancel, quiet waitlist. Labels/testIDs are preserved verbatim.
  const rosterPanel = (
    <BookingsPanel
      bookedList={roster.filter((b) => b.status === 'booked')}
      waitlistedList={roster.filter((b) => b.status === 'waitlisted')}
    />
  );

  const actionButtons = (
    <View style={isDesktop ? desktopStyles.actionContainer : styles.actionContainer}>
      {(classData.state === 'booking_closed' || classData.state === 'in_progress') &&
        (bookingStatus === 'booked' || bookingStatus === 'waitlisted') && (
          <Text testID="cancel-closed-note" size="meta" tone={Ink.muted}>
            {t('tabs.schedule.cancelClosed')}
          </Text>
        )}
      {canCancel && bookingStatus === 'waitlisted' && (
        <Button
          testID="leave-waitlist-btn"
          variant="quiet"
          label={t('tabs.schedule.leaveWaitlist').toUpperCase()}
          loading={isSubmitting}
          onPress={handleCancel}
        />
      )}

      {canCancel && bookingStatus === 'booked' && (
        <Button
          testID="cancel-booking-btn"
          variant="danger"
          label={t('tabs.schedule.cancelBooking').toUpperCase()}
          loading={isSubmitting}
          onPress={handleCancel}
        />
      )}

      {canBook && (
        <Button
          testID="book-btn"
          variant="primary"
          label={t('tabs.schedule.bookClass').toUpperCase()}
          loading={isSubmitting}
          onPress={handleBook}
        />
      )}

      {canJoinWaitlist && (
        <Button
          testID="book-btn"
          variant="quiet"
          label={t('tabs.schedule.joinWaitlist').toUpperCase()}
          loading={isSubmitting}
          onPress={handleBook}
        />
      )}
    </View>
  );

  // ── Desktop layout (side-by-side) ─────────────────────────────────────────
  if (isDesktop) {
    return (
      <View style={desktopStyles.screen}>
        <DesktopTopNav />
        <ScrollView contentContainerStyle={desktopStyles.contentArea} showsVerticalScrollIndicator={false}>
          {/* Left column — class info + booking */}
          <View style={desktopStyles.leftCol}>
            {/* Back row */}
            <Pressable style={desktopStyles.backRow} onPress={() => router.back()}>
              <Icon name="back" size={20} tone={Ink.strong} />
              <Text size="body" weight="medium" tone={Ink.muted}>{t('classes.details.backToSchedule')}</Text>
            </Pressable>

            {/* Class name */}
            <Text testID="class-details-title" size="display" weight="bold" tracking="tight">{classData.classTypeName}</Text>

            {/* Meta info */}
            <View style={styles.metaGroup}>
              <MetaRow iconName="calendar" text={formattedDate} />
              <MetaRow iconName="coach" text={coachLabel} />
              {classData.spaceName ? (
                <MetaRow iconName="place" text={classData.spaceName} />
              ) : null}
            </View>

            <Divider />

            {/* Capacity */}
            <CapacitySection capacity={classData.capacity} bookedCount={classData.bookedCount} />

            <Divider />

            {/* Booking Status */}
            <BookingStatusSection status={bookingStatus} waitlistPosition={waitlistPosition} />

            {/* Action buttons in left column */}
            {actionButtons}

            {/* Mutation error inline */}
            {mutationError !== null && (
              <View style={styles.mutationErrorCard}>
                <Text size="body" weight="medium" tone={Status.danger}>{mutationError}</Text>
              </View>
            )}
          </View>

          {/* Right column — programming + results */}
          <View style={desktopStyles.rightCol}>
            <View style={desktopStyles.rightCard}>
              <ProgrammingSection content={programming} isLoading={isLoadingProgramming} />
            </View>
            <View style={desktopStyles.rightCard}>
              <ResultsSection result={ownResult} isLoading={isLoadingResult} />
            </View>
            <View style={desktopStyles.rosterRow}>{rosterPanel}</View>
          </View>
        </ScrollView>
      </View>
    );
  }

  // ── Mobile layout ──────────────────────────────────────────────────────────
  return (
    <View style={styles.screen}>
      {/* Header */}
      <SafeScreen style={styles.header} extraTopPadding={Space.md}>
        <Pressable onPress={() => router.back()} hitSlop={{ top: 8, bottom: 8, left: 8, right: 8 }}>
          <Icon name="back" size={24} tone={Ink.strong} />
        </Pressable>
        <Text size="title" weight="semibold">{t('classes.details.title')}</Text>
      </SafeScreen>

      {/* Scrollable content */}
      <ScrollView
        style={styles.scrollView}
        contentContainerStyle={styles.contentContainer}
        showsVerticalScrollIndicator={false}>

        {/* Class name */}
        <Text testID="class-details-title" size="screen" weight="bold" tracking="tight">{classData.classTypeName}</Text>

        {/* Meta info */}
        <View style={styles.metaGroup}>
          <MetaRow iconName="calendar" text={formattedDate} />
          <MetaRow iconName="coach" text={coachLabel} />
          {classData.spaceName ? (
            <MetaRow iconName="place" text={classData.spaceName} />
          ) : null}
        </View>

        <Divider />

        {/* Capacity */}
        <CapacitySection capacity={classData.capacity} bookedCount={classData.bookedCount} />

        <Divider />

        {/* Booking Status */}
        <BookingStatusSection status={bookingStatus} waitlistPosition={waitlistPosition} />

        {(canCancel || bookingStatus === 'full') && <Divider />}

        {/* Programming */}
        <ProgrammingSection content={programming} isLoading={isLoadingProgramming} />

        <Divider />

        {/* Results */}
        <ResultsSection result={ownResult} isLoading={isLoadingResult} />

        <Divider />

        {/* Who is booked and waitlisted */}
        {rosterPanel}

        {/* Mutation error inline */}
        {mutationError !== null && (
          <View style={styles.mutationErrorCard}>
            <Text size="body" weight="medium" tone={Status.danger}>{mutationError}</Text>
          </View>
        )}
      </ScrollView>

      {/* Action button */}
      {actionButtons}
    </View>
  );
}
