/*
 * ─── Clean Ink · Athlete My Bookings (restyle) ───────────────────────────────
 * Direct sibling of the schedule pilot: same card language, same white-surface
 * hairline header, same segmented control, same empty/loading/error treatment,
 * same responsive registers (mobile single-column list / desktop centered grid).
 * Only the visual world changes — data fetching, handlers, copy, and
 * lifecycle/tenant logic are preserved exactly. No emoji as UI; drawn Ionicons.
 */
import React, { useEffect, useState, useCallback, useRef } from 'react';
import {
  View,
  FlatList,
  ActivityIndicator,
  ScrollView,
} from 'react-native';
import { useRouter, useFocusEffect } from 'expo-router';
import { useTranslation } from 'react-i18next';
import type { TFunction } from 'i18next';
import { useAuth } from '@/hooks/useAuth';
import { NoPlanNotice, isNoPlanError } from '@/components/NoPlanNotice';
import { useGym } from '@/hooks/useGym';
import { createApiClient } from '@/utils/api-client';
import { showConfirm, showError } from '@/utils/alert';
import { components } from '@/types/api.gen';
import { Space, Accent, Ink, Status } from '@/constants/design';
import { SafeScreen } from '@/components/SafeScreen';
import { formatShortDate, formatTime12h } from '@/utils/datetime';
import { useRefreshOnAppActive } from '@/hooks/useRefreshOnAppActive';
import { useRefreshEvery } from '@/hooks/useRefreshEvery';
import { useResponsiveLayout } from '@/hooks/useResponsiveLayout';
import { DesktopTopNav } from '@/components/DesktopTopNav';
import { NotificationBell } from '@/components/NotificationBell';
import { NavButton } from '@/components/NavButton';
import {
  Text,
  Icon,
  StatusChip,
  ChipTone,
  Button,
  SegmentedToggle,
} from '@/components/cleanink';
import { styles, desktopStyles } from '@/screen-styles/my-bookings.styles';


// ─── Types ─────────────────────────────────────────────────────────────────────
type ClassScheduleItem = components['schemas']['ClassScheduleItemDto'];
type UserBookingItem = components['schemas']['UserBookingItemDto'];
type GetClassScheduleResponse = components['schemas']['GetClassScheduleResponseDto'];
type GetUserBookingsResponse = components['schemas']['GetUserBookingsResponseDto'];

type FilterTab = 'upcoming' | 'past';

interface BookingWithClassDetails extends ClassScheduleItem {
  bookingId: string;
  bookingStatus: UserBookingItem['status'];
  waitlistPosition: number | null;
}

// ─── Status → chip config ───────────────────────────────────────────────────────
// Chip labels are unchanged from the incumbent screen; only the visual world
// changes. Tones map into the Clean Ink status roles, matching the schedule
// pilot's CHIP_CONFIG for the shared states: booked/waitlisted = crimson wash
// (the athlete's own held spot, a positive personal state); in-progress =
// neutral. The my-bookings-only past states map by intent: attended = muted
// green (positive), did-not-attend = neutral.
interface ChipConfig {
  tone: ChipTone;
  label: string;
}

function getUpcomingChipConfig(
  t: TFunction,
  bookingStatus: UserBookingItem['status'],
  classState: ClassScheduleItem['state'],
  waitlistPosition: number | null,
): ChipConfig {
  if (classState === 'in_progress') {
    return { tone: 'neutral', label: t('tabs.bookings.chipInProgress') };
  }
  if (bookingStatus === 'waitlisted') {
    const label = waitlistPosition != null
      ? t('tabs.bookings.chipWaitlistedN', { position: waitlistPosition })
      : t('tabs.bookings.chipWaitlisted');
    return { tone: 'accent', label };
  }
  return { tone: 'accent', label: t('tabs.bookings.chipBooked') };
}

function getPastChipConfig(t: TFunction, classState: ClassScheduleItem['state']): ChipConfig {
  if (classState === 'completed') {
    return { tone: 'open', label: t('tabs.bookings.chipAttended') };
  }
  return { tone: 'neutral', label: t('tabs.bookings.chipCancelled') };
}

