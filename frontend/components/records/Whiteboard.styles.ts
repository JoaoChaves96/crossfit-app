import { StyleSheet } from 'react-native';
import { Ground, Line, Radius, Space } from '@/constants/design';

export const styles = StyleSheet.create({
  board: {
    backgroundColor: Ground.surface,
    borderWidth: 1,
    borderColor: Line.divider,
    borderRadius: Radius.card,
    padding: Space.xl,
    gap: Space.xl,
  },
  boardLarge: { padding: Space.xxl, gap: Space.xxl },
  boardEmpty: { paddingVertical: Space.xl },
  format: { gap: Space.xs },
  // Past the Type ramp on purpose: the rep scheme is the one figure this page exists to show.
  scheme: { fontSize: 56, lineHeight: 60 },
  schemeSmall: { fontSize: 44, lineHeight: 48 },
  lines: {},
  line: {
    flexDirection: 'row',
    alignItems: 'baseline',
    gap: Space.base,
    paddingVertical: Space.base,
    borderTopWidth: 1,
    borderTopColor: Line.hairline,
  },
  index: { width: 20 },
  lineText: { flex: 1 },
  best: { gap: Space.xs, paddingTop: Space.lg, borderTopWidth: 1, borderTopColor: Line.divider },
});
