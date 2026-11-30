import React from 'react';
import { Pressable, View } from 'react-native';
import type { components } from '@/types/api.gen';
import { Ink, Line } from '@/constants/design';
import { StatusChip, Text } from '@/components/cleanink';
import { SCALING_LABEL, deltaText, formatResult, relativeDate } from '@/utils/personal-records';
import { TABULAR } from './figures';
import { styles } from './FeedEntry.styles';

type FeedItem = components['schemas']['FeedItemDto'];

interface FeedEntryProps {
  item: FeedItem;
  divider: boolean;
  onPress: (item: FeedItem) => void;
}

/** One logged result: the movement on the left, the figure on the right. */
export function FeedEntry({ item, divider, onPress }: FeedEntryProps) {
  const meta = [relativeDate(item.loggedAt), deltaText(item)].filter(Boolean).join(' · ');
  return (
    <Pressable
      testID={`feed-row-${item.recordId}`}
      accessibilityRole="button"
      onPress={() => onPress(item)}
      style={[styles.row, divider && styles.divider, divider && { borderTopColor: Line.hairline }]}
    >
      <View style={styles.main}>
        <View style={styles.titleRow}>
          <Text size="body" weight="semibold">{item.movementName}</Text>
          {item.isPr && <StatusChip tone="neutral" label="PR" />}
        </View>
        <Text size="meta" tone={Ink.muted}>{meta}</Text>
        {item.note ? <Text size="meta" tone={Ink.faint} numberOfLines={1}>{item.note}</Text> : null}
      </View>
      <View style={styles.result}>
        <Text size="lead" weight="bold" tracking="snug" style={TABULAR}>
          {formatResult(item.scoreType, item) ?? '-'}
        </Text>
        {item.scaling ? <Text size="meta" tone={Ink.muted}>{SCALING_LABEL[item.scaling]}</Text> : null}
      </View>
    </Pressable>
  );
}