// ─── Card metadata (date · time / space / coach) ────────────────────────────────
function CardMeta({ item }: { item: BookingWithClassDetails }) {
  const { t } = useTranslation();
  return (
    <View style={styles.cardMeta}>
      <View style={styles.detailRow}>
        <Icon name="calendar" size={15} tone={Ink.faint} />
        <Text size="meta" tone={Ink.muted} style={styles.detailText}>
          {formatShortDate(item.scheduledDate)} · {formatTime12h(item.scheduledTime)}
        </Text>
      </View>
      {item.spaceName ? (
        <View style={styles.detailRow}>
          <Icon name="place" size={15} tone={Ink.faint} />
          <Text size="meta" tone={Ink.muted} style={styles.detailText}>{item.spaceName}</Text>
        </View>
      ) : null}
      <View style={styles.detailRow}>
        <Icon name="coach" size={15} tone={Ink.faint} />
        <Text size="meta" tone={Ink.muted} style={styles.detailText}>{t('tabs.bookings.coach', { name: item.coachName })}</Text>
      </View>
    </View>
  );
}

// ─── Upcoming card ──────────────────────────────────────────────────────────────
interface UpcomingCardProps {
  item: BookingWithClassDetails;
  isCancelling: boolean;
  onViewDetails: () => void;
  onCancel: () => void;
}

function UpcomingCard({ item, isCancelling, onViewDetails, onCancel }: UpcomingCardProps) {
  const { t } = useTranslation();
  const chipConfig = getUpcomingChipConfig(t, item.bookingStatus, item.state, item.waitlistPosition);
  const isWaitlisted = item.bookingStatus === 'waitlisted';

  // Cancelling is a `published`-only action, not merely a not-in-progress one.
  // `CancelBooking` rejects any class past `published` permanently (see
  // DECISIONS.md → the waitlist is inert from `booking_closed` on, and
  // USER_JOURNEYS.md Step 4: "athlete can no longer book or cancel"), so a
  // Cancel offered at `booking_closed` is a button whose only outcome is an
  // error toast. Don't offer what the backend will always refuse.
  const canCancel = item.state === 'published';

  return (
    <View style={styles.card} testID={`booking-card-${item.id}`}>
      <View style={styles.cardTop}>
        <View style={styles.cardTitleWrap}>
          <Text size="title" weight="semibold" tracking="snug">{item.classTypeName}</Text>
        </View>
        <StatusChip {...chipConfig} />
      </View>

      <CardMeta item={item} />

      <View style={styles.cardActions}>
        <View style={styles.actionItem}>
          <Button variant="quiet" label={t('tabs.bookings.viewDetails')} onPress={onViewDetails} />
        </View>
        {(item.state === 'booking_closed' || item.state === 'in_progress') && (
          <Text size="meta" tone={Ink.muted}>{t('tabs.schedule.cancelClosed')}</Text>
        )}
        {canCancel && (
          <View style={styles.actionItem}>
            <Button
              testID={`booking-cancel-btn-${item.id}`}
              variant={isWaitlisted ? 'quiet' : 'danger'}
              label={isWaitlisted ? t('tabs.bookings.leaveWaitlist') : t('tabs.bookings.cancel')}
              loading={isCancelling}
              onPress={onCancel}
            />
          </View>
        )}
      </View>
    </View>
  );
}

// ─── Past card ────────────────────────────────────────────────────────────────
interface PastCardProps {
  item: BookingWithClassDetails;
  gymId: string;
  onViewDetails: () => void;
  onLogResult: () => void;
}

function PastCard({ item, onViewDetails, onLogResult }: PastCardProps) {
  const { t } = useTranslation();
  const chipConfig = getPastChipConfig(t, item.state);
  const attended = item.state === 'completed';
  const isCancelledCard = !attended;

  return (
    <View
      style={[styles.card, isCancelledCard && styles.cardCancelled]}
      testID={`booking-card-${item.id}`}
    >
      <View style={styles.cardTop}>
        <View style={styles.cardTitleWrap}>
          <Text
            size="title"
            weight="semibold"
            tracking="snug"
            tone={isCancelledCard ? Ink.faint : Ink.strong}
          >
            {item.classTypeName}
          </Text>
        </View>
        <StatusChip {...chipConfig} />
      </View>

      <CardMeta item={item} />

      {attended ? (
        <View style={styles.attendedRow}>
          <Icon name="check" size={15} tone={Status.open} />
          <Text size="meta" weight="medium" tone={Status.open}>{t('tabs.bookings.youAttended')}</Text>
        </View>
      ) : (
        <View style={styles.attendedRow}>
          <Text size="meta" weight="medium" tone={Ink.faint}>{t('tabs.bookings.didNotAttend')}</Text>
        </View>
      )}

      {attended && (
        <View style={styles.cardActions}>
          <View style={styles.actionItem}>
            <Button variant="quiet" label={t('tabs.bookings.viewDetails')} onPress={onViewDetails} />
          </View>
          {item.state === 'completed' && (
            <View style={styles.actionItem}>
              <Button
              testID={`log-result-btn-${item.id}`}
              variant="primary"
              label={t('tabs.bookings.logResult')}
              onPress={onLogResult}
            />
            </View>
          )}
        </View>
      )}
    </View>
  );
}

