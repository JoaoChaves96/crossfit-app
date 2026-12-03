import React, { useCallback, useState } from 'react';
import { formatDate } from '@/utils/format-date';
import { useTranslation } from 'react-i18next';
import { formatTimeOfDay } from '@/utils/datetime';
import i18n from '@/i18n';
import {
  ActivityIndicator,
  ScrollView,
  TouchableOpacity,
  View,
} from 'react-native';
import { styles } from '@/screen-styles/schedule-dashboard.styles';
import { useFocusEffect, useRouter } from 'expo-router';
import { useRefreshOnAppActive } from '@/hooks/useRefreshOnAppActive';
import { useAuth } from '@/hooks/useAuth';
import { useGym } from '@/hooks/useGym';
import { useResponsiveLayout } from '@/hooks/useResponsiveLayout';
import { SafeScreen } from '@/components/SafeScreen';
import { Text, Icon, SegmentedToggle } from '@/components/cleanink';
import { Ink, Accent, Space, Status } from '@/constants/design';
import { createApiClient } from '@/utils/api-client';
import { components } from '@/types/api.gen';
import { OwnerSidebar, OWNER_NAV_ITEMS } from '@/components/OwnerSidebar';
import { OwnerNavDrawer } from '@/components/OwnerNavDrawer';
import { NotificationBell } from '@/components/NotificationBell';

// ─── Types ────────────────────────────────────────────────────────────────────

type GymClass = components['schemas']['ClassScheduleItemDto'];
type ApiClassesResponse = components['schemas']['GetClassScheduleResponseDto'];

type ViewMode = 'week' | 'list';

// ─── Helpers ──────────────────────────────────────────────────────────────────

function getWeekStart(date: Date): Date {
  const d = new Date(date);
  const day = d.getDay();
  // Monday = start of week
  const diff = day === 0 ? -6 : 1 - day;
  d.setDate(d.getDate() + diff);
  d.setHours(0, 0, 0, 0);
  return d;
}

function addDays(date: Date, days: number): Date {
  const d = new Date(date);
  d.setDate(d.getDate() + days);
  return d;
}

function formatWeekLabel(start: Date): string {
  const end = addDays(start, 6);
  const opts: Intl.DateTimeFormatOptions = { month: 'short', day: 'numeric' };
  return `${formatDate(start, opts, 'en-US')} — ${formatDate(end, opts, 'en-US')}, ${end.getFullYear()}`;
}

/**
 * A local calendar day as `YYYY-MM-DD`, built from local getters.
 *
 * Not `toISOString().slice(0, 10)`: that converts to UTC first, so a local
 * midnight east of UTC reports the previous day.
 */
function toDayKey(date: Date): string {
  return `${date.getFullYear()}-${String(date.getMonth() + 1).padStart(2, '0')}-${String(date.getDate()).padStart(2, '0')}`;
}

/**
 * The calendar day a class is scheduled on, as `YYYY-MM-DD`.
 *
 * `scheduledDate` is a calendar day with no instant, so it is compared as a
 * string and never parsed. `new Date('2026-08-15')` is UTC midnight, and reading
 * that with local getters returns the 14th anywhere west of UTC — which put
 * classes in the previous day's column. Same reasoning as utils/datetime.ts.
 */
function classDayKey(scheduledDate: string): string {
  return scheduledDate.slice(0, 10);
}

// Keys, not labels: the words are resolved at render so a language switch applies.
const DAY_KEYS = ['mon', 'tue', 'wed', 'thu', 'fri', 'sat', 'sun'] as const;

// ─── Class Card (desktop grid) ──────────────────────────────────────────────────

interface ClassCardProps {
  gymClass: GymClass;
  onPress: () => void;
}

