import React from 'react';
import { Pressable, View } from 'react-native';
import type { components } from '@/types/api.gen';
import { Ink } from '@/constants/design';
import { Icon, Text } from '@/components/cleanink';
import { styles } from './EmptyLogbook.styles';

type Movement = components['schemas']['MovementDto'];

/** Starter suggestions: movement name and the line that sells it. */
export const STARTERS = [
  { name: 'Fran', hint: 'The classic. 21-15-9, thrusters and pull-ups.' },
  { name: 'Back Squat', hint: 'Find your rep maxes.' },
  { name: 'Murph', hint: 'The Memorial Day hero workout.' },
] as const;

interface EmptyLogbookProps {
  catalogue: Movement[];
  onOpen: (movement: Movement) => void;
}

/** An empty record book that teaches: three places to start. A starter missing from the catalogue is hidden. */
export function EmptyLogbook({ catalogue, onOpen }: EmptyLogbookProps) {
  const found = STARTERS.flatMap((s) => {
    const movement = catalogue.find((m) => m.name === s.name);
    return movement ? [{ movement, hint: s.hint }] : [];
  });
  return (
    <View testID="records-empty" style={styles.wrap}>
      <View style={styles.intro}>
        <Text size="title" weight="bold" tracking="snug">Your record book is empty</Text>
        <Text size="body" tone={Ink.muted}>Log a result after class and it lands here. Start with one of these.</Text>
      </View>
      {found.length > 0 && (
        <View style={styles.list}>
          {found.map(({ movement, hint }, i) => (
            <Pressable
              key={movement.id}
              testID={`starter-${movement.name}`}
              accessibilityRole="button"
              onPress={() => onOpen(movement)}
              style={[styles.row, i > 0 && styles.divider]}
            >
              <View style={styles.rowMain}>
                <Text size="body" weight="semibold">{movement.name}</Text>
                <Text size="meta" tone={Ink.muted}>{hint}</Text>
              </View>
              <Icon name="chevronForward" size={16} tone={Ink.faint} />
            </Pressable>
          ))}
        </View>
      )}
    </View>
  );
}