// ─── Filter toggle (Upcoming / Past) ─────────────────────────────────────────────
interface FilterToggleProps {
  activeTab: FilterTab;
  onTabChange: (tab: FilterTab) => void;
}

function FilterToggle({ activeTab, onTabChange }: FilterToggleProps) {
  const { t } = useTranslation();
  return (
    <SegmentedToggle<FilterTab>
      options={[
        { value: 'upcoming', label: t('tabs.bookings.upcoming') },
        { value: 'past', label: t('tabs.bookings.past') },
      ]}
      value={activeTab}
      onChange={onTabChange}
      testIDPrefix="bookings-toggle"
    />
  );
}

// ─── Empty state ────────────────────────────────────────────────────────────────
interface EmptyStateProps {
  title: string;
  description: string;
  onBrowseSchedule?: () => void;
}

function EmptyState({ title, description, onBrowseSchedule }: EmptyStateProps) {
  const { t } = useTranslation();
  return (
    <View style={styles.emptyContainer}>
      <View style={styles.emptyIconCircle}>
        <Icon name="calendar" size={30} tone={Ink.faint} />
      </View>
      <Text size="title" weight="bold" tracking="snug">{title}</Text>
      <Text size="body" tone={Ink.muted} style={styles.emptyDesc}>{description}</Text>
      {onBrowseSchedule ? (
        <View style={styles.emptyButton}>
          <Button variant="primary" label={t('tabs.bookings.browseSchedule')} onPress={onBrowseSchedule} />
        </View>
      ) : null}
    </View>
  );
}

// ─── Desktop Grid ─────────────────────────────────────────────────────────────
interface DesktopBookingGridProps {
  bookings: BookingWithClassDetails[];
  activeTab: FilterTab;
  gymId: string;
  cancellingBookingId: string | null;
  onViewDetails: (classId: string) => void;
  onCancel: (booking: BookingWithClassDetails) => void;
  onLogResult: (classId: string) => void;
}

function DesktopBookingGrid({
  bookings,
  activeTab,
  gymId,
  cancellingBookingId,
  onViewDetails,
  onCancel,
  onLogResult,
}: DesktopBookingGridProps) {
  const columns: BookingWithClassDetails[][] = [[], []];
  bookings.forEach((item, index) => {
    columns[index % 2].push(item);
  });

  return (
    <View style={desktopStyles.cardGrid}>
      {columns.map((col, colIdx) => (
        <View key={colIdx} style={desktopStyles.gridCol}>
          {col.map((item) =>
            activeTab === 'upcoming' ? (
              <UpcomingCard
                key={item.bookingId}
                item={item}
                isCancelling={cancellingBookingId === item.bookingId}
                onViewDetails={() => onViewDetails(item.id)}
                onCancel={() => onCancel(item)}
              />
            ) : (
              <PastCard
                key={item.bookingId}
                item={item}
                gymId={gymId}
                onViewDetails={() => onViewDetails(item.id)}
                onLogResult={() => onLogResult(item.id)}
              />
            )
          )}
        </View>
      ))}
    </View>
  );
}

