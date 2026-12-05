import React, { useEffect, useState } from 'react';
import i18n from '@/i18n';
import { useTranslation } from 'react-i18next';
import { formatDate } from '@/utils/format-date';
import {
  ActivityIndicator,
  Pressable,
  ScrollView,
  Switch,
  TextInput,
  View,
} from 'react-native';
import { useLocalSearchParams, useRouter } from 'expo-router';
import { useAuth } from '@/hooks/useAuth';
import { useGym } from '@/hooks/useGym';
import { useKeyboardAwareScroll } from '@/hooks/useKeyboardAwareScroll';
import { useResponsiveLayout } from '@/hooks/useResponsiveLayout';
import { SafeScreen } from '@/components/SafeScreen';
import { NavButton } from '@/components/NavButton';
import { DesktopNav } from '@/components/AppSidebar';
import { MobileTabBar } from '@/components/MobileTabBar';
import { Text, Icon, Button, StatusChip } from '@/components/cleanink';
import { Accent, Ground, Ink, Line, Space, Status } from '@/constants/design';
import { createApiClient } from '@/utils/api-client';
import { components } from '@/types/api.gen';
import { formatDayMonth, formatLongDayMonth, formatTimeRange, trimTime } from '@/utils/datetime';
import {
  stateLabel,
  STATE_NEXT_MAP,
  isProgrammingEditable,
  type ClassState,
} from '@/components/class-management/classStates';
import { StateBadge } from '@/components/class-management/ClassHeader';
import { ResultsPanel } from '@/components/class-management/ResultsPanel';
import { useClassTransition } from '@/components/class-management/useClassTransition';
import { styles, mobileStyles } from '@/screen-styles/coach-class-details.styles';

// ─── Types ────────────────────────────────────────────────────────────────────

type AddOrEditProgrammingResponse = components['schemas']['AddOrEditProgrammingResponseDto'];
type GetClassProgrammingResponse = components['schemas']['GetClassProgrammingResponseDto'];
type ClassDetail = components['schemas']['ClassScheduleItemDto'];
type ClassResultItem = components['schemas']['ClassResultItemDto'];
type GetClassResultsResponse = components['schemas']['GetClassResultsResponseDto'];

/** Minimum visible height of the auto-growing programming input, in px. */
const PROGRAMMING_INPUT_MIN_HEIGHT = 140;

// ─── Helpers ──────────────────────────────────────────────────────────────────

function formatDateTime(date: string, time: string, duration: number): string {
  return `${formatDayMonth(date)} · ${formatTimeRange(time, duration)}`;
}

function formatHeaderTitle(date: string, time: string): string {
  return i18n.t('classes.coachDetails.headerTitle', {
    when: `${formatLongDayMonth(date)} · ${trimTime(time)}`,
  });
}

function formatLastUpdated(iso: string): string {
  const date = new Date(iso);
  if (Number.isNaN(date.getTime())) return iso;
  return formatDate(date, {
    month: 'short',
    day: 'numeric',
    year: 'numeric',
    hour: 'numeric',
    minute: '2-digit',
  }, 'en-US');
}

// ─── Main Screen ──────────────────────────────────────────────────────────────

