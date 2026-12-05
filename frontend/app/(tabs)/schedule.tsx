/*
 * ─── Clean Ink · Athlete Schedule (restyle pilot) ────────────────────────────
 * THESIS: a booking app that feels calm and effortless, not a POC. Monochrome
 *   discipline + one confident accent; it refuses the flat gray-on-white,
 *   emoji-as-icon POC look this screen inherited.
 * OWN-WORLD: white surface on a #F5F5F5 ground, near-black ink (#1A1A1A) with a
 *   disciplined neutral ramp and #E8E8E8 hairlines; ONE muted-crimson accent
 *   (#E23B4E) on the primary action + active chips only; deeper red (#B3261E)
 *   for destructive/urgent. Hanken Grotesk throughout. Drawn Ionicons, no emoji.
 * STORY: athlete opens to a clean schedule, scans classes by time + a quiet
 *   spots indicator, and books with one confident crimson action.
 * FIRST VIEWPORT: compact header, Week/Day segmented toggle + class-type chips
 *   (active = crimson), quiet day separators, a vertical list of smooth class
 *   cards (time + type, coach/space/spots metadata, status chip, one action).
 * FORM: mobile list / desktop 3-col grid; ranked #1 of the surface's structures.
 * FINISH: unreviewed and undocumented is unfinished; this build ends with the
 *   finish review, the verdict, and DESIGN.md.
 */
import React, { useCallback, useMemo, useRef, useState } from 'react';
import { formatDate } from '@/utils/format-date';
import {
  View,
  FlatList,
  Pressable,
  TouchableOpacity,
  ActivityIndicator,
  ScrollView,
  GestureResponderEvent,
} from 'react-native';
import { useRouter, useFocusEffect } from 'expo-router';
import { useTranslation } from 'react-i18next';
import { useAuth } from '@/hooks/useAuth';
import { NoPlanNotice, isNoPlanError } from '@/components/NoPlanNotice';
import { useGym } from '@/hooks/useGym';
import { createApiClient } from '@/utils/api-client';
import { showConfirm, showError } from '@/utils/alert';
import { components } from '@/types/api.gen';
import { Space, Accent, Ink, Status } from '@/constants/design';
import { formatTimeRange, todayInZone } from '@/utils/datetime';
import { DayStrip } from '@/components/DayStrip';
import { useResponsiveLayout } from '@/hooks/useResponsiveLayout';
import { useRefreshOnAppActive } from '@/hooks/useRefreshOnAppActive';
import { useRefreshEvery } from '@/hooks/useRefreshEvery';
import { DesktopTopNav } from '@/components/DesktopTopNav';
import { NotificationBell } from '@/components/NotificationBell';
import { GymMenu } from '@/components/GymMenu';
import { NavButton } from '@/components/NavButton';
import { SafeScreen } from '@/components/SafeScreen';
import {
  Text,
  Icon,
  StatusChip,
  ChipTone,
  Button,
  FilterChips,
} from '@/components/cleanink';
import { styles, desktopStyles } from '@/screen-styles/schedule.styles';

// ─── Types ────────────────────────────────────────────────────────────────────
type ClassScheduleItem = components['schemas']['ClassScheduleItemDto'];
type UserBookingItem = components['schemas']['UserBookingItemDto'];
type GetClassScheduleResponse = components['schemas']['GetClassScheduleResponseDto'];
type GetUserBookingsResponse = components['schemas']['GetUserBookingsResponseDto'];

type BookingStatus = 'booked' | 'waitlisted' | 'open' | 'full';

// Statuses derived from a non-published lifecycle state. These are display-only
// and never offer a booking/waitlist action.
type LifecycleStatus = 'closed' | 'in_progress' | 'completed';

// The full set of statuses a schedule card can render.
type CardStatus = BookingStatus | LifecycleStatus;

interface EnrichedClass extends ClassScheduleItem {
  userBookingStatus: CardStatus;
  userBookingId?: string;
}

