import React, { useCallback, useEffect, useState } from 'react';
import i18n from '@/i18n';
import { useTranslation } from 'react-i18next';
import {
  ActivityIndicator,
  ScrollView,
  TextInput,
  TouchableOpacity,
  View,
} from 'react-native';
import { styles } from '@/screen-styles/edit-class.styles';
import { useLocalSearchParams, useRouter } from 'expo-router';
import { useAuth } from '@/hooks/useAuth';
import { useGym } from '@/hooks/useGym';
import { useKeyboardAwareScroll } from '@/hooks/useKeyboardAwareScroll';
import { useResponsiveLayout } from '@/hooks/useResponsiveLayout';
import { useSafeAreaTop } from '@/components/SafeScreen';
import { Text, Icon, Button, SelectField, SegmentedToggle } from '@/components/cleanink';
import { Ink, Space, Status } from '@/constants/design';
import { createApiClient } from '@/utils/api-client';
import { showConfirm, showError, showAlert } from '@/utils/alert';
import { trimTime } from '@/utils/datetime';
import { components } from '@/types/api.gen';
import { ClassState, stateLabel } from '@/components/class-management/classStates';

// ─── Types ────────────────────────────────────────────────────────────────────

type ClassDetail = components['schemas']['ClassScheduleItemDto'];
type EditClassPayload = components['schemas']['EditClassDto'];
type EditClassResponse = components['schemas']['EditClassResponseDto'];
type DeleteClassResponse = components['schemas']['DeleteClassResponseDto'];
type CancelFollowingSeriesResponse = components['schemas']['CancelFollowingSeriesResponseDto'];
type EditFollowingSeriesResponse = components['schemas']['EditFollowingSeriesResponseDto'];
type EditFollowingSeriesPayload = components['schemas']['EditFollowingSeriesDto'];
type SkippedClass = components['schemas']['SkippedClassDto'];
type Coach = components['schemas']['CoachListItemDto'];
type GetCoachesResponse = components['schemas']['GetCoachesResponseDto'];
type GetClassTypesResponse = components['schemas']['GetClassTypesResponseDto'];
type GetSpacesResponse = components['schemas']['GetSpacesResponseDto'];

type Scope = 'thisClass' | 'following';

/**
 * The backend permits editing and deleting a class only while it is `published`
 * (see edit-class.handler / delete-class.handler, both of which reject anything
 * else with an invalid-state error). Once booking closes the class is history, so
 * the form renders read-only rather than offering actions that would 400.
 *
 * Keyed by every non-published state, so this map doubles as the lock predicate.
 */
const READ_ONLY_NOTICE_KEY: Record<Exclude<ClassState, 'published'>, string> = {
  booking_closed: 'classes.edit.readOnly.bookingClosed',
  in_progress: 'classes.edit.readOnly.inProgress',
  completed: 'classes.edit.readOnly.completed',
  archived: 'classes.edit.readOnly.archived',
};

interface PickerItem {
  id: string;
  label: string;
}

type FetchState<T> =
  | { status: 'loading' }
  | { status: 'error'; message: string }
  | { status: 'success'; data: T };

// ─── Text Input Field ─────────────────────────────────────────────────────────

interface TextFieldProps {
  label: string;
  value: string;
  onChangeText: (text: string) => void;
  placeholder: string;
  keyboardType?: 'default' | 'numeric';
  error?: string;
  testID?: string;
  /** Keyboard-follow handlers from the screen's useKeyboardAwareScroll. */
  onFocus?: () => void;
  onBlur?: () => void;
}

function TextField({
  label,
  value,
  onChangeText,
  placeholder,
  keyboardType,
  error,
  testID,
  onFocus,
  onBlur,
}: TextFieldProps) {
  return (
    <View style={styles.fieldContainer}>
      <Text size="label" weight="semibold" tone="faint" upper>{label}</Text>
      <TextInput
        testID={testID}
        onFocus={onFocus}
        onBlur={onBlur}
        style={[
          styles.inputBox,
          styles.inputBoxText,
          error ? styles.inputBoxValidationError : null,
        ]}
        value={value}
        onChangeText={onChangeText}
        placeholder={placeholder}
        placeholderTextColor={Ink.faint}
        keyboardType={keyboardType ?? 'default'}
      />
      {error ? <Text size="meta" tone={Status.danger} style={styles.validationErrorText}>{error}</Text> : null}
    </View>
  );
}

