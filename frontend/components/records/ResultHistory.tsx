import React from 'react';
import { formatDate as formatLocaleDate } from '@/utils/format-date';
import { Pressable, View } from 'react-native';
import { useTranslation } from 'react-i18next';
import { Ink, Status } from '@/constants/design';
import { StatusChip, Text } from '@/components/cleanink';
import {
  SCALING_LABEL,
  formatResult,
  type BodyResult,
  type HistoryRow,
  type Movement,
} from '@/utils/personal-records';
import { BenchmarkForm } from './BenchmarkForm';
import { LiftEditor } from './LiftEditor';
import { TABULAR } from './figures';
import { styles } from './ResultHistory.styles';

type Body = Extract<BodyResult, { body: unknown }>['body'];

interface ResultHistoryProps {
  movement: Movement;
  rows: HistoryRow[];
  /** The row being edited in place. */
  editingId: string | null;
  onEdit: (row: HistoryRow) => void;
  onCancelEdit: () => void;
  onSubmitEdit: (id: string, body: Body) => Promise<void>;
  onDelete: (row: HistoryRow) => void;
}

function formatDate(iso: string): string {
  return formatLocaleDate(iso, { day: 'numeric', month: 'short', year: 'numeric' }, 'en-GB');
}

/** Every logged row for one movement, newest first, with quiet Edit and Delete. */
export function ResultHistory({ movement, rows, editingId, onEdit, onCancelEdit, onSubmitEdit, onDelete }: ResultHistoryProps) {
  const { t } = useTranslation();
  if (rows.length === 0) {
    return <Text testID="history-empty" size="body" tone={Ink.muted}>{t('records.history.empty')}</Text>;
  }
  return (
    <View testID="record-history" style={styles.list}>
      {rows.map((row) => {
        if (row.id === editingId) {
          return (
            <View key={row.id} testID={`record-history-row-${row.id}`} style={styles.editing}>
              {movement.scoreType === 'load' ? (
                <LiftEditor
                  reps={row.reps ?? 1}
                  initialWeight={row.weightKg?.toString() ?? ''}
                  initialNote={row.note ?? ''}
                  onSubmit={(body) => onSubmitEdit(row.id, body)}
                  onCancel={onCancelEdit}
                />
              ) : (
                <BenchmarkForm movement={movement} row={row} onSubmit={(body) => onSubmitEdit(row.id, body)} onCancel={onCancelEdit} />
              )}
            </View>
          );
        }
        return (
          <View key={row.id} testID={`record-history-row-${row.id}`} style={styles.row}>
            <View style={styles.top}>
              <View style={styles.score}>
                <Text size="title" weight="bold" tracking="snug" style={TABULAR}>
                  {formatResult(movement.scoreType, row) ?? '-'}
                </Text>
                {row.scaling !== null && <StatusChip tone="neutral" label={SCALING_LABEL[row.scaling]} />}
              </View>
              <View style={styles.actions}>
                <Pressable testID={`record-edit-${row.id}`} accessibilityRole="button" style={styles.action} onPress={() => onEdit(row)}>
                  <Text size="meta" weight="semibold" tone={Ink.muted}>{t('records.edit')}</Text>
                </Pressable>
                <Pressable testID={`record-delete-${row.id}`} accessibilityRole="button" style={styles.action} onPress={() => onDelete(row)}>
                  <Text size="meta" weight="semibold" tone={Status.danger}>{t('records.delete')}</Text>
                </Pressable>
              </View>
            </View>
            <Text size="meta" tone={Ink.muted}>{formatDate(row.loggedAt)}</Text>
            {row.note ? <Text size="meta" tone={Ink.muted}>{row.note}</Text> : null}
          </View>
        );
      })}
    </View>
  );
}