function ClassCard({ gymClass, onPress }: ClassCardProps) {
  const { t } = useTranslation();
  const isFull = gymClass.bookedCount >= gymClass.capacity;
  return (
    <TouchableOpacity
      testID={`class-card-${gymClass.id}`}
      activeOpacity={0.75}
      onPress={onPress}
      style={styles.classCard}>
      <Text size="meta" weight="semibold" tone="strong">
        {formatTimeOfDay(gymClass.scheduledTime)}
      </Text>
      <Text size="meta" weight="semibold" tone="strong">{gymClass.classTypeName}</Text>
      {gymClass.coachName ? (
        <Text size="label" tone="muted">{t('owner.schedule.coach', { name: gymClass.coachName })}</Text>
      ) : null}
      <Text testID={`class-card-${gymClass.id}-spots`} size="label" tone={isFull ? Status.danger : 'muted'}>
        {t('owner.schedule.spots', { booked: gymClass.bookedCount, capacity: gymClass.capacity })}
      </Text>
    </TouchableOpacity>
  );
}

// ─── Day Column ───────────────────────────────────────────────────────────────

interface DayColumnProps {
  dayLabel: string;
  dayDate: number;
  /** The column's calendar day, `YYYY-MM-DD`. Identifies the column to tests. */
  dayKey: string;
  classes: GymClass[];
  onClassPress: (classId: string) => void;
}

function DayColumn({ dayLabel, dayDate, dayKey, classes, onClassPress }: DayColumnProps) {
  const { t } = useTranslation();
  return (
    <View testID={`day-column-${dayKey}`} style={styles.dayColumn}>
      <View style={styles.dayHeader}>
        <Text size="label" weight="semibold" tone="faint" upper>{dayLabel}</Text>
        <Text size="title" weight="bold" tone="strong">{dayDate}</Text>
      </View>
      {classes.length === 0 ? (
        <View style={styles.emptyDayCard}>
          <Text size="meta" tone="faint">{t('owner.schedule.noClasses')}</Text>
        </View>
      ) : (
        classes.map((cls) => (
          <ClassCard key={cls.id} gymClass={cls} onPress={() => onClassPress(cls.id)} />
        ))
      )}
    </View>
  );
}

// ─── List View Row ────────────────────────────────────────────────────────────

function ListRow({ gymClass }: { gymClass: GymClass }) {
  const { t } = useTranslation();
  const isFull = gymClass.bookedCount >= gymClass.capacity;
  return (
    <View style={styles.listRow}>
      <View style={styles.listRowMain}>
        <Text size="body" weight="semibold" tone="strong">{gymClass.classTypeName}</Text>
        <Text size="meta" tone="muted">
          {formatTimeOfDay(gymClass.scheduledTime)}
          {gymClass.coachName ? `  •  ${t('owner.schedule.coach', { name: gymClass.coachName })}` : ''}
        </Text>
      </View>
      <Text size="body" weight="medium" tone={isFull ? Status.danger : 'muted'}>
        {gymClass.bookedCount}/{gymClass.capacity}
      </Text>
    </View>
  );
}

// ─── Mobile Day Strip ───────────────────────────────────────────────────────────

interface MobileDayStripProps {
  weekDays: Date[];
  selectedDayIdx: number;
  onSelectDay: (idx: number) => void;
}

function MobileDayStrip({ weekDays, selectedDayIdx, onSelectDay }: MobileDayStripProps) {
  const { t } = useTranslation();
  return (
    <View style={styles.dayStrip}>
      {weekDays.map((day, idx) => {
        const isActive = idx === selectedDayIdx;
        return (
          <TouchableOpacity
            key={day.toISOString().slice(0, 10)}
            testID={`day-pill-${idx}`}
            style={[styles.dayPill, isActive && styles.dayPillActive]}
            onPress={() => onSelectDay(idx)}
            activeOpacity={0.8}>
            <Text size="label" weight="medium" tone={isActive ? Accent.on : 'muted'}>
              {t(`datetime.weekdayShort.${DAY_KEYS[idx]}`)}
            </Text>
            <Text size="body" weight="bold" tone={isActive ? Accent.on : 'strong'}>
              {day.getDate()}
            </Text>
          </TouchableOpacity>
        );
      })}
    </View>
  );
}