// ─── Status → chip config ───────────────────────────────────────────────────
// Chip labels are unchanged from the incumbent screen (tests assert on them);
// only the visual world changes. Tone maps into the Clean Ink status roles:
// open = muted green; booked/waitlisted = crimson wash (both are the athlete's
// own held spot, a positive personal state); full = deeper danger red (a
// blocking, unavailable state); lifecycle states = neutral.
const CHIP_CONFIG: Record<CardStatus, { tone: ChipTone; labelKey: string }> = {
  open: { tone: 'open', labelKey: 'tabs.schedule.chipOpen' },
  booked: { tone: 'accent', labelKey: 'tabs.schedule.chipBooked' },
  waitlisted: { tone: 'accent', labelKey: 'tabs.schedule.chipWaitlisted' },
  full: { tone: 'danger', labelKey: 'tabs.schedule.chipFull' },
  closed: { tone: 'neutral', labelKey: 'tabs.schedule.chipClosed' },
  in_progress: { tone: 'neutral', labelKey: 'tabs.schedule.chipInProgress' },
  completed: { tone: 'neutral', labelKey: 'tabs.schedule.chipCompleted' },
};

// ─── Controls config ──────────────────────────────────────────────────────────
const ALL_FILTER = 'All';
const CANONICAL_CLASS_TYPES = ['CrossFit', 'Gymnastics', 'Hyrox'] as const;

// Calendar-day arithmetic on "YYYY-MM-DD" strings (UTC, so no timezone drift).
function addDaysIso(iso: string, n: number): string {
  const d = new Date(`${iso}T00:00:00Z`);
  d.setUTCDate(d.getUTCDate() + n);
  return d.toISOString().slice(0, 10);
}

// Monday-start week containing `iso`. shortcut: not locale-aware.
function weekDaysOf(iso: string): string[] {
  const monday = addDaysIso(iso, -((new Date(`${iso}T00:00:00Z`).getUTCDay() + 6) % 7));
  return Array.from({ length: 7 }, (_, i) => addDaysIso(monday, i));
}

// ─── Helpers ──────────────────────────────────────────────────────────────────
// Format a "YYYY-MM-DD" schedule date into a human separator label.
// Parses the parts explicitly to avoid UTC-vs-local off-by-one shifts.
function formatDateLabel(iso: string): string {
  const [year, month, day] = iso.split('-').map(Number);
  const date = new Date(year, month - 1, day);
  return formatDate(date, { weekday: 'long', month: 'short', day: 'numeric' }, 'en-US');
}

/**
 * "2026-09-01" → "Sep 1, 2026".
 *
 * Task 8 sends a bare day string. Formatted in UTC deliberately: a
 * `YYYY-MM-DD` string parses as UTC midnight, so a local-timezone format would
 * render the previous day for anyone west of Greenwich.
 */
function formatCutoffDate(day: string): string {
  return formatDate(`${day}T00:00:00.000Z`, {
    month: 'short',
    day: 'numeric',
    year: 'numeric',
    timeZone: 'UTC',
  }, 'en-US');
}

// Group classes (already sorted by date then time) into consecutive date
// buckets so the schedule can render one separator per real day.
function groupByDate(items: EnrichedClass[]): { date: string; items: EnrichedClass[] }[] {
  const groups: { date: string; items: EnrichedClass[] }[] = [];
  for (const item of items) {
    const last = groups[groups.length - 1];
    if (last && last.date === item.scheduledDate) {
      last.items.push(item);
    } else {
      groups.push({ date: item.scheduledDate, items: [item] });
    }
  }
  return groups;
}

// Maps a non-published lifecycle state to its display-only status.
function lifecycleStatusFor(state: ClassScheduleItem['state']): LifecycleStatus {
  switch (state) {
    case 'booking_closed':
      return 'closed';
    case 'in_progress':
      return 'in_progress';
    default:
      // 'completed' (and any other non-published, non-bookable state)
      return 'completed';
  }
}

