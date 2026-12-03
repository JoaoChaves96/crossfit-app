import React from 'react';
import { useTranslation } from 'react-i18next';
import { formatDate } from '@/utils/format-date';
import { ActivityIndicator, TouchableOpacity, View } from 'react-native';
import { Text, Icon, Button, StatusChip } from '@/components/cleanink';
import { Ink } from '@/constants/design';
import { components } from '@/types/api.gen';
import { styles } from './class-management.styles';
import { STATE_NEXT_MAP, stateLabel, STATE_CHIP_TONE, ClassState } from './classStates';
import { formatTimeOfDay } from '@/utils/datetime';

type ClassDetail = components['schemas']['ClassScheduleItemDto'];

function formatDateSubtitle(scheduledDate: string, scheduledTime: string): string {
  const [year, month, day] = scheduledDate.split('-').map(Number);
  const date = new Date(year, month - 1, day);
  const dateStr = formatDate(date, {
    weekday: 'long',
    month: 'short',
    day: 'numeric',
    year: 'numeric',
  }, 'en-US');
  return `${dateStr} · ${formatTimeOfDay(scheduledTime)}`;
}

// ─── State Badge (lifecycle chip + transition affordance) ───────────────────────

interface StateBadgeProps {
  state: ClassState;
  isTransitioning: boolean;
  onPress: () => void;
}

/**
 * The lifecycle chip doubling as the advance-state control. Shared with the
 * coach's own class screen so both actors get the same affordance — the coach is
 * the primary actor on a lifecycle transition, the owner the fallback
 * (DECISIONS.md → "Owners May Transition Any Class").
 */
export function StateBadge({ state, isTransitioning, onPress }: StateBadgeProps) {
  useTranslation(); // re-render on language change: the chip label is resolved via stateLabel()
  const nextState = STATE_NEXT_MAP[state];
  const isTerminal = nextState === null;

  return (
    <TouchableOpacity
      testID="class-transition-btn"
      style={[styles.stateBadge, isTerminal && styles.stateBadgeDisabled]}
      onPress={isTerminal ? undefined : onPress}
      disabled={isTerminal || isTransitioning}
      activeOpacity={isTerminal ? 1 : 0.7}>
      {isTransitioning ? (
        <ActivityIndicator size="small" color={Ink.muted} />
      ) : (
        <>
          <StatusChip tone={STATE_CHIP_TONE[state]} label={stateLabel(state)} />
          {!isTerminal && <Icon name="chevronDown" size={16} tone="faint" />}
        </>
      )}
    </TouchableOpacity>
  );
}

// ─── Info Card ────────────────────────────────────────────────────────────────

interface InfoCardProps {
  classDetail: ClassDetail;
}

function InfoCard({ classDetail }: InfoCardProps) {
  const { t } = useTranslation();
  const items: { label: string; value: string }[] = [
    { label: t('classes.label.classType').toUpperCase(), value: classDetail.classTypeName },
    { label: t('classes.label.coach').toUpperCase(), value: classDetail.coachName || '—' },
    { label: t('classes.label.duration').toUpperCase(), value: t('classes.durationMin', { n: classDetail.duration }) },
    {
      label: t('classes.label.capacity').toUpperCase(),
      value: `${classDetail.bookedCount} / ${classDetail.capacity}`,
    },
    { label: t('classes.label.space').toUpperCase(), value: classDetail.spaceName || '—' },
  ];

  return (
    <View style={styles.infoCard}>
      {items.map((item) => (
        <View key={item.label} style={styles.infoItem}>
          <Text size="label" weight="semibold" tone="faint" upper>{item.label}</Text>
          <Text size="body" weight="medium">{item.value}</Text>
        </View>
      ))}
    </View>
  );
}

// ─── Class Title Row (always shown) ─────────────────────────────────────────────

interface ClassTitleRowProps {
  classDetail: ClassDetail;
  isTransitioning: boolean;
  onTransition: () => void;
}

export function ClassTitleRow({ classDetail, isTransitioning, onTransition }: ClassTitleRowProps) {
  useTranslation(); // re-render on language change: the subtitle is formatted outside React
  return (
    <View style={styles.headerRow}>
      <View style={styles.headerLeft}>
        <Text size="screen" weight="bold">{classDetail.classTypeName}</Text>
        <Text size="meta" tone="muted">
          {formatDateSubtitle(classDetail.scheduledDate, classDetail.scheduledTime)}
        </Text>
      </View>
      <StateBadge
        state={classDetail.state}
        isTransitioning={isTransitioning}
        onPress={onTransition}
      />
    </View>
  );
}

// ─── Mobile Info Card (compact 2-col) ───────────────────────────────────────────

export function MobileClassInfoCard({ classDetail }: { classDetail: ClassDetail }) {
  const { t } = useTranslation();
  const items: { label: string; value: string }[] = [
    { label: t('classes.label.classType').toUpperCase(), value: classDetail.classTypeName },
    { label: t('classes.label.duration').toUpperCase(), value: t('classes.durationMin', { n: classDetail.duration }) },
    { label: t('classes.label.coach').toUpperCase(), value: classDetail.coachName || '—' },
    { label: t('classes.label.capacity').toUpperCase(), value: `${classDetail.bookedCount} / ${classDetail.capacity}` },
    { label: t('classes.label.space').toUpperCase(), value: classDetail.spaceName || '—' },
  ];
  return (
    <View style={styles.mobileInfoGrid}>
      {items.map((item) => (
        <View key={item.label} style={styles.mobileInfoGridCell}>
          <Text size="label" weight="semibold" tone="faint" upper>{item.label}</Text>
          <Text size="body" weight="medium">{item.value}</Text>
        </View>
      ))}
    </View>
  );
}

// ─── Action Row ─────────────────────────────────────────────────────────────────

interface ClassActionsProps {
  onMarkAttendance: () => void;
  onEditClass: () => void;
  /** Mobile stacks the actions full-width; desktop keeps them on one row. */
  isMobile?: boolean;
}

export function ClassActions({ onMarkAttendance, onEditClass, isMobile }: ClassActionsProps) {
  const { t } = useTranslation();
  const btnWrap = [styles.actionBtnWrap, isMobile && styles.actionBtnWrapMobile];
  return (
    <View style={[styles.actionRow, isMobile && styles.actionRowMobile]}>
      <View style={btnWrap}>
        <Button testID="mark-attendance-btn" label={t('classes.markAttendance')} variant="primary" onPress={onMarkAttendance} />
      </View>
      <View style={btnWrap}>
        <Button testID="edit-class-btn" label={t('classes.editBtn')} variant="quiet" onPress={onEditClass} />
      </View>
    </View>
  );
}

// ─── Class Header ─────────────────────────────────────────────────────────────

interface ClassHeaderProps {
  classDetail: ClassDetail;
  isTransitioning: boolean;
  onTransition: () => void;
  onMarkAttendance: () => void;
  onEditClass: () => void;
}

export function ClassHeader({
  classDetail,
  isTransitioning,
  onTransition,
  onMarkAttendance,
  onEditClass,
}: ClassHeaderProps) {
  return (
    <>
      <ClassTitleRow classDetail={classDetail} isTransitioning={isTransitioning} onTransition={onTransition} />
      <InfoCard classDetail={classDetail} />
      <ClassActions onMarkAttendance={onMarkAttendance} onEditClass={onEditClass} />
    </>
  );
}
