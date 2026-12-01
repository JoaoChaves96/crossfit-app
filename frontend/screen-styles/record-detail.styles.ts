import { StyleSheet } from 'react-native';
import { Line, Space } from '@/constants/design';

export const styles = StyleSheet.create({
  stack: { gap: Space.lg },
  columns: { flexDirection: 'row', alignItems: 'flex-start', gap: Space.xxl },
  column: { flex: 1, gap: Space.lg },
  results: { gap: Space.base },
  resultsHead: { flexDirection: 'row', alignItems: 'baseline', justifyContent: 'space-between' },
  section: { gap: Space.md, paddingTop: Space.base, borderTopWidth: 1, borderTopColor: Line.hairline },
  best: { gap: Space.xs },
});