// ─── Mobile Class Card (full-width) ─────────────────────────────────────────────

interface MobileClassCardProps {
  gymClass: GymClass;
  onPress: () => void;
}

function MobileClassCard({ gymClass, onPress }: MobileClassCardProps) {
  const { t } = useTranslation();
  const isFull = gymClass.bookedCount >= gymClass.capacity;
  const metaParts = [
    gymClass.spaceName,
    gymClass.duration ? t('classes.durationMin', { n: gymClass.duration }) : null,
  ].filter(Boolean);

  return (
    <TouchableOpacity activeOpacity={0.75} onPress={onPress} style={styles.mobileClassCard}>
      <View style={styles.mobileClassCardTop}>
        <Text size="lead" weight="bold" tone="strong">
          {formatTimeOfDay(gymClass.scheduledTime)}
        </Text>
        <Text size="body" weight="medium" tone={isFull ? Status.danger : 'muted'}>
          {gymClass.bookedCount}/{gymClass.capacity}
        </Text>
      </View>
      <Text size="title" weight="semibold" tone="strong">{gymClass.classTypeName}</Text>
      <Text size="meta" tone="muted">
        {gymClass.coachName ? t('owner.schedule.coach', { name: gymClass.coachName }) : t('owner.schedule.noCoach')}
      </Text>
      {metaParts.length > 0 ? (
        <Text size="meta" tone="muted">{metaParts.join(' · ')}</Text>
      ) : null}
    </TouchableOpacity>
  );
}

// ─── Main Screen ──────────────────────────────────────────────────────────────