// ─── Form State ───────────────────────────────────────────────────────────────

interface FormState {
  classTypeId: string;
  coachUserId: string;
  spaceId: string;
  scheduledDate: string;
  scheduledTime: string;
  capacity: string;
  duration: string;
}

interface FormErrors {
  scheduledDate?: string;
  scheduledTime?: string;
  capacity?: string;
  duration?: string;
}

/** The form as loaded, before the user touched anything. */
const EMPTY_FORM: FormState = {
  classTypeId: '',
  coachUserId: '',
  spaceId: '',
  scheduledDate: '',
  scheduledTime: '',
  capacity: '',
  duration: '',
};

function formFromClass(data: ClassDetail): FormState {
  return {
    classTypeId: data.classTypeId,
    coachUserId: data.coachUserId,
    spaceId: data.spaceId,
    scheduledDate: data.scheduledDate,
    scheduledTime: trimTime(data.scheduledTime),
    capacity: String(data.capacity),
    duration: String(data.duration),
  };
}

/** True when any field differs from what was loaded. */
function isFormDirty(form: FormState, baseline: FormState): boolean {
  return (Object.keys(baseline) as (keyof FormState)[]).some(
    (key) => form[key] !== baseline[key],
  );
}

/**
 * Fields that differ from baseline, excluding scheduledDate. Compares trimmed
 * values; a blank or non-numeric value is never sent as a change.
 */
function getChangedFields(form: FormState, baseline: FormState): EditFollowingSeriesPayload {
  const payload: EditFollowingSeriesPayload = {};
  const changed = (key: keyof FormState) => {
    const value = form[key].trim();
    return value !== '' && value !== baseline[key].trim() ? value : null;
  };
  (['classTypeId', 'coachUserId', 'spaceId', 'scheduledTime'] as const).forEach((key) => {
    const value = changed(key);
    if (value !== null) payload[key] = value;
  });
  (['capacity', 'duration'] as const).forEach((key) => {
    const value = changed(key);
    if (value !== null && !isNaN(Number(value))) payload[key] = Number(value);
  });
  return payload;
}

/** Result summary shared by the cancel and edit cascades; `count` drives i18next plurals. */
function buildCascadeResultMessage(
  countKey: 'followingResult' | 'followingUpdated',
  count: number,
  skipped: SkippedClass[],
): string {
  const lines = [i18n.t(`classes.edit.${countKey}`, { count })];
  if (skipped.length > 0) {
    lines.push(i18n.t('classes.edit.followingSkipped', { count: skipped.length }));
    skipped.forEach((item) => {
      const reasonText = i18n.t(`classes.edit.skip.${item.reason}`, {
        defaultValue: i18n.t('classes.edit.skip.failed'),
      });
      lines.push(`• ${item.scheduledDate}: ${reasonText}`);
    });
  }
  return lines.join('\n');
}

function validate(form: FormState): FormErrors {
  const errors: FormErrors = {};
  if (form.scheduledDate.trim() && !/^\d{4}-\d{2}-\d{2}$/.test(form.scheduledDate.trim())) {
    errors.scheduledDate = i18n.t('classes.form.useDateFormat');
  }
  if (form.scheduledTime.trim() && !/^\d{2}:\d{2}$/.test(form.scheduledTime.trim())) {
    errors.scheduledTime = i18n.t('classes.form.useTimeFormat');
  }
  if (form.capacity.trim()) {
    const cap = Number(form.capacity);
    if (isNaN(cap) || cap <= 0) {
      errors.capacity = i18n.t('classes.form.capacityPositive');
    }
  }
  if (form.duration.trim()) {
    const dur = Number(form.duration);
    if (isNaN(dur) || dur <= 0) {
      errors.duration = i18n.t('classes.form.durationPositive');
    }
  }
  return errors;
}

// ─── Read-only summary (class past `published`) ────────────────────────────────

interface ReadOnlyClassSummaryProps {
  classDetail: ClassDetail;
  classState: Exclude<ClassState, 'published'>;
  classTypeItems: PickerItem[];
  coachItems: PickerItem[];
  spaceItems: PickerItem[];
  onBack: () => void;
}

function labelFor(items: PickerItem[], id: string, fallback: string): string {
  return items.find((i) => i.id === id)?.label || fallback || '—';
}

