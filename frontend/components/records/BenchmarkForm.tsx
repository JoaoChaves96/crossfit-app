import React, { useState } from 'react';
import { View } from 'react-native';
import { useTranslation } from 'react-i18next';
import { Status } from '@/constants/design';
import { Button, SegmentedToggle, Text } from '@/components/cleanink';
import {
  EMPTY_BENCHMARK,
  NOTE_MAX_LENGTH,
  benchmarkFromRow,
  buildBenchmarkBody,
  type BenchmarkValues,
  type BodyResult,
  type HistoryRow,
  type Movement,
} from '@/utils/personal-records';
import { Field } from './Field';
import { styles } from './Editors.styles';

const SCALING_OPTIONS = [
  { value: 'rx' as const, label: 'RX' },
  { value: 'scaled' as const, label: 'Scaled' },
];

interface BenchmarkFormProps {
  movement: Movement;
  /** A row to prefill, when editing. */
  row?: HistoryRow;
  /** Resolves once the save and the refetch finished; rejects with an Error to show its message. */
  onSubmit: (body: Extract<BodyResult, { body: unknown }>['body']) => Promise<void>;
  onCancel?: () => void;
}

/** RX | Scaled, a score by type, and a note; when Scaled the note comes first. */
export function BenchmarkForm({ movement, row, onSubmit, onCancel }: BenchmarkFormProps) {
  const { t } = useTranslation();
  const [values, setValues] = useState<BenchmarkValues>(
    row ? benchmarkFromRow(movement.scoreType, row) : EMPTY_BENCHMARK,
  );
  const [saving, setSaving] = useState(false);
  const [error, setError] = useState<string | null>(null);

  const set = <K extends keyof BenchmarkValues>(key: K, value: BenchmarkValues[K]) =>
    setValues((v) => ({ ...v, [key]: value }));

  const save = async () => {
    const built = buildBenchmarkBody(movement.scoreType, values);
    if ('error' in built) {
      setError(built.error);
      return;
    }
    setSaving(true);
    setError(null);
    try {
      await onSubmit(built.body);
      if (!row) setValues(EMPTY_BENCHMARK);
    } catch (err) {
      setError(err instanceof Error ? err.message : t('records.form.saveError'));
    } finally {
      setSaving(false);
    }
  };

  const scaled = values.scaling === 'scaled';
  const noteField = (
    <Field
      testID="record-note"
      label={scaled ? t('records.form.scaleNote') : t('records.form.note')}
      value={values.note}
      onChangeText={(t) => set('note', t)}
      multiline
      maxLength={NOTE_MAX_LENGTH + 50}
      placeholder={scaled ? t('records.form.scalePlaceholder') : t('records.optional')}
    />
  );

  return (
    <View style={styles.form}>
      <SegmentedToggle options={SCALING_OPTIONS} value={values.scaling} onChange={(v) => set('scaling', v)} testIDPrefix="record-scaling" />
      {scaled && noteField}
      {movement.scoreType === 'time' ? (
        <View style={styles.row}>
          <Field testID="record-minutes" label={t('records.form.minutes')} value={values.minutes} onChangeText={(t) => set('minutes', t)} keyboardType="number-pad" placeholder="0" />
          <Field testID="record-seconds" label={t('records.form.seconds')} value={values.seconds} onChangeText={(t) => set('seconds', t)} keyboardType="number-pad" placeholder="0" />
        </View>
      ) : (
        <View style={styles.row}>
          <Field testID="record-rounds" label={t('records.form.rounds')} value={values.rounds} onChangeText={(t) => set('rounds', t)} keyboardType="number-pad" placeholder="0" />
          <Field testID="record-reps-in-final" label={t('records.form.repsInLast')} value={values.repsInFinal} onChangeText={(t) => set('repsInFinal', t)} keyboardType="number-pad" placeholder="0" />
        </View>
      )}
      {!scaled && noteField}
      {error !== null && <Text testID="record-form-error" size="meta" tone={Status.danger}>{error}</Text>}
      <View style={styles.actions}>
        <View style={styles.grow}>
          <Button testID="record-save" label={row ? t('records.form.saveChanges') : t('common.save')} loading={saving} onPress={save} />
        </View>
        {onCancel && (
          <View style={styles.cancel}>
            <Button testID="record-cancel" variant="quiet" label={t('common.cancel')} disabled={saving} onPress={onCancel} />
          </View>
        )}
      </View>
    </View>
  );
}
