import { StyleSheet } from 'react-native';
import { Line, Space } from '@/constants/design';

export const styles = StyleSheet.create({
  list: { gap: 0 },
  row: { gap: Space.xs, paddingVertical: Space.md, borderTopWidth: 1, borderTopColor: Line.hairline },
  top: { flexDirection: 'row', alignItems: 'center', justifyContent: 'space-between', gap: Space.md },
  score: { flexDirection: 'row', alignItems: 'center', gap: Space.sm, flexShrink: 1, flexWrap: 'wrap' },
  actions: { flexDirection: 'row', gap: Space.xs },
  action: { paddingHorizontal: Space.sm, paddingVertical: Space.xs },
  editing: { paddingVertical: Space.md, borderTopWidth: 1, borderTopColor: Line.hairline, gap: Space.md },
});