/**
 * What the form would have shown, as plain text. Offering disabled inputs and a
 * dead Save button would imply the class is merely temporarily locked; it isn't —
 * the backend will refuse the edit outright.
 */
function ReadOnlyClassSummary({
  classDetail,
  classState,
  classTypeItems,
  coachItems,
  spaceItems,
  onBack,
}: ReadOnlyClassSummaryProps) {
  const { t } = useTranslation();
  const fields: { label: string; value: string }[] = [
    { label: t('classes.label.classType'), value: labelFor(classTypeItems, classDetail.classTypeId, classDetail.classTypeName) },
    { label: t('classes.label.coach'), value: labelFor(coachItems, classDetail.coachUserId, classDetail.coachName) },
    { label: t('classes.label.space'), value: labelFor(spaceItems, classDetail.spaceId, classDetail.spaceName) },
    { label: t('classes.label.date'), value: classDetail.scheduledDate },
    { label: t('classes.label.time'), value: trimTime(classDetail.scheduledTime) },
    { label: t('classes.label.capacity'), value: `${classDetail.bookedCount} / ${classDetail.capacity}` },
    { label: t('classes.label.duration'), value: t('classes.durationMin', { n: classDetail.duration }) },
  ];

  return (
    <>
      <View testID="edit-class-readonly-notice" style={styles.readOnlyNotice}>
        <Text size="label" weight="semibold" tone="faint" upper>
          {stateLabel(classState)}
        </Text>
        <Text size="meta" tone="muted">{t(READ_ONLY_NOTICE_KEY[classState])}</Text>
      </View>

      <View style={styles.readOnlyGrid}>
        {fields.map((field) => (
          <View key={field.label} style={styles.readOnlyCell}>
            <Text size="label" weight="semibold" tone="faint" upper>{field.label}</Text>
            <Text size="body" weight="medium">{field.value || '—'}</Text>
          </View>
        ))}
      </View>

      <View style={styles.divider} />

      <View style={styles.btnWrap}>
        <Button
          testID="edit-class-back-to-class-btn"
          label={t('common.back')}
          variant="quiet"
          onPress={onBack}
        />
      </View>
    </>
  );
}

// ─── Main Screen ──────────────────────────────────────────────────────────────