// ─── Screen ─────────────────────────────────────────────────────────────────────
export default function MyBookingsScreen() {
  const { t } = useTranslation();
  const router = useRouter();
  const { token, isLoading: authLoading } = useAuth();
  const { currentGymId, isLoading: gymLoading } = useGym();
  const { isDesktop } = useResponsiveLayout();

  const [bookings, setBookings] = useState<BookingWithClassDetails[]>([]);
  const [isLoading, setIsLoading] = useState(true);
  const [error, setError] = useState<string | null>(null);
  const [noPlan, setNoPlan] = useState(false);
  const [cancellingBookingId, setCancellingBookingId] = useState<string | null>(null);
  const [activeTab, setActiveTab] = useState<FilterTab>('upcoming');

  const hasLoadedRef = useRef(false);

  const fetchData = useCallback(async () => {
    if (authLoading || gymLoading || !token || !currentGymId) {
      setIsLoading(false);
      return;
    }

    try {
      // Only the first load shows the spinner; later refreshes swap data silently.
      if (!hasLoadedRef.current) setIsLoading(true);
      setError(null);
      setNoPlan(false);

      const client = createApiClient({ token });

      const [scheduleResponse, bookingsResponse] = await Promise.all([
        client.get<GetClassScheduleResponse>(`/api/gyms/${currentGymId}/classes`),
        client.get<GetUserBookingsResponse>('/api/me/bookings'),
      ]);

      const classMap = new Map<string, ClassScheduleItem>();
      scheduleResponse.classes.forEach((cls) => {
        classMap.set(cls.id, cls);
      });

      const enrichedBookings: BookingWithClassDetails[] = bookingsResponse.bookings
        .map((booking) => {
          const classDetails = classMap.get(booking.classId);
          if (!classDetails) return null;
          return {
            ...classDetails,
            bookingId: booking.id,
            bookingStatus: booking.status,
            waitlistPosition: booking.waitlistPosition ?? null,
          };
        })
        .filter((b): b is BookingWithClassDetails => b !== null);

      setBookings(enrichedBookings);
    } catch (err) {
      const message = err instanceof Error ? err.message : t('tabs.bookings.failedLoad');
      setNoPlan(isNoPlanError(err));
      setError(message);
    } finally {
      hasLoadedRef.current = true;
      setIsLoading(false);
    }
  }, [authLoading, gymLoading, token, currentGymId, t]);

  useEffect(() => {
    fetchData();
  }, [fetchData]);

  useFocusEffect(
    useCallback(() => {
      fetchData();
    }, [fetchData]),
  );

  // Also refetch on foreground resume while this screen is on display — focus
  // alone won't fire if the user reopens the app without navigating.
  useRefreshOnAppActive(fetchData);
  useRefreshEvery(fetchData);

  const handleLogResult = (classId: string) => {
    if (!currentGymId) return;
    router.push({
      pathname: '/log-results',
      params: { classId, gymId: currentGymId },
    });
  };

  const handleViewDetails = (classId: string) => {
    if (!currentGymId) return;
    router.push({
      pathname: '/class-details',
      params: { gymId: currentGymId, classId },
    });
  };

  const handleBrowseSchedule = () => {
    router.push('/(tabs)/schedule' as never);
  };

  const handleCancelBooking = (booking: BookingWithClassDetails) => {
    const isWaitlisted = booking.bookingStatus === 'waitlisted';
    showConfirm(
      isWaitlisted ? t('tabs.bookings.leaveWaitlist') : t('tabs.bookings.cancelBookingTitle'),
      isWaitlisted
        ? t('tabs.bookings.leaveWaitlistMessage', { className: booking.classTypeName, date: booking.scheduledDate })
        : t('tabs.bookings.cancelBookingMessage', { className: booking.classTypeName, date: booking.scheduledDate }),
      [
        { text: isWaitlisted ? t('tabs.bookings.stayOnWaitlist') : t('tabs.bookings.keepBooking'), style: 'cancel', onPress: () => {} },
        {
          text: isWaitlisted ? t('tabs.bookings.leaveWaitlist') : t('tabs.bookings.cancelBookingConfirm'),
          style: 'destructive',
          onPress: async () => {
            try {
              setCancellingBookingId(booking.bookingId);
              const client = createApiClient({ token: token! });
              await client.delete(
                `/api/gyms/${currentGymId}/classes/bookings/${booking.bookingId}`,
              );
              await fetchData();
            } catch (err) {
              const message = err instanceof Error ? err.message : t('tabs.bookings.failedCancel');
              showError(t('tabs.bookings.cancellationError'), message);
            } finally {
              setCancellingBookingId(null);
            }
          },
        },
      ],
    );
  };

  const upcomingBookings = bookings.filter(
    (b) =>
      b.state === 'published' || b.state === 'booking_closed' || b.state === 'in_progress',
  );

  const pastBookings = bookings.filter(
    (b) => b.state === 'completed' || b.state === 'archived',
  );

  const visibleBookings = activeTab === 'upcoming' ? upcomingBookings : pastBookings;

  // ── Render states ────────────────────────────────────────────────────────────
  if (!token || !currentGymId) {
    return (
      <View style={isDesktop ? desktopStyles.screen : styles.screen}>
        {isDesktop && <DesktopTopNav />}
        <View style={styles.centeredState}>
          <Text size="body" tone={Ink.muted} style={{ textAlign: 'center' }}>
            {t('tabs.bookings.selectGymLogin')}
          </Text>
        </View>
      </View>
    );
  }

  if (isLoading) {
    return (
      <View style={isDesktop ? desktopStyles.screen : styles.screen}>
        {isDesktop && <DesktopTopNav />}
        <View style={styles.centeredState}>
          <ActivityIndicator size="large" color={Accent.base} />
        </View>
      </View>
    );
  }

  if (error) {
    return (
      <View style={isDesktop ? desktopStyles.screen : styles.screen}>
        {isDesktop && <DesktopTopNav />}
        <View style={styles.centeredState}>
          {noPlan ? <NoPlanNotice /> : (
            <Text size="body" tone={Status.danger} style={{ textAlign: 'center' }}>{error}</Text>
          )}
        </View>
      </View>
    );
  }

  // ── Desktop layout ────────────────────────────────────────────────────────
  if (isDesktop) {
    return (
      <View style={desktopStyles.screen}>
        <DesktopTopNav />
        <View style={desktopStyles.contentArea}>
          <View style={desktopStyles.innerWrap}>
            <View style={desktopStyles.headerRow}>
              <Text size="screen" weight="bold" tracking="tight">{t('tabs.bookings.title')}</Text>
              <View style={{ width: 240 }}>
                <FilterToggle activeTab={activeTab} onTabChange={setActiveTab} />
              </View>
            </View>

            {activeTab === 'upcoming' && upcomingBookings.length === 0 ? (
              <EmptyState
                title={t('tabs.bookings.emptyUpcomingTitle')}
                description={t('tabs.bookings.emptyUpcomingDesc')}
                onBrowseSchedule={handleBrowseSchedule}
              />
            ) : activeTab === 'past' && pastBookings.length === 0 ? (
              <EmptyState
                title={t('tabs.bookings.emptyPastTitle')}
                description={t('tabs.bookings.emptyPastDesc')}
              />
            ) : (
              <ScrollView showsVerticalScrollIndicator={false} style={{ flex: 1 }}>
                <DesktopBookingGrid
                  bookings={visibleBookings}
                  activeTab={activeTab}
                  gymId={currentGymId}
                  cancellingBookingId={cancellingBookingId}
                  onViewDetails={handleViewDetails}
                  onCancel={handleCancelBooking}
                  onLogResult={handleLogResult}
                />
              </ScrollView>
            )}
          </View>
        </View>
      </View>
    );
  }

  // ── Mobile layout ─────────────────────────────────────────────────────────
  return (
    <View style={styles.screen}>
      <SafeScreen style={styles.header} extraTopPadding={Space.md}>
        <View style={styles.headerLeft}>
          <NavButton activeItem="my-bookings" />
          <Text size="screen" weight="bold" tracking="tight">{t('tabs.bookings.title')}</Text>
        </View>
        <NotificationBell />
      </SafeScreen>

      <View style={styles.body}>
        <View style={styles.controls}>
          <FilterToggle activeTab={activeTab} onTabChange={setActiveTab} />
        </View>

        {activeTab === 'upcoming' && upcomingBookings.length === 0 ? (
          <EmptyState
            title={t('tabs.bookings.emptyUpcomingTitle')}
            description={t('tabs.bookings.emptyUpcomingDesc')}
            onBrowseSchedule={handleBrowseSchedule}
          />
        ) : activeTab === 'past' && pastBookings.length === 0 ? (
          <EmptyState
            title={t('tabs.bookings.emptyPastTitle')}
            description={t('tabs.bookings.emptyPastDesc')}
          />
        ) : (
          <FlatList
            data={visibleBookings}
            keyExtractor={(item) => item.bookingId}
            renderItem={({ item }) =>
              activeTab === 'upcoming' ? (
                <UpcomingCard
                  item={item}
                  isCancelling={cancellingBookingId === item.bookingId}
                  onViewDetails={() => handleViewDetails(item.id)}
                  onCancel={() => handleCancelBooking(item)}
                />
              ) : (
                <PastCard
                  item={item}
                  gymId={currentGymId}
                  onViewDetails={() => handleViewDetails(item.id)}
                  onLogResult={() => handleLogResult(item.id)}
                />
              )
            }
            contentContainerStyle={styles.listContent}
            showsVerticalScrollIndicator={false}
          />
        )}
      </View>
    </View>
  );
}
