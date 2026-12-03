import React from 'react';
import { Pressable, View } from 'react-native';
import { useTranslation } from 'react-i18next';
import type { components } from '@/types/api.gen';
import { Ink } from '@/constants/design';
import { Icon, Text } from '@/components/cleanink';
import { styles } from './EmptyLogbook.styles';

type Movement = components['schemas']['MovementDto'];

/** Starter suggestions: movement name and the locale key of the line that sells it. */
export const STARTERS = [
  { name: 'Fran', hintKey: 'records.empty.hintFran' },
  { name: 'Back Squat', hintKey: 'records.empty.hintBackSquat' },
  { name: 'Murph', hintKey: 'records.empty.hintMurph' },
] as const;

interface EmptyLogbookProps {
  catalogue: Movement[];
  onOpen: (movement: Movement) => void;
}

/** An empty record book that teaches: three places to start. A starter missing from the catalogue is hidden. */
export function EmptyLogbook({ catalogue, onOpen }: EmptyLogbookProps) {
  const { t } = useTranslation();
  const found = STARTERS.flatMap((s) => {
    const movement = catalogue.find((m) => m.name === s.name);
    return movement ? [{ movement, hintKey: s.hintKey }] : [];
  });
  return (
    <View testID="records-empty" style={styles.wrap}>
      <View style={styles.intro}>
        <Text size="title" weight="bold" tracking="snug">{t('records.empty.title')}</Text>
        <Text size="body" tone={Ink.muted}>{t('records.empty.body')}</Text>
      </View>
      {found.length > 0 && (
        <View style={styles.list}>
          {found.map(({ movement, hintKey }, i) => (
            <Pressable
              key={movement.id}
              testID={`starter-${movement.name}`}
              accessibilityRole="button"
              onPress={() => onOpen(movement)}
              style={[styles.row, i > 0 && styles.divider]}
            >
              <View style={styles.rowMain}>
                <Text size="body" weight="semibold">{movement.name}</Text>
                <Text size="meta" tone={Ink.muted}>{t(hintKey)}</Text>
              </View>
              <Icon name="chevronForward" size={16} tone={Ink.faint} />
            </Pressable>
          ))}
        </View>
      )}
    </View>
  );
}
