import React, { useState } from 'react';
import { TextInput, TextInputProps, View } from 'react-native';
import { Ink } from '@/constants/design';
import { Text } from '@/components/cleanink';
import { styles } from './Field.styles';

interface FieldProps extends Omit<TextInputProps, 'style'> {
  label: string;
  multiline?: boolean;
}

/** A labelled text input in the Clean Ink control shape. */
export function Field({ label, multiline, ...input }: FieldProps) {
  const [focused, setFocused] = useState(false);
  return (
    <View style={styles.field}>
      <Text size="meta" weight="semibold" tone={Ink.muted}>{label}</Text>
      <TextInput
        accessibilityLabel={label}
        placeholderTextColor={Ink.faint}
        multiline={multiline}
        style={[styles.input, multiline && styles.multiline, focused && styles.focused]}
        {...input}
        onFocus={() => setFocused(true)}
        onBlur={() => setFocused(false)}
      />
    </View>
  );
}