// Derives the card status, mirroring class-details gating: a user's own
// booking (booked/waitlisted) is always reflected regardless of lifecycle
// state; open/full booking actions are only offered for `published` classes;
// non-published classes with no user booking render a display-only lifecycle
// status.
function deriveBookingStatus(
  cls: ClassScheduleItem,
  bookingMap: Map<string, UserBookingItem>
): { status: CardStatus; bookingId?: string } {
  const booking = bookingMap.get(cls.id);
  if (booking) {
    return { status: booking.status as BookingStatus, bookingId: booking.id };
  }
  if (cls.state !== 'published') {
    return { status: lifecycleStatusFor(cls.state) };
  }
  if (cls.bookedCount >= cls.capacity) {
    return { status: 'full' };
  }
  return { status: 'open' };
}

// ─── Card action button ─────────────────────────────────────────────────────
interface CardActionButtonProps {
  status: CardStatus;
  onBook: () => void;
  onCancel: () => void;
  onWaitlist: () => void;
  isCancelling: boolean;
  /** The class is past `published`: an own booking can no longer be cancelled. */
  notPublished: boolean;
  /** Past published but not over: say why the button is gone (nothing once completed). */
  showClosedNote: boolean;
}

function CardActionButton({
  status,
  notPublished,
  showClosedNote,
  onBook,
  onCancel,
  onWaitlist,
  isCancelling,
}: CardActionButtonProps) {
  const { t } = useTranslation();
  const stopAndCall = (handler: () => void) => (e: GestureResponderEvent) => {
    e.stopPropagation();
    handler();
  };

  // Non-published lifecycle states are display-only: no booking/waitlist action.
  if (status === 'closed' || status === 'in_progress' || status === 'completed') {
    return null;
  }

  if (notPublished && (status === 'booked' || status === 'waitlisted')) {
    return showClosedNote ? (
      <Text size="meta" tone={Ink.muted}>{t('tabs.schedule.cancelClosed')}</Text>
    ) : null;
  }

  if (status === 'booked') {
    return (
      <Button
        variant="danger"
        label={t('tabs.schedule.cancelBooking')}
        loading={isCancelling}
        onPress={stopAndCall(onCancel)}
      />
    );
  }

  if (status === 'waitlisted') {
    return (
      <Button
        variant="quiet"
        label={t('tabs.schedule.leaveWaitlist')}
        loading={isCancelling}
        onPress={stopAndCall(onCancel)}
      />
    );
  }

  if (status === 'full') {
    return <Button variant="quiet" label={t('tabs.schedule.joinWaitlist')} onPress={stopAndCall(onWaitlist)} />;
  }

  // open
  return <Button variant="primary" label={t('tabs.schedule.bookClass')} onPress={stopAndCall(onBook)} />;
}

// ─── Class card ───────────────────────────────────────────────────────────────
interface ClassCardProps {
  item: EnrichedClass;
  onPress: () => void;
  /** Book / join-waitlist go to the class details, where athletes (and staff) book. */
  onBook: () => void;
  onCancel: () => void;
  isCancelling: boolean;
}

