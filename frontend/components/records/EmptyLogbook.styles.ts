import { StyleSheet } from 'react-native';
import { Ground, Line, Radius, Space } from '@/constants/design';

export const styles = StyleSheet.create({
  wrap: { gap: Space.base, paddingTop: Space.base },
  intro: { gap: Space.xs },
  list: {
    backgroundColor: Ground.surface,
    borderRadius: Radius.card,
    borderWidth: 1,
    borderColor: Line.hairline,
    overflow: 'hidden',
  },
  row: {
    flexDirection: 'row',
    alignItems: 'center',
    justifyContent: 'space-between',
    gap: Space.base,
    paddingHorizontal: Space.base,
    paddingVertical: Space.md,
    minHeight: 56,
  },
  divider: { borderTopWidth: 1, borderTopColor: Line.hairline },
  rowMain: { flex: 1, gap: Space.hair },
});
