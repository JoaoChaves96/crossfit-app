import React from 'react';
import { Pressable, StyleSheet, View } from 'react-native';
import { useTranslation } from 'react-i18next';
import { Text } from '@/components/cleanink';
import { Accent, Ink, Radius, Space } from '@/constants/design';

const DAY_KEYS = ['mon', 'tue', 'wed', 'thu', 'fri', 'sat', 'sun'] as const;

interface DayStripProps {
  /** Seven `YYYY-MM-DD` strings, Monday first. */
  days: string[];
  selected: string;
  /** Days that have at least one class: they get a dot. */
  marked: Set<string>;
  onSelect: (iso: string) => void;
}

/** A Monday–Sunday row of day pills; the selected day is ink-filled (the accent stays on the primary action). */
export function DayStrip({ days, selected, marked, onSelect }: DayStripProps) {
  const { t } = useTranslation();
  return (
    <View style={styles.strip}>
      {days.map((iso, idx) => {
        const active = iso === selected;
        return (
          <Pressable
            key={iso}
            testID={`schedule-day-${iso}`}
            accessibilityRole="button"
            accessibilityState={{ selected: active }}
            style={[styles.pill, active && styles.pillActive]}
            onPress={() => onSelect(iso)}>
            <Text size="label" weight="medium" tone={active ? Accent.on : 'muted'}>
              {t(`datetime.weekdayShort.${DAY_KEYS[idx]}`)}
            </Text>
            <Text size="body" weight="bold" tone={active ? Accent.on : 'strong'}>
              {Number(iso.slice(8))}
            </Text>
            <View style={[styles.dot, marked.has(iso) && { backgroundColor: active ? Accent.on : Ink.muted }]} />
          </Pressable>
        );
      })}
    </View>
  );
}

const styles = StyleSheet.create({
  strip: { flexDirection: 'row', gap: Space.hair },
  pill: {
    flex: 1,
    paddingVertical: Space.sm,
    paddingHorizontal: Space.xs,
    borderRadius: Radius.control,
    alignItems: 'center',
    gap: Space.hair,
  },
  pillActive: { backgroundColor: Ink.strong },
  dot: { width: 4, height: 4, borderRadius: 2, backgroundColor: 'transparent' },
});