function ClassCard({ item, onPress, onBook, onCancel, isCancelling }: ClassCardProps) {
  const { t } = useTranslation();
  const isFull = item.userBookingStatus === 'full';
  const spotsText = isFull
    ? t('tabs.schedule.fullWaitlistOpen')
    : t('tabs.schedule.spots', { booked: item.bookedCount, capacity: item.capacity });

  return (
    <Pressable testID={`athlete-class-card-${item.id}`} style={styles.card} onPress={onPress}>
      {/* Top row: time + class type on the left, status chip on the right */}
      <View style={styles.cardTop}>
        <View style={{ gap: Space.hair, flex: 1 }}>
          <Text size="lead" weight="bold" tracking="tight">
            {formatTimeRange(item.scheduledTime, item.duration)}
          </Text>
          <Text size="title" weight="semibold" tracking="snug">
            {item.classTypeName}
          </Text>
        </View>
        <StatusChip
          tone={CHIP_CONFIG[item.userBookingStatus].tone}
          label={t(CHIP_CONFIG[item.userBookingStatus].labelKey)}
        />
      </View>

      {/* Quiet metadata: spots, space, coach */}
      <View style={styles.cardMeta}>
        <View
          style={styles.detailRow}
          testID={`athlete-class-card-${item.id}-spots`}>
          <Icon name="people" size={15} tone={isFull ? Status.danger : Ink.faint} />
          <Text size="meta" weight={isFull ? 'semibold' : 'regular'} tone={isFull ? Status.danger : Ink.muted}>
            {spotsText}
          </Text>
        </View>
        {item.spaceName ? (
          <View style={styles.detailRow}>
            <Icon name="place" size={15} tone={Ink.faint} />
            <Text size="meta" tone={Ink.muted}>{item.spaceName}</Text>
          </View>
        ) : null}
        <View style={styles.detailRow}>
          <Icon name="coach" size={15} tone={Ink.faint} />
          <Text size="meta" tone={Ink.muted}>{item.coachName}</Text>
        </View>
      </View>

      {/* Action */}
      <CardActionButton
        status={item.userBookingStatus}
        onBook={onBook}
        onCancel={onCancel}
        onWaitlist={onBook}
        isCancelling={isCancelling}
        notPublished={item.state !== 'published'}
        showClosedNote={item.state === 'booking_closed' || item.state === 'in_progress'}
      />
    </Pressable>
  );
}

// ─── Desktop Grid ─────────────────────────────────────────────────────────────
interface DesktopGridProps {
  classes: EnrichedClass[];
  onClassPress: (classId: string) => void;
  onBookPress: (classId: string) => void;
  onCancelBooking: (classId: string, bookingId: string) => void;
  cancellingBookingId: string | null;
}

function DesktopGrid({ classes, onClassPress, onBookPress, onCancelBooking, cancellingBookingId }: DesktopGridProps) {
  const columns: EnrichedClass[][] = [[], [], []];
  classes.forEach((item, index) => {
    columns[index % 3].push(item);
  });

  return (
    <View style={desktopStyles.cardGrid}>
      {columns.map((col, colIdx) => (
        <View key={colIdx} style={desktopStyles.gridCol}>
          {col.map((item) => (
            <ClassCard
              key={item.id}
              item={item}
              onPress={() => onClassPress(item.id)}
              onBook={() => onBookPress(item.id)}
              onCancel={() => {
                if (item.userBookingId) {
                  onCancelBooking(item.id, item.userBookingId);
                }
              }}
              isCancelling={cancellingBookingId === item.userBookingId}
            />
          ))}
        </View>
      ))}
    </View>
  );
}

function formatWeekRange(weekDays: string[]): string {
  const fmt = (iso: string) => {
    const [y, m, d] = iso.split('-').map(Number);
    return formatDate(new Date(y, m - 1, d), { month: 'short', day: 'numeric' }, 'en-US');
  };
  return `${fmt(weekDays[0])} – ${fmt(weekDays[6])}`;
}

// ─── Controls (week stepper + day strip + class-type filter chips) ──────────────────────
interface ScheduleControlsProps {
  anchorIso: string;
  todayIso: string;
  markedDays: Set<string>;
  onAnchorChange: (iso: string) => void;
  typeFilters: string[];
  activeFilter: string;
  onFilterChange: (filter: string) => void;
  containerStyle?: object;
}