export default function ScheduleDashboard() {
  const router = useRouter();
  const { t } = useTranslation();
  const { token } = useAuth();
  const { currentGymId } = useGym();
  const { isMobile } = useResponsiveLayout();
  const [drawerOpen, setDrawerOpen] = useState(false);

  const [weekStart, setWeekStart] = useState<Date>(() => getWeekStart(new Date()));
  const [viewMode, setViewMode] = useState<ViewMode>('week');
  const [selectedDayIdx, setSelectedDayIdx] = useState<number>(() => (new Date().getDay() + 6) % 7); // today, Monday-first
  const [classes, setClasses] = useState<GymClass[]>([]);
  const [isLoading, setIsLoading] = useState(false);
  const [error, setError] = useState<string | null>(null);

  const fetchClasses = useCallback(async () => {
    if (!token || !currentGymId) return;

    setIsLoading(true);
    setError(null);

    try {
      const client = createApiClient({ token });
      // Only the visible week is requested; paging the week refetches, so the
      // whole schedule is never pulled down to be filtered in memory.
      const startDate = toDayKey(weekStart);
      const endDate = toDayKey(addDays(weekStart, 6));
      const data = await client.get<ApiClassesResponse>(
        `/api/gyms/${currentGymId}/schedule?startDate=${startDate}&endDate=${endDate}`
      );
      setClasses(data.classes ?? []);
    } catch (err) {
      const msg = err instanceof Error ? err.message : i18n.t('tabs.schedule.failedLoad');
      setError(msg);
    } finally {
      setIsLoading(false);
    }
  }, [token, currentGymId, weekStart]);

  // On focus, not on mount. Create/edit-class return here with `router.back()`,
  // which leaves this screen mounted — a mount-only effect meant the owner came
  // back to a schedule that did not contain the class they had just created.
  useFocusEffect(
    useCallback(() => {
      fetchClasses();
    }, [fetchClasses])
  );

  useRefreshOnAppActive(fetchClasses);

  const weekDays = Array.from({ length: 7 }, (_, i) => addDays(weekStart, i));

  // Group classes by day within the current week. Day keys are compared as
  // strings on both sides, so no calendar day is ever routed through an instant.
  const classesByDay: GymClass[][] = weekDays.map((day) => {
    const key = toDayKey(day);
    return classes
      .filter((cls) => classDayKey(cls.scheduledDate) === key)
      .sort((a, b) => a.scheduledTime.localeCompare(b.scheduledTime));
  });

  // Sorted list for list view (current week only). `YYYY-MM-DD` sorts and
  // compares lexicographically, which is why no parsing is needed here either.
  const firstDayKey = toDayKey(weekStart);
  const lastDayKey = toDayKey(addDays(weekStart, 6));
  const weekClasses = classes
    .filter((cls) => {
      const key = classDayKey(cls.scheduledDate);
      return key >= firstDayKey && key <= lastDayKey;
    })
    .sort((a, b) => {
      const dateCompare = classDayKey(a.scheduledDate).localeCompare(classDayKey(b.scheduledDate));
      return dateCompare !== 0 ? dateCompare : a.scheduledTime.localeCompare(b.scheduledTime);
    });

  const handlePrevWeek = () => setWeekStart((d) => addDays(d, -7));
  const handleNextWeek = () => setWeekStart((d) => addDays(d, 7));

  const handleSidebarNav = (key: string) => {
    setDrawerOpen(false);
    const target = OWNER_NAV_ITEMS.find((item) => item.key === key);
    if (target?.route) router.push(target.route as never);
  };

  const handleClassPress = (classId: string) =>
    router.push(`/class-management?classId=${classId}` as never);

  const renderContent = () => {
    if (isLoading) {
      return (
        <View style={styles.loadingContainer}>
          <ActivityIndicator size="large" color={Ink.strong} />
        </View>
      );
    }

    if (error) {
      return (
        <View style={styles.errorContainer}>
          <Text size="body" tone={Status.danger} style={{ textAlign: 'center' }}>{error}</Text>
          <TouchableOpacity style={styles.retryBtn} onPress={fetchClasses}>
            <Text size="body" tone="strong">{t('common.retry')}</Text>
          </TouchableOpacity>
        </View>
      );
    }

    if (viewMode === 'list') {
      return (
        <ScrollView style={styles.listContainer} showsVerticalScrollIndicator={false}>
          {weekClasses.length === 0 ? (
            <View style={styles.emptyListContainer}>
              <Text size="body" tone="faint">{t('owner.schedule.noClassesWeek')}</Text>
            </View>
          ) : (
            weekClasses.map((cls) => <ListRow key={cls.id} gymClass={cls} />)
          )}
        </ScrollView>
      );
    }

    if (isMobile) {
      const dayClasses = classesByDay[selectedDayIdx] ?? [];
      return (
        <View style={{ flex: 1 }}>
          <MobileDayStrip
            weekDays={weekDays}
            selectedDayIdx={selectedDayIdx}
            onSelectDay={setSelectedDayIdx}
          />
          <ScrollView showsVerticalScrollIndicator={false} contentContainerStyle={styles.mobileCardList}>
            {dayClasses.length === 0 ? (
              <View style={styles.mobileEmptyDay}>
                <Text size="body" tone="faint">{t('tabs.schedule.emptyTitle')}</Text>
              </View>
            ) : (
              dayClasses.map((cls) => (
                <MobileClassCard
                  key={cls.id}
                  gymClass={cls}
                  onPress={() => handleClassPress(cls.id)}
                />
              ))
            )}
          </ScrollView>
        </View>
      );
    }

    return (
      <ScrollView
        horizontal
        showsHorizontalScrollIndicator={false}
        contentContainerStyle={styles.gridContainer}>
        {weekDays.map((day, dayIdx) => {
          const dayKey = toDayKey(day);
          return (
            <DayColumn
              key={dayKey}
              dayKey={dayKey}
              dayLabel={t(`datetime.weekdayShort.${DAY_KEYS[dayIdx]}`).toUpperCase()}
              dayDate={day.getDate()}
              classes={classesByDay[dayIdx]}
              onClassPress={handleClassPress}
            />
          );
        })}
      </ScrollView>
    );
  };

  return (
    <View style={styles.root}>
      {!isMobile && <OwnerSidebar activeItem="schedule" onNavigate={handleSidebarNav} />}

      {/* Mobile drawer */}
      {isMobile && (
        <OwnerNavDrawer visible={drawerOpen} onClose={() => setDrawerOpen(false)}>
          <OwnerSidebar activeItem="schedule" onNavigate={handleSidebarNav} />
        </OwnerNavDrawer>
      )}

      <SafeScreen style={[styles.main, isMobile && styles.mainMobile]} applyTopInset={isMobile} extraTopPadding={Space.base}>
        {/* Header */}
        <View style={[styles.header, isMobile && styles.headerMobile]}>
          <View style={styles.headerLeft}>
            {isMobile && (
              <TouchableOpacity
                testID="hamburger-btn"
                style={styles.hamburgerBtn}
                onPress={() => setDrawerOpen(true)}>
                <Icon name="menu" size={24} tone="strong" />
              </TouchableOpacity>
            )}
            <Text size="screen" weight="bold" tone="strong">
              {isMobile ? t('nav.schedule') : t('owner.schedule.titleDesktop')}
            </Text>
            {!isMobile && <Text size="meta" tone="muted">{t('owner.schedule.subtitle')}</Text>}
          </View>
          {isMobile ? (
            <View style={{ flexDirection: 'row', alignItems: 'center' }}>
              <NotificationBell />
              <TouchableOpacity
                testID="create-class-btn"
                style={styles.createIconBtn}
                onPress={() => router.push('/create-class' as never)}>
                <Icon name="add" size={26} tone={Accent.base} />
              </TouchableOpacity>
            </View>
          ) : (
            <TouchableOpacity
              testID="create-class-btn"
              style={styles.createBtn}
              onPress={() => router.push('/create-class' as never)}>
              <Icon name="add" size={18} tone={Accent.on} />
              <Text size="body" weight="semibold" tone={Accent.on}>{t('owner.schedule.createClass')}</Text>
            </TouchableOpacity>
          )}
        </View>

        {/* Toolbar */}
        {isMobile ? (
          <View style={styles.weekNavMobile}>
            <TouchableOpacity testID="week-nav-prev-btn" style={styles.navArrowBtnMobile} onPress={handlePrevWeek}>
              <Icon name="back" size={20} tone="muted" />
            </TouchableOpacity>
            <Text size="body" weight="semibold" tone="strong">{formatWeekLabel(weekStart)}</Text>
            <TouchableOpacity testID="week-nav-next-btn" style={styles.navArrowBtnMobile} onPress={handleNextWeek}>
              <Icon name="chevronForward" size={20} tone="muted" />
            </TouchableOpacity>
          </View>
        ) : (
          <View style={styles.toolbar}>
            <View style={styles.weekNav}>
              <TouchableOpacity testID="week-nav-prev-btn" style={styles.navArrowBtn} onPress={handlePrevWeek}>
                <Icon name="back" size={18} tone="muted" />
              </TouchableOpacity>
              <Text size="body" weight="semibold" tone="strong">{formatWeekLabel(weekStart)}</Text>
              <TouchableOpacity testID="week-nav-next-btn" style={styles.navArrowBtn} onPress={handleNextWeek}>
                <Icon name="chevronForward" size={18} tone="muted" />
              </TouchableOpacity>
            </View>

            <View style={styles.viewToggle}>
              <SegmentedToggle<ViewMode>
                options={[
                  { value: 'week', label: t('tabs.schedule.week') },
                  { value: 'list', label: t('owner.schedule.list') },
                ]}
                value={viewMode}
                onChange={setViewMode}
              />
            </View>
          </View>
        )}

        {/* Content */}
        {renderContent()}
      </SafeScreen>
    </View>
  );
}
