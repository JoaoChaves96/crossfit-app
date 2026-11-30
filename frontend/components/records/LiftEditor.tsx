import React, { useState } from 'react';
import { View } from 'react-native';
import { Status } from '@/constants/design';
import { Button, Text } from '@/components/cleanink';
import { NOTE_MAX_LENGTH, buildLiftBody, type BodyResult } from '@/utils/personal-records';
import { Field } from './Field';
import { styles } from './Editors.styles';

interface LiftEditorProps {
  reps: number;
  initialWeight?: string;
  initialNote?: string;
  /** Resolves once the save and the refetch finished; rejects with an Error to show its message. */
  onSubmit: (body: Extract<BodyResult, { body: unknown }>['body']) => Promise<void>;
  onCancel: () => void;
}

/** Weight + note for one rep count. The ladder row and the history edit both use it. */
export function LiftEditor({ reps, initialWeight = '', initialNote = '', onSubmit, onCancel }: LiftEditorProps) {
  const [weight, setWeight] = useState(initialWeight);
  const [note, setNote] = useState(initialNote);
  const [saving, setSaving] = useState(false);
  const [error, setError] = useState<string | null>(null);

  const save = async () => {
    const built = buildLiftBody(reps, weight, note);
    if ('error' in built) {
      setError(built.error);
      return;
    }
    setSaving(true);
    setError(null);
    try {
      await onSubmit(built.body);
    } catch (err) {
      setError(err instanceof Error ? err.message : 'Could not save your result.');
      setSaving(false);
    }
  };

  return (
    <View testID={`lift-editor-${reps}`} style={styles.form}>
      <View style={styles.row}>
        <Field
          testID="lift-weight"
          label={`${reps}RM weight (kg)`}
          value={weight}
          onChangeText={setWeight}
          keyboardType="decimal-pad"
          placeholder="0"
          autoFocus
        />
      </View>
      <Field
        testID="lift-note"
        label="Note"
        value={note}
        onChangeText={setNote}
        multiline
        maxLength={NOTE_MAX_LENGTH + 50}
        placeholder="Optional"
      />
      {error !== null && <Text testID="lift-error" size="meta" tone={Status.danger}>{error}</Text>}
      <View style={styles.actions}>
        <View style={styles.grow}>
          <Button testID="lift-save" label="Save" loading={saving} onPress={save} />
        </View>
        <View style={styles.cancel}>
          <Button testID="lift-cancel" variant="quiet" label="Cancel" disabled={saving} onPress={onCancel} />
        </View>
      </View>
    </View>
  );
}