function ScheduleControls({
  anchorIso,
  todayIso,
  markedDays,
  onAnchorChange,
  typeFilters,
  activeFilter,
  onFilterChange,
  containerStyle,
}: ScheduleControlsProps) {
  const { t } = useTranslation();
  const weekDays = weekDaysOf(anchorIso);
  return (
    <View style={[styles.controls, containerStyle]}>
      <View style={styles.stepper}>
        <Pressable
          testID="schedule-prev-week"
          accessibilityRole="button"
          accessibilityLabel={t('tabs.schedule.prevWeek')}
          hitSlop={Space.sm}
          onPress={() => onAnchorChange(addDaysIso(anchorIso, -7))}>
          <Icon name="back" size={22} tone={Ink.strong} />
        </Pressable>
        <View style={styles.stepperLabel}>
          <Text size="body" weight="semibold" tone={Ink.strong}>
            {formatWeekRange(weekDays)}
          </Text>
          {/* Always mounted so the row keeps its height; hidden while already on today. */}
          <Pressable
            testID="schedule-today"
            accessibilityRole="button"
            disabled={anchorIso === todayIso}
            accessibilityElementsHidden={anchorIso === todayIso}
            importantForAccessibility={anchorIso === todayIso ? 'no-hide-descendants' : 'auto'}
            style={anchorIso === todayIso ? { opacity: 0 } : undefined}
            onPress={() => onAnchorChange(todayIso)}>
            <Text size="meta" weight="semibold" tone={Ink.muted}>{t('tabs.schedule.today')}</Text>
          </Pressable>
        </View>
        <Pressable
          testID="schedule-next-week"
          accessibilityRole="button"
          accessibilityLabel={t('tabs.schedule.nextWeek')}
          hitSlop={Space.sm}
          onPress={() => onAnchorChange(addDaysIso(anchorIso, 7))}>
          <Icon name="chevronForward" size={22} tone={Ink.strong} />
        </Pressable>
      </View>
      <DayStrip days={weekDays} selected={anchorIso} marked={markedDays} onSelect={onAnchorChange} />
      <FilterChips
        options={typeFilters}
        active={activeFilter}
        onChange={onFilterChange}
        testIDPrefix="schedule-chip"
        labels={{ [ALL_FILTER]: t('tabs.schedule.filterAll') }}
      />
    </View>
  );
}

// ─── Screen ───────────────────────────────────────────────────────────────────
function MobileHeader({ gymName, right }: { gymName?: string; right?: React.ReactNode }) {
  return (
    <SafeScreen style={styles.header} extraTopPadding={Space.md}>
      <View style={styles.headerLeft}>
        <NavButton activeItem="schedule" />
        <GymMenu gymName={gymName} />
      </View>
      <View style={styles.headerRight}>
        <NotificationBell />
        {right}
      </View>
    </SafeScreen>
  );
}