export default function CoachClassDetailsScreen() {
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
    duration: string;
    spaceName: string;
    capacity: string;
    bookedCount: string;
    state: ClassState;
  }>();

  const { classId, state } = params;

  // The route params are a snapshot that lets the screen paint at once; the
  // fetched detail replaces them, so a reload or a deep link (no params) works.
  const [detail, setDetail] = useState<ClassDetail | null>(null);
  const classTypeName = detail?.classTypeName ?? params.classTypeName;
  const scheduledDate = detail?.scheduledDate ?? params.scheduledDate;
  const scheduledTime = detail?.scheduledTime ?? params.scheduledTime;
  const spaceName = detail?.spaceName ?? params.spaceName;
  const duration = detail ? String(detail.duration) : params.duration;
  const capacityNum = detail?.capacity ?? (params.capacity ? parseInt(params.capacity, 10) : 0);
  const bookedCountNum = detail?.bookedCount ?? (params.bookedCount ? parseInt(params.bookedCount, 10) : 0);

  // The route param is a snapshot taken when the coach opened the class; a
  // transition performed here advances it, which also re-locks the programming
  // form below without needing a re-navigation.
  const [classState, setClassState] = useState<ClassState>(state ?? 'published');
  // A deep link has no `state` param, so 'published' above is a placeholder that
  // would unlock editing; hold the form until the fetched state replaces it.
  const [isDetailLoading, setIsDetailLoading] = useState(!state);
  const canEditProgramming = isProgrammingEditable(classState);

  // Programming form state — a single `content` string, held verbatim
  // (see DECISIONS.md → "Programming Content Shape").
  const [content, setContent] = useState('');
  const [loggable, setLoggable] = useState(false);
  const [inputHeight, setInputHeight] = useState(PROGRAMMING_INPUT_MIN_HEIGHT);

  // Mobile: keep the programming input AND its Save button clear of the
  // on-screen keyboard. Shared with the owner ProgrammingPanel — see
  // useKeyboardAwareScroll for why measureInWindow is required here.
  const kb = useKeyboardAwareScroll();

  // Existing programming fetch state
  const [classLoadError, setClassLoadError] = useState<string | null>(null);
  const [isProgrammingLoading, setIsProgrammingLoading] = useState(true);
  const [existingProgramming, setExistingProgramming] = useState<GetClassProgrammingResponse | null>(null);

  // The class's logged results. Coaches view them here — the owner screen they
  // used to borrow redirects coaches away (USER_JOURNEYS: coach can view results).
  const [results, setResults] = useState<ClassResultItem[]>([]);

  useEffect(() => {
    if (!token || !currentGymId || !classId) return;
    createApiClient({ token })
      .get<GetClassResultsResponse>(`/api/gyms/${currentGymId}/classes/${classId}/results`)
      .then((data) => setResults(data.results ?? []))
      .catch(() => {
        // Non-fatal, like programming: the panel shows its empty state.
      });
  }, [token, currentGymId, classId]);

  // Submission state
  const [isSubmitting, setIsSubmitting] = useState(false);
  const [submitError, setSubmitError] = useState<string | null>(null);
  const [savedProgramming, setSavedProgramming] = useState<AddOrEditProgrammingResponse | null>(null);
  const [didSave, setDidSave] = useState(false);
  const [lastUpdatedAt, setLastUpdatedAt] = useState<string | null>(null);

  useEffect(() => {
    if (!token || !currentGymId || !classId) {
      setIsDetailLoading(false);
      return;
    }
    createApiClient({ token })
      .get<ClassDetail>(`/api/gyms/${currentGymId}/classes/${classId}`)
      .then((data) => {
        setDetail(data);
        setClassState(data.state);
      })
      .catch((err: { status?: number; message?: string }) => {
        // A missing or forbidden class must not render a live page of "—" and
        // enabled actions. Any other failure keeps the route-param snapshot.
        if (err.status === 404 || err.status === 403) {
          setClassLoadError(err.message ?? i18n.t('errors.notFound'));
        }
      })
      .finally(() => setIsDetailLoading(false));
  }, [token, currentGymId, classId]);

  useEffect(() => {
    if (!token || !currentGymId || !classId) {
      setIsProgrammingLoading(false);
      return;
    }

    const client = createApiClient({ token });

    client
      .get<GetClassProgrammingResponse>(`/api/gyms/${currentGymId}/classes/${classId}/programming`)
      .then((data) => {
        setExistingProgramming(data);
        setLastUpdatedAt(data.lastUpdatedAt);
        if (data.content !== null) {
          setLoggable(data.loggable);
          setContent(data.content);
        }
      })
      .catch(() => {
        // Non-fatal: the form stays empty. A missing class is handled by the
        // class-detail fetch above.
      })
      .finally(() => {
        setIsProgrammingLoading(false);
      });
  }, [token, currentGymId, classId]);

  const handleSaveProgramming = async () => {
    if (!token || !currentGymId || !classId) return;

    const trimmedContent = content.trim();
    if (!trimmedContent) {
      setSubmitError(t('classes.programming.empty'));
      return;
    }

    setIsSubmitting(true);
    setSubmitError(null);
    setDidSave(false);

    try {
      const client = createApiClient({ token });
      const result = await client.post<AddOrEditProgrammingResponse>(
        `/api/gyms/${currentGymId}/classes/${classId}/programming`,
        {
          classId,
          content: trimmedContent,
          loggable,
        },
      );
      setContent(result.content);
      setSavedProgramming(result);
      setLastUpdatedAt(result.lastModifiedAt);
      setDidSave(true);
    } catch (err) {
      const msg = err instanceof Error ? err.message : t('classes.coachDetails.failedSave');
      setSubmitError(msg);
    } finally {
      setIsSubmitting(false);
    }
  };

  // The lifecycle control. The assigned coach is the actor the backend expects
  // here, and until now no coach screen offered a way to reach it at all.
  const { isTransitioning, handleTransition } = useClassTransition({
    state: classState,
    token,
    currentGymId,
    classId,
    onTransitionSuccess: () => {
      const next = STATE_NEXT_MAP[classState];
      if (next) setClassState(next);
    },
  });

  const handleMarkAttendance = () => {
    router.push({
      pathname: '/coach-mark-attendance',
      params: {
        classId,
        gymId: currentGymId ?? '',
        classTypeName: classTypeName ?? '',
        scheduledDate: scheduledDate ?? '',
        scheduledTime: scheduledTime ?? '',
        state: classState,
        bookedCount: String(bookedCountNum),
      },
    });
  };

  if (classLoadError) {
    return (
      <SafeScreen>
        <View style={{ flex: 1, alignItems: 'center', justifyContent: 'center', gap: Space.md, padding: Space.lg }}>
          <Text testID="coach-class-error" size="body" tone={Status.danger} style={{ textAlign: 'center' }}>
            {classLoadError}
          </Text>
          <Button variant="quiet" label={t('classes.goBack')} onPress={() => router.back()} />
        </View>
      </SafeScreen>
    );
  }

  const headerTitle = scheduledDate && scheduledTime
    ? formatHeaderTitle(scheduledDate, scheduledTime)
    : classTypeName ?? t('classes.details.title');
  const durationMinutes = duration ? parseInt(duration, 10) : 0;
  const formattedDateTime = scheduledDate && scheduledTime
    ? formatDateTime(scheduledDate, scheduledTime, durationMinutes)
    : '—';

  // Resolve the WOD content to display (post-save wins over the fetched value).
  const displayedProgramming = savedProgramming?.content
    ?? (existingProgramming?.content ?? null);

  // ─── Info fields (shared between layouts) ──────────────────────────────────

  const infoItems: { label: string; value: string }[] = [
    { label: t('classes.label.classType').toUpperCase(), value: classTypeName ?? '—' },
    { label: t('classes.label.dateTime').toUpperCase(), value: formattedDateTime },
    { label: t('classes.label.space').toUpperCase(), value: spaceName ?? '—' },
    { label: t('classes.label.capacity').toUpperCase(), value: t('classes.bookedOfCapacity', { booked: bookedCountNum, capacity: capacityNum }) },
  ];

  // ─── Loggable toggle (shared) ──────────────────────────────────────────────

  // Past the editable states the toggle becomes a read-only chip — there is
  // nothing to save it with, so an interactive switch would be a dead control.
  const loggableToggle = (s: typeof styles | typeof mobileStyles) =>
    canEditProgramming ? (
      <View style={s.loggableRow}>
        <Text size="meta" tone="muted">{t('classes.loggable')}</Text>
        <Switch
          value={loggable}
          onValueChange={setLoggable}
          disabled={isSubmitting}
          trackColor={{ false: Line.divider, true: Accent.base }}
          thumbColor={Ground.surface}
          ios_backgroundColor={Line.divider}
          // activeThumbColor is a react-native-web-only prop (absent from
          // core RN Switch types) — keeps the on-state thumb white instead
          // of the web default green.
          {...{ activeThumbColor: Ground.surface }}
        />
      </View>
    ) : (
      <StatusChip tone="neutral" label={loggable ? t('classes.loggable') : t('classes.notLoggable')} />
    );

  // ─── Programming display + edit form (shared) ──────────────────────────────

  const programmingBody = (s: typeof styles | typeof mobileStyles) => (
    <>
      {isProgrammingLoading || isDetailLoading ? (
        <View style={s.progFeedback}>
          <ActivityIndicator size="small" color={Ink.muted} />
        </View>
      ) : displayedProgramming !== null ? (
        <View style={s.fieldBlock}>
          <Text size="label" weight="semibold" tone="faint" upper>{t('classes.label.programming')}</Text>
          <View testID="programming-wod-content" style={s.wodContent}>
            <Text size="body">{displayedProgramming}</Text>
          </View>
        </View>
      ) : (
        <View style={s.fieldBlock}>
          <Text size="label" weight="semibold" tone="faint" upper>{t('classes.label.programming')}</Text>
          <View style={s.emptyProgramming}>
            <Text size="body" tone="faint">{t('classes.coachDetails.noProgramming')}</Text>
          </View>
        </View>
      )}

      {/* Edit form — only while the class is still editable. Past that the
          backend rejects the save outright, so no form and no Save is offered;
          the read-only WOD content above is the whole story. */}
      {!canEditProgramming ? (
        <Text testID="programming-locked-notice" size="meta" tone="faint" style={s.lockedNotice}>
          {t('classes.programming.lockedNotice', { state: stateLabel(classState).toLowerCase() })}
        </Text>
      ) : (
        <>
          <View style={s.separator} />

          {/* Edit Programming Form. The input, the error banner and the Save
              row are measured as ONE group so the keyboard-follow scroll
              clears the Save button too — clearing only the input leaves it
              under the keyboard's predictive-text strip. */}
          <View ref={kb.keepVisibleRef} collapsable={false} style={s.editGroup}>
            <View style={s.fieldBlock}>
              <Text size="title" weight="semibold">{t('classes.coachDetails.editProgramming')}</Text>
              <Text size="label" weight="semibold" tone="faint" upper>{t('classes.label.programming')}</Text>
              <TextInput
                testID="programming-wod-input"
                onFocus={kb.onInputFocus}
                onBlur={kb.onInputBlur}
                style={[
                  s.progInput,
                  { height: Math.max(PROGRAMMING_INPUT_MIN_HEIGHT, inputHeight) },
                ]}
                placeholder={t('classes.programming.placeholder')}
                placeholderTextColor={Ink.faint}
                value={content}
                onChangeText={(t) => {
                  setContent(t);
                  if (didSave) setDidSave(false);
                }}
                onContentSizeChange={(e) => {
                  // Track the measured content height verbatim. Padding it out (or
                  // re-measuring the height we just applied) feeds the new height
                  // straight back into contentSize and loops until React aborts
                  // with "Maximum update depth exceeded". The 1px deadband absorbs
                  // sub-pixel jitter from web's fractional scrollHeight.
                  const measured = Math.ceil(e.nativeEvent.contentSize.height);
                  setInputHeight((prev) => (Math.abs(prev - measured) > 1 ? measured : prev));
                  // Growing pushes the caret line down, back under the keyboard —
                  // follow it. Unanimated so the scroll keeps pace with typing.
                  kb.scrollFocusedIntoView(false);
                }}
                multiline
                textAlignVertical="top"
                editable={!isSubmitting}
              />
            </View>

            {submitError !== null && (
              <View style={s.errorBanner}>
                <Text size="meta" tone="strong">{submitError}</Text>
              </View>
            )}

            <View style={s.progFooter}>
              {didSave ? (
                <Text size="meta" tone="muted">{t('classes.programming.saved')}</Text>
              ) : lastUpdatedAt ? (
                <Text size="meta" tone="faint">{t('classes.programming.updated', { when: formatLastUpdated(lastUpdatedAt) })}</Text>
              ) : (
                <View />
              )}
              <View style={s.saveWrap}>
                <Button
                  testID="programming-save-btn"
                  label={t('classes.programming.save')}
                  variant="primary"
                  loading={isSubmitting}
                  onPress={handleSaveProgramming}
                />
              </View>
            </View>
          </View>
        </>
      )}
    </>
  );

  // ─── Mobile Layout ─────────────────────────────────────────────────────────

  if (isMobile) {
    const ms = mobileStyles;
    return (
      <View style={ms.root} testID="coach-class-details-screen">
        <SafeScreen style={{ flex: 1 }}>
          {/* Keyboard handling (inset, focus-follow, auto-grow-follow) all comes
              from useKeyboardAwareScroll — see that hook for the details. */}
          <ScrollView
            ref={kb.scrollRef}
            style={ms.main}
            contentContainerStyle={[ms.scrollContent, kb.contentInsetStyle]}
            showsVerticalScrollIndicator={false}
            {...kb.scrollViewProps}>
            {/* Header */}
            <View style={ms.header}>
              <View style={ms.headerTopRow}>
                <View style={ms.headerLeading}>
                  <NavButton activeItem="coach-classes" />
                  <Pressable
                    style={ms.backBtn}
                    onPress={() => router.back()}
                    hitSlop={{ top: 8, bottom: 8, left: 8, right: 8 }}>
                    <Icon name="back" size={18} tone="muted" />
                    <Text size="body" tone="muted">{t('common.back')}</Text>
                  </Pressable>
                </View>
                <StateBadge
                  state={classState}
                  isTransitioning={isTransitioning}
                  onPress={handleTransition}
                />
              </View>
              <Text size="lead" weight="bold" numberOfLines={2}>{headerTitle}</Text>
            </View>

            {/* Content — stacked */}
            <View style={ms.contentColumn}>
              {/* Info Panel */}
              <View style={ms.infoPanel}>
                <View style={ms.infoGrid}>
                  {infoItems.map((item) => (
                    <View key={item.label} style={ms.infoGridCell}>
                      <Text size="label" weight="semibold" tone="faint" upper>{item.label}</Text>
                      <Text size="body" weight="medium">{item.value}</Text>
                    </View>
                  ))}
                </View>

                <View style={ms.separator} />

                <View style={ms.fieldBlock}>
                  <Text size="label" weight="semibold" tone="faint" upper>{t('classes.coachDetails.bookedAthletes')}</Text>
                  <View style={ms.bookedRow}>
                    <Text size="body" tone="muted">
                      {t(bookedCountNum === 1 ? 'classes.athleteBookedOne' : 'classes.athleteBookedMany', { n: bookedCountNum })}
                    </Text>
                  </View>
                </View>

                <Button
                  testID="mark-attendance-nav-btn"
                  label={t('classes.markAttendance')}
                  variant="quiet"
                  onPress={handleMarkAttendance}
                />
              </View>

              {/* Programming Panel */}
              <View style={ms.progPanel}>
                <View style={ms.progHeader}>
                  <Text size="title" weight="semibold">{t('classes.coachDetails.wodProgramming')}</Text>
                  {loggableToggle(ms)}
                </View>
                <View style={ms.separator} />
                {programmingBody(ms)}
              </View>

              <ResultsPanel results={results} />
            </View>
          </ScrollView>
        </SafeScreen>
        <MobileTabBar />
      </View>
    );
  }

  // ─── Desktop Layout ────────────────────────────────────────────────────────

  return (
    <View style={styles.root} testID="coach-class-details-screen">
      <DesktopNav activeItem="coach-classes" />
      <View style={styles.main}>
        {/* Header */}
        <View style={styles.header}>
          <Pressable
            style={styles.backBtn}
            onPress={() => router.back()}
            hitSlop={{ top: 8, bottom: 8, left: 8, right: 8 }}>
            <Icon name="back" size={18} tone="muted" />
            <Text size="meta" tone="muted">{t('classes.coachDetails.backToMyClasses')}</Text>
          </Pressable>
          <Text size="screen" weight="bold" style={styles.headerTitle} numberOfLines={1}>{headerTitle}</Text>
          <StateBadge
            state={classState}
            isTransitioning={isTransitioning}
            onPress={handleTransition}
          />
        </View>

        {/* Content Row */}
        <View style={styles.contentRow}>
          {/* Info Panel */}
          <View style={styles.infoPanel}>
            <ScrollView showsVerticalScrollIndicator={false} contentContainerStyle={{ gap: Space.base }}>
              <Text size="title" weight="semibold">{t('classes.coachDetails.classInfo')}</Text>
              <View style={styles.separator} />

              {infoItems.map((item) => (
                <View key={item.label} style={styles.fieldBlock}>
                  <Text size="label" weight="semibold" tone="faint" upper>{item.label}</Text>
                  <Text size="body" weight="medium">{item.value}</Text>
                </View>
              ))}

              <View style={styles.separator} />

              <View style={styles.fieldBlock}>
                <Text size="label" weight="semibold" tone="faint" upper>{t('classes.coachDetails.bookedAthletes')}</Text>
                <View style={styles.bookedRow}>
                  <Text size="body" tone="muted">
                    {t(bookedCountNum === 1 ? 'classes.athleteBookedOne' : 'classes.athleteBookedMany', { n: bookedCountNum })}
                  </Text>
                </View>
              </View>

              <Button
                testID="mark-attendance-nav-btn"
                label={t('classes.markAttendance')}
                variant="quiet"
                onPress={handleMarkAttendance}
              />
            </ScrollView>
          </View>

          {/* Programming Panel */}
          <View style={styles.progPanel}>
            <ScrollView showsVerticalScrollIndicator={false} contentContainerStyle={{ gap: Space.base }}>
              <View style={styles.progHeader}>
                <Text size="title" weight="semibold">{t('classes.coachDetails.wodProgramming')}</Text>
                {loggableToggle(styles)}
              </View>
              <View style={styles.separator} />
              {programmingBody(styles)}
              <ResultsPanel results={results} />
            </ScrollView>
          </View>
        </View>
      </View>
    </View>
  );
}