export default function EditClassScreen() {
  const { t } = useTranslation();
  const router = useRouter();
  const { token } = useAuth();
  const { currentGymId } = useGym();
  const { isMobile } = useResponsiveLayout();
  const safeTop = useSafeAreaTop();
  const { classId } = useLocalSearchParams<{ classId: string }>();

  // The lower fields sit under the keyboard on a phone, so the focused field
  // has to be scrolled clear of it (mobile only).
  const kb = useKeyboardAwareScroll();

  const [classLoadState, setClassLoadState] = useState<FetchState<ClassDetail>>({
    status: 'loading',
  });
  const [classTypesFetch, setClassTypesFetch] = useState<FetchState<PickerItem[]>>({
    status: 'loading',
  });
  const [coachesFetch, setCoachesFetch] = useState<FetchState<PickerItem[]>>({
    status: 'loading',
  });
  const [spacesFetch, setSpacesFetch] = useState<FetchState<PickerItem[]>>({
    status: 'loading',
  });

  const [form, setForm] = useState<FormState>(EMPTY_FORM);
  // Snapshot of the loaded class, so Save can stay disabled until something
  // actually changes and re-enable if the user reverts their edit by hand.
  const [baselineForm, setBaselineForm] = useState<FormState>(EMPTY_FORM);

  const [formErrors, setFormErrors] = useState<FormErrors>({});
  const [isSubmitting, setIsSubmitting] = useState(false);
  const [isDeleting, setIsDeleting] = useState(false);
  const [submitError, setSubmitError] = useState<string | null>(null);
  const [scope, setScope] = useState<Scope>('thisClass');

  const fetchAllData = useCallback(async () => {
    if (!token || !currentGymId || !classId) return;
    const client = createApiClient({ token });

    // Fetch class data and pickers in parallel
    const classPromise = client
      .get<ClassDetail>(`/api/gyms/${currentGymId}/classes/${classId}`)
      .then((data) => {
        setClassLoadState({ status: 'success', data });
        const loaded = formFromClass(data);
        setForm(loaded);
        setBaselineForm(loaded);
      })
      .catch((err: unknown) => {
        const message = err instanceof Error ? err.message : i18n.t('classes.edit.failedLoad');
        setClassLoadState({ status: 'error', message });
      });

    const classTypesPromise = client
      .get<GetClassTypesResponse>(`/api/gyms/${currentGymId}/configuration/class-types`)
      .then((data) => {
        const items: PickerItem[] = data.classTypes.map((ct) => ({ id: ct.id, label: ct.name }));
        setClassTypesFetch({ status: 'success', data: items });
      })
      .catch((err: unknown) => {
        const message = err instanceof Error ? err.message : i18n.t('classes.form.failedLoadTypes');
        setClassTypesFetch({ status: 'error', message });
      });

    const coachesPromise = client
      // assignable=true so the owner is offered too (see create-class.tsx).
      .get<GetCoachesResponse>(
        `/api/gyms/${currentGymId}/configuration/coaches?assignable=true`,
      )
      .then((data) => {
        const items: PickerItem[] = data.coaches.map((c: Coach) => ({
          id: c.userId,
          label: c.name || c.email,
        }));
        setCoachesFetch({ status: 'success', data: items });
      })
      .catch((err: unknown) => {
        const message = err instanceof Error ? err.message : i18n.t('classes.form.failedLoadCoaches');
        setCoachesFetch({ status: 'error', message });
      });

    const spacesPromise = client
      .get<GetSpacesResponse>(`/api/gyms/${currentGymId}/configuration/spaces`)
      .then((data) => {
        const items: PickerItem[] = data.spaces.map((s) => ({ id: s.id, label: s.name }));
        setSpacesFetch({ status: 'success', data: items });
      })
      .catch((err: unknown) => {
        const message = err instanceof Error ? err.message : i18n.t('classes.form.failedLoadSpaces');
        setSpacesFetch({ status: 'error', message });
      });

    await Promise.all([classPromise, classTypesPromise, coachesPromise, spacesPromise]);
  }, [token, currentGymId, classId]);

  useEffect(() => {
    fetchAllData();
  }, [fetchAllData]);

  // The "date only changes for this class" error is stale once scope or date changes.
  useEffect(() => {
    setFormErrors((prev) =>
      prev.scheduledDate === i18n.t('classes.edit.dateNotInSeries')
        ? { ...prev, scheduledDate: undefined }
        : prev,
    );
  }, [scope, form.scheduledDate]);

  const handleSave = async () => {
    const errors = validate(form);
    setFormErrors(errors);
    if (Object.keys(errors).length > 0) return;
    if (!token || !currentGymId || !classId) return;

    // Check if this is a series class with 'following' scope
    const isSeriesClass = classLoadState.status === 'success' && classLoadState.data.seriesId;
    const isFollowingScope = scope === 'following';
    const dateChanged = form.scheduledDate.trim() !== baselineForm.scheduledDate.trim();

    // If cascade and date changed, show inline error
    if (isSeriesClass && isFollowingScope && dateChanged) {
      setFormErrors((prev) => ({
        ...prev,
        scheduledDate: i18n.t('classes.edit.dateNotInSeries'),
      }));
      return;
    }

    setIsSubmitting(true);
    setSubmitError(null);

    try {
      const client = createApiClient({ token });

      if (isSeriesClass && isFollowingScope) {
        // Check if any cascadable fields changed
        const changedFields = getChangedFields(form, baselineForm);
        if (Object.keys(changedFields).length === 0) {
          // Nothing changed in cascadable fields, don't save
          setIsSubmitting(false);
          return;
        }

        // Show confirm dialog
        const confirmed = await new Promise<boolean>((resolve) => {
          showConfirm(
            i18n.t('classes.edit.saveChanges'),
            i18n.t('classes.edit.saveFollowingMessage'),
            [
              {
                text: i18n.t('common.cancel'),
                style: 'cancel',
                onPress: () => resolve(false),
              },
              {
                text: i18n.t('common.save'),
                style: 'default',
                onPress: () => resolve(true),
              },
            ]
          );
        });

        if (!confirmed) {
          setIsSubmitting(false);
          return;
        }

        // Call cascade edit endpoint
        const response = await client.patch<EditFollowingSeriesResponse>(
          `/api/gyms/${currentGymId}/classes/${classId}/series/following`,
          changedFields as Record<string, unknown>
        );

        // Show result alert
        const resultMessage = buildCascadeResultMessage('followingUpdated', response.updated, response.skipped);
        showAlert(i18n.t('classes.edit.saveChanges'), resultMessage);

        // Navigate after alert
        router.push(`/class-management?classId=${classId}` as never);
      } else {
        // Single class save (or non-series class)
        const payload: EditClassPayload = {
          ...(form.classTypeId ? { classTypeId: form.classTypeId } : {}),
          ...(form.coachUserId ? { coachUserId: form.coachUserId } : {}),
          ...(form.spaceId ? { spaceId: form.spaceId } : {}),
          ...(form.scheduledDate.trim() ? { scheduledDate: form.scheduledDate.trim() } : {}),
          ...(form.scheduledTime.trim() ? { scheduledTime: form.scheduledTime.trim() } : {}),
          ...(form.capacity.trim() ? { capacity: Number(form.capacity) } : {}),
          ...(form.duration.trim() ? { duration: Number(form.duration) } : {}),
        };
        await client.patch<EditClassResponse>(
          `/api/gyms/${currentGymId}/classes/${classId}`,
          payload as unknown as Record<string, unknown>
        );
        router.push(`/class-management?classId=${classId}` as never);
      }
    } catch (err: unknown) {
      const message =
        err instanceof Error ? err.message : i18n.t('classes.edit.failedSave');
      setSubmitError(message);
    } finally {
      setIsSubmitting(false);
    }
  };

  const handleDelete = useCallback(() => {
    if (!token || !currentGymId || !classId) return;

    // `showConfirm`, never `Alert.alert`: react-native-web's Alert is a literal
    // no-op (`static alert() {}`), so on web Delete Class silently did nothing.
    const isSeriesClass = classLoadState.status === 'success' && classLoadState.data.seriesId;
    const confirmMessage = isSeriesClass && scope === 'following'
      ? i18n.t('classes.edit.deleteFollowingMessage')
      : i18n.t('classes.edit.deleteMessage');

    showConfirm(
      i18n.t('classes.edit.deleteClass'),
      confirmMessage,
      [
        { text: i18n.t('common.cancel'), style: 'cancel', onPress: () => {} },
        {
          text: i18n.t('classes.delete'),
          style: 'destructive',
          onPress: async () => {
            setIsDeleting(true);
            try {
              const client = createApiClient({ token });

              if (scope === 'following' && isSeriesClass) {
                // Cascade delete: POST to cancel-following
                const response = await client.post<CancelFollowingSeriesResponse>(
                  `/api/gyms/${currentGymId}/classes/${classId}/series/cancel-following`
                );

                // Show result summary. showAlert blocks on web (window.alert) and is
                // fire-and-forget on native (Alert.alert), so navigate unconditionally after.
                const resultMessage = buildCascadeResultMessage('followingResult', response.cancelled, response.skipped);
                showAlert(
                  i18n.t('classes.edit.deleteClass'),
                  resultMessage
                );
                router.push('/schedule-dashboard' as never);
              } else {
                // Single delete: DELETE the class
                await client.delete<DeleteClassResponse>(
                  `/api/gyms/${currentGymId}/classes/${classId}`
                );
                router.push('/schedule-dashboard' as never);
              }
            } catch (err: unknown) {
              const message = err instanceof Error ? err.message : i18n.t('classes.edit.failedDelete');
              showError(i18n.t('classes.errorTitle'), message);
            } finally {
              setIsDeleting(false);
            }
          },
        },
      ]
    );
  }, [token, currentGymId, classId, router, classLoadState, scope]);

  const classTypeItems = classTypesFetch.status === 'success' ? classTypesFetch.data : [];
  const coachItems = coachesFetch.status === 'success' ? coachesFetch.data : [];
  const spaceItems = spacesFetch.status === 'success' ? spacesFetch.data : [];

  const isInitialLoading = classLoadState.status === 'loading';
  const hasInitialError = classLoadState.status === 'error';

  // Lock only on a state we recognise as past `published`. An absent or unknown
  // state falls through to the editable form and lets the backend be the
  // authority, rather than stranding the owner on a read-only screen.
  const classState = classLoadState.status === 'success' ? classLoadState.data.state : null;
  const lockedState = classState !== null && classState in READ_ONLY_NOTICE_KEY
    ? (classState as Exclude<ClassState, 'published'>)
    : null;
  const isMutable = lockedState === null;
  const isDirty = isFormDirty(form, baselineForm);
  const isBusy = isSubmitting || isDeleting;

  if (isInitialLoading) {
    return (
      <View style={styles.centeredFeedback}>
        <ActivityIndicator size="large" color={Ink.strong} />
      </View>
    );
  }

  if (hasInitialError) {
    return (
      <View style={styles.centeredFeedback}>
        <Text size="body" tone={Status.danger} style={styles.errorText}>{classLoadState.message}</Text>
        <TouchableOpacity style={styles.retryBtn} onPress={fetchAllData}>
          <Text size="body" weight="medium">{t('common.retry')}</Text>
        </TouchableOpacity>
      </View>
    );
  }

  // Keyboard handling (inset, focus-follow) comes from useKeyboardAwareScroll —
  // a KeyboardAvoidingView only shrinks this container, it never scrolls the
  // focused field into view.
  return (
    <View style={styles.screen}>
      <ScrollView
        ref={kb.scrollRef}
        contentContainerStyle={[styles.scrollContent, isMobile && styles.scrollContentMobile, isMobile && { paddingTop: safeTop + Space.base }, kb.contentInsetStyle]}
        {...kb.scrollViewProps}>
        {/* Header */}
        <View style={styles.header}>
          <TouchableOpacity
            testID="edit-class-back-btn"
            style={styles.backBtn}
            onPress={() => router.back()}
            hitSlop={{ top: 8, bottom: 8, left: 8, right: 8 }}>
            <Icon name="back" size={24} tone={Ink.strong} />
          </TouchableOpacity>
          <Text size="screen" weight="bold">{isMutable ? t('classes.edit.title') : t('classes.details.title')}</Text>
        </View>

        {/* Form card */}
        <View style={[styles.formCard, isMobile && styles.formCardMobile]}>
          {lockedState !== null && classLoadState.status === 'success' ? (
            <ReadOnlyClassSummary
              classDetail={classLoadState.data}
              classState={lockedState}
              classTypeItems={classTypeItems}
              coachItems={coachItems}
              spaceItems={spaceItems}
              onBack={() => router.back()}
            />
          ) : (
          <>
          {/* Row 1 — Class Type + Coach */}
          <View style={[styles.row, isMobile && styles.rowMobile, styles.rowPickerTop]}>
            <View style={styles.rowItem}>
              <SelectField
                testID="edit-class-class-type-picker"
                label={t('classes.label.classType')}
                items={classTypeItems}
                selectedId={form.classTypeId}
                onSelect={(id) => setForm((s) => ({ ...s, classTypeId: id }))}
                fetchState={classTypesFetch}
              />
            </View>
            <View style={styles.rowItem}>
              <SelectField
                testID="edit-class-coach-picker"
                label={t('classes.label.coach')}
                items={coachItems}
                selectedId={form.coachUserId}
                onSelect={(id) => setForm((s) => ({ ...s, coachUserId: id }))}
                fetchState={coachesFetch}
              />
            </View>
          </View>

          {/* Row 2 — Space + Date */}
          <View style={[styles.row, isMobile && styles.rowMobile, styles.rowPickerBottom]}>
            <View style={styles.rowItem}>
              <SelectField
                testID="edit-class-space-picker"
                label={t('classes.label.space')}
                items={spaceItems}
                selectedId={form.spaceId}
                onSelect={(id) => setForm((s) => ({ ...s, spaceId: id }))}
                fetchState={spacesFetch}
              />
            </View>
            <View style={styles.rowItem}>
              <TextField
                testID="edit-class-date-input"
                label={t('classes.label.date')}
                value={form.scheduledDate}
                onChangeText={(v) => setForm((s) => ({ ...s, scheduledDate: v }))}
                placeholder="YYYY-MM-DD"
                error={formErrors.scheduledDate}
                onFocus={kb.onInputFocus}
                onBlur={kb.onInputBlur}
              />
            </View>
          </View>

          {/* Row 3 — Time + Capacity */}
          <View style={[styles.row, isMobile && styles.rowMobile]}>
            <View style={styles.rowItem}>
              <TextField
                testID="edit-class-time-input"
                label={t('classes.label.time')}
                value={form.scheduledTime}
                onChangeText={(v) => setForm((s) => ({ ...s, scheduledTime: v }))}
                placeholder="HH:mm"
                error={formErrors.scheduledTime}
                onFocus={kb.onInputFocus}
                onBlur={kb.onInputBlur}
              />
            </View>
            <View style={styles.rowItem}>
              <TextField
                testID="edit-class-capacity-input"
                label={t('classes.label.capacity')}
                value={form.capacity}
                onChangeText={(v) => setForm((s) => ({ ...s, capacity: v }))}
                placeholder={t('classes.form.capacityExample20')}
                keyboardType="numeric"
                error={formErrors.capacity}
                onFocus={kb.onInputFocus}
                onBlur={kb.onInputBlur}
              />
            </View>
          </View>

          {/* Row 4 — Duration */}
          <View style={[styles.row, isMobile && styles.rowMobile]}>
            <View style={styles.rowItem}>
              <TextField
                testID="edit-class-duration-input"
                label={t('classes.form.durationMinutes')}
                value={form.duration}
                onChangeText={(v) => setForm((s) => ({ ...s, duration: v }))}
                placeholder={t('classes.form.durationExample')}
                keyboardType="numeric"
                error={formErrors.duration}
                onFocus={kb.onInputFocus}
                onBlur={kb.onInputBlur}
              />
            </View>
            {!isMobile && <View style={styles.rowItem} />}
          </View>

          {/* Series scope selector — shown only for series classes */}
          {classLoadState.status === 'success' && classLoadState.data.seriesId && (
            <View style={styles.fieldContainer}>
              <Text size="label" weight="semibold" tone="faint" upper>
                {t('classes.edit.scope.label')}
              </Text>
              <SegmentedToggle<Scope>
                testIDPrefix="edit-class-scope"
                options={[
                  { value: 'thisClass', label: t('classes.edit.scope.thisClass') },
                  { value: 'following', label: t('classes.edit.scope.following') },
                ]}
                value={scope}
                onChange={setScope}
              />
            </View>
          )}

          {/* Divider */}
          <View style={styles.divider} />

          {/* Submit error */}
          {submitError ? (
            <View style={styles.submitErrorBanner}>
              <Text size="meta" tone={Status.danger} style={styles.submitErrorText}>{submitError}</Text>
            </View>
          ) : null}

          {/* Footer actions */}
          {isMobile ? (
            <View style={styles.footerMobile}>
              {/* Primary action leads, full width. Stays disabled until the form
                  actually differs from the loaded class. */}
              <Button
                testID="edit-class-save-btn"
                label={t('classes.edit.saveChanges')}
                variant="primary"
                onPress={handleSave}
                loading={isSubmitting}
                disabled={isBusy || !isDirty}
              />
              {/* Cancel + Delete share the row 50/50 */}
              <View style={styles.pairedRowMobile}>
                <View style={styles.pairedItemMobile}>
                  <Button
                    testID="edit-class-cancel-btn"
                    label={t('common.cancel')}
                    variant="quiet"
                    onPress={() => router.back()}
                    disabled={isBusy}
                  />
                </View>
                <View style={styles.pairedItemMobile}>
                  <Button
                    testID="edit-class-delete-btn"
                    label={t('classes.edit.deleteClass')}
                    variant="danger"
                    onPress={handleDelete}
                    loading={isDeleting}
                    disabled={isBusy}
                  />
                </View>
              </View>
            </View>
          ) : (
            <View style={styles.btnRow}>
              {/* Left: Cancel + Save */}
              <View style={styles.leftBtns}>
                <View style={styles.btnWrap}>
                  <Button
                    testID="edit-class-cancel-btn"
                    label={t('common.cancel')}
                    variant="quiet"
                    onPress={() => router.back()}
                    disabled={isBusy}
                  />
                </View>
                <View style={styles.btnWrap}>
                  <Button
                    testID="edit-class-save-btn"
                    label={t('classes.edit.saveChanges')}
                    variant="primary"
                    onPress={handleSave}
                    loading={isSubmitting}
                    disabled={isBusy || !isDirty}
                  />
                </View>
              </View>

              {/* Right: Delete */}
              <View style={styles.rightGroup}>
                <View style={styles.btnWrap}>
                  <Button
                    testID="edit-class-delete-btn"
                    label={t('classes.edit.deleteClass')}
                    variant="danger"
                    onPress={handleDelete}
                    loading={isDeleting}
                    disabled={isBusy}
                  />
                </View>
              </View>
            </View>
          )}
          </>
          )}
        </View>
      </ScrollView>
    </View>
  );
}