export default function ScheduleScreen() {
  const { t } = useTranslation();
  const router = useRouter();
  const { token, user, isLoading: authLoading } = useAuth();
  const { currentGymId, isLoading: gymLoading } = useGym();
  const { isDesktop } = useResponsiveLayout();
  const isStaff = user?.role === 'owner' || user?.role === 'coach';
  const isOwner = user?.role === 'owner';

  const [classes, setClasses] = useState<EnrichedClass[]>([]);
  // Undefined, not a placeholder: the schedule response names the gym, and
  // until it answers the menu names it from the gym list instead. Seeding this
  // with a stand-in only meant the header showed a fake name first and the real
  // one a moment later.
  const [gymName, setGymName] = useState<string | undefined>(undefined);
  const [planExpiresAt, setPlanExpiresAt] = useState<string | null>(null);
  const [gymTimezone, setGymTimezone] = useState<string | undefined>(undefined);
  const [isLoading, setIsLoading] = useState(true);
  // Full-screen spinner is for the first load only. Refocus refetches keep the
  // existing list on screen (refreshed in place) so tab switches don't flicker.
  const hasLoadedRef = useRef(false);
  const [error, setError] = useState<string | null>(null);
  const [noPlan, setNoPlan] = useState(false);
  const [cancellingBookingId, setCancellingBookingId] = useState<string | null>(null);
  // null = follow today (which depends on the gym's zone, known once the schedule loads).
  const [pickedIso, setPickedIso] = useState<string | null>(null);
  const [activeFilter, setActiveFilter] = useState<string>(ALL_FILTER);

  // Today as "YYYY-MM-DD" in the GYM's zone: class dates are the gym's wall
  // clock, so the device's date can be a day off. Until the schedule answers
  // there is no zone, and no classes to focus either, so the device date is a
  // harmless placeholder.
  const todayIso = useMemo(() => {
    if (gymTimezone) return todayInZone(gymTimezone);
    const now = new Date();
    const pad = (n: number) => String(n).padStart(2, '0');
    return `${now.getFullYear()}-${pad(now.getMonth() + 1)}-${pad(now.getDate())}`;
  }, [gymTimezone]);

  // Available class-type chips: "All" + canonical design set + any extra types
  // present in the loaded data, de-duplicated and order-stable.
  const typeFilters = useMemo(() => {
    const dataTypes = classes.map((c) => c.classTypeName).filter(Boolean);
    const ordered = [...CANONICAL_CLASS_TYPES, ...dataTypes];
    const unique = Array.from(new Set(ordered));
    return [ALL_FILTER, ...unique];
  }, [classes]);

  // Classes passing the active class-type chip (All shows everything).
  const typeFilteredClasses = useMemo(() => {
    return classes.filter(
      (cls) => activeFilter === ALL_FILTER || cls.classTypeName === activeFilter,
    );
  }, [classes, activeFilter]);

  // Only the selected day's classes are listed. The anchor is today until the
  // athlete steps a week or picks a day; the strip's dots show where the rest are.
  const anchorIso = pickedIso ?? todayIso;
  const visibleClasses = useMemo(
    () => typeFilteredClasses.filter((c) => c.scheduledDate === anchorIso),
    [typeFilteredClasses, anchorIso],
  );

  const markedDays = useMemo(() => new Set(typeFilteredClasses.map((c) => c.scheduledDate)), [typeFilteredClasses]);

  // Consecutive date buckets for rendering one separator per real day.
  const dateGroups = useMemo(() => groupByDate(visibleClasses), [visibleClasses]);

  const fetchData = useCallback(async () => {
    if (authLoading || gymLoading || !token || !currentGymId) {
      setIsLoading(false);
      return;
    }

    try {
      if (!hasLoadedRef.current) setIsLoading(true);
      setError(null);
      setNoPlan(false);

      const client = createApiClient({ token });

      const [scheduleResponse, bookingsResponse] = await Promise.all([
        client.get<GetClassScheduleResponse>(`/api/gyms/${currentGymId}/classes`),
        client.get<GetUserBookingsResponse>('/api/me/bookings'),
      ]);

      const bookingMap = new Map<string, UserBookingItem>();
      bookingsResponse.bookings.forEach((booking) => {
        bookingMap.set(booking.classId, booking);
      });

      const enrichedClasses: EnrichedClass[] = scheduleResponse.classes.map((cls) => {
        const { status, bookingId } = deriveBookingStatus(cls, bookingMap);
        return { ...cls, userBookingStatus: status, userBookingId: bookingId };
      });

      setClasses(enrichedClasses);
      if (scheduleResponse.gymName) setGymName(scheduleResponse.gymName);
      setGymTimezone(scheduleResponse.timezone);
      setPlanExpiresAt(scheduleResponse.planExpiresAt ?? null);
    } catch (err) {
      const message = err instanceof Error ? err.message : t('tabs.schedule.failedLoad');
      setNoPlan(isNoPlanError(err));
      setError(message);
    } finally {
      hasLoadedRef.current = true;
      setIsLoading(false);
    }
  }, [authLoading, gymLoading, token, currentGymId, t]);

  useFocusEffect(
    useCallback(() => {
      fetchData();
    }, [fetchData])
  );

  // Also refetch when the app returns to the foreground while this screen is the
  // one on display — focus alone won't fire if no navigation happened on resume.
  useRefreshOnAppActive(fetchData);
  // Booking closes on a one-minute server tick; keep the cards honest while open.
  useRefreshEvery(fetchData);

  const handleBookPress = (classId: string) => {
    if (!currentGymId) return;
    router.push({ pathname: '/class-details', params: { gymId: currentGymId, classId } });
  };

  const handleClassPress = (classId: string) => {
    if (!currentGymId) return;
    // Staff open the class's management screen; they book themselves from the card buttons.
    if (isStaff) {
      router.push(`/class-management?classId=${classId}` as never);
      return;
    }
    router.push({ pathname: '/class-details', params: { gymId: currentGymId, classId } });
  };

  const createBtn = isOwner ? (
    <TouchableOpacity
      testID="create-class-btn"
      style={styles.createIconBtn}
      onPress={() => router.push('/create-class' as never)}>
      <Icon name="add" size={26} tone={Accent.base} />
    </TouchableOpacity>
  ) : undefined;

  const desktopCreate = isOwner ? (
    <View style={desktopStyles.createRow}>
      <Button
        testID="create-class-btn"
        label={t('owner.schedule.createClass')}
        icon="add"
        onPress={() => router.push('/create-class' as never)}
      />
    </View>
  ) : null;

  const handleCancelBooking = (classId: string, bookingId: string) => {
    showConfirm(
      t('tabs.schedule.cancelBooking'),
      t('tabs.schedule.cancelBookingMessage'),
      [
        { text: t('tabs.schedule.keepBooking'), style: 'cancel', onPress: () => {} },
        {
          text: t('tabs.schedule.cancelBooking'),
          style: 'destructive',
          onPress: async () => {
            try {
              setCancellingBookingId(bookingId);
              const client = createApiClient({ token: token! });
              await client.delete(`/api/gyms/${currentGymId}/classes/bookings/${bookingId}`);
              await fetchData();
            } catch (err) {
              const message = err instanceof Error ? err.message : t('tabs.schedule.failedCancel');
              showError(t('tabs.schedule.cancellationError'), message);
            } finally {
              setCancellingBookingId(null);
            }
          },
        },
      ]
    );
  };

  // ── Render states ──────────────────────────────────────────────────────────
  if (!token || !currentGymId) {
    return (
      <View style={isDesktop ? desktopStyles.screen : styles.screen}>
        {isDesktop && <DesktopTopNav />}
        <View style={styles.centeredState}>
          <Text size="body" tone={Ink.muted} style={{ textAlign: 'center' }}>
            {t('tabs.schedule.selectGymLogin')}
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
        {/* The header renders here too, and it carries the gym name so the menu
            inside it can offer the other gyms. Without it, a caller who
            switched into a gym they cannot read — no active plan there, which
            answers 403 — had no control left on screen and no way back except
            logging out. The state that strands you is exactly the state that
            needs the way out. */}
        {isDesktop ? <DesktopTopNav /> : (
          <MobileHeader gymName={gymName} right={createBtn} />
        )}
        <View style={styles.centeredState}>
          {noPlan ? <NoPlanNotice /> : (
            <Text testID="schedule-error" size="body" tone={Status.danger} style={{ textAlign: 'center' }}>{error}</Text>
          )}
        </View>
      </View>
    );
  }

  // Quiet explanation for why the schedule stops where it does. No accent, no
  // CTA — athlete-side renewal is not in this scope.
  const cutoffNote = planExpiresAt ? (
    <View style={styles.cutoffNote}>
      <Text size="meta" tone={Ink.faint} style={{ textAlign: 'center' }}>
        {t('tabs.schedule.cutoffNote', { date: formatCutoffDate(planExpiresAt) })}
      </Text>
    </View>
  ) : null;

  const emptyMessage =
    activeFilter !== ALL_FILTER
      ? t('tabs.schedule.noMatch')
      : t(anchorIso === todayIso ? 'tabs.schedule.noClassesDay' : 'tabs.schedule.noClassesOther');

  // ── Date separator ─────────────────────────────────────────────────────────
  const renderDateSeparator = (iso: string) => (
    <View testID={`day-section-${iso}`} style={styles.dateSep}>
      <Text size="meta" weight="semibold" tone={Ink.strong} upper tracking="wide">
        {formatDateLabel(iso)}
      </Text>
      <View style={styles.dateLine} />
    </View>
  );

  // ── Empty state ─────────────────────────────────────────────────────────────
  if (classes.length === 0) {
    return (
      <View style={isDesktop ? desktopStyles.screen : styles.screen}>
        {isDesktop ? <DesktopTopNav /> : (
          <MobileHeader gymName={gymName} right={createBtn} />
        )}
        {isDesktop && <View style={desktopStyles.emptyCreate}>{desktopCreate}</View>}
        <View style={styles.emptyContainer}>
          <View style={styles.emptyIconCircle}>
            <Icon name="calendar" size={30} tone={Ink.faint} />
          </View>
          <Text size="title" weight="bold" tracking="snug">{t('tabs.schedule.emptyTitle')}</Text>
          <Text size="body" tone={Ink.muted} style={styles.emptyDesc}>
            {t('tabs.schedule.emptyDesc')}
          </Text>
        </View>
        {cutoffNote}
      </View>
    );
  }

  // ── Desktop layout ─────────────────────────────────────────────────────────
  if (isDesktop) {
    return (
      <View style={desktopStyles.screen}>
        <DesktopTopNav />
        <View style={desktopStyles.contentArea}>
          <View style={desktopStyles.innerWrap}>
            {desktopCreate}
            <ScheduleControls
              anchorIso={anchorIso}
              todayIso={todayIso}
              markedDays={markedDays}
              onAnchorChange={setPickedIso}
              typeFilters={typeFilters}
              activeFilter={activeFilter}
              onFilterChange={setActiveFilter}
              containerStyle={desktopStyles.controls}
            />
            <ScrollView showsVerticalScrollIndicator={false} style={{ flex: 1 }}>
              {dateGroups.length === 0 ? (
                <View style={styles.filteredEmpty}>
                  <Text size="body" tone={Ink.faint} style={{ textAlign: 'center' }}>
                    {emptyMessage}
                  </Text>
                </View>
              ) : (
                dateGroups.map((group) => (
                  <View key={group.date}>
                    {renderDateSeparator(group.date)}
                    <DesktopGrid
                      classes={group.items}
                      onClassPress={handleClassPress}
                      onBookPress={handleBookPress}
                      onCancelBooking={handleCancelBooking}
                      cancellingBookingId={cancellingBookingId}
                    />
                  </View>
                ))
              )}
              {cutoffNote}
            </ScrollView>
          </View>
        </View>
      </View>
    );
  }

  // ── Mobile list ────────────────────────────────────────────────────────────
  const header = (
    <MobileHeader gymName={gymName} right={createBtn} />
  );

  const controls = (
    <ScheduleControls
      anchorIso={anchorIso}
      todayIso={todayIso}
      markedDays={markedDays}
      onAnchorChange={setPickedIso}
      typeFilters={typeFilters}
      activeFilter={activeFilter}
      onFilterChange={setActiveFilter}
    />
  );

  // Flatten date groups into a single list interleaving separators and cards so
  // one FlatList renders per-day headers without a nested-list perf warning.
  type ListRow =
    | { kind: 'separator'; date: string }
    | { kind: 'class'; item: EnrichedClass };
  const listRows: ListRow[] = [];
  for (const group of dateGroups) {
    listRows.push({ kind: 'separator', date: group.date });
    for (const item of group.items) {
      listRows.push({ kind: 'class', item });
    }
  }

  return (
    <View style={styles.screen}>
      {header}
      <FlatList
        data={listRows}
        keyExtractor={(row) => (row.kind === 'separator' ? `sep-${row.date}` : row.item.id)}
        contentContainerStyle={styles.listContent}
        ListHeaderComponent={controls}
        ListFooterComponent={cutoffNote}
        ListEmptyComponent={
          <View style={styles.filteredEmpty}>
            <Text size="body" tone={Ink.faint} style={{ textAlign: 'center' }}>
              {emptyMessage}
            </Text>
          </View>
        }
        renderItem={({ item: row }) =>
          row.kind === 'separator' ? (
            renderDateSeparator(row.date)
          ) : (
            <ClassCard
              item={row.item}
              onPress={() => handleClassPress(row.item.id)}
              onBook={() => handleBookPress(row.item.id)}
              onCancel={() => {
                if (row.item.userBookingId) {
                  handleCancelBooking(row.item.id, row.item.userBookingId);
                }
              }}
              isCancelling={cancellingBookingId === row.item.userBookingId}
            />
          )
        }
      />
    </View>
  );
}
