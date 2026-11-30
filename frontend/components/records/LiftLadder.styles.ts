import { StyleSheet } from 'react-native';
import { Ground, Line, Radius, Space } from '@/constants/design';

export const styles = StyleSheet.create({
  ladder: {
    backgroundColor: Ground.surface,
    borderRadius: Radius.card,
    borderWidth: 1,
    borderColor: Line.hairline,
    overflow: 'hidden',
  },
  row: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: Space.md,
    paddingHorizontal: Space.base,
    paddingVertical: Space.md,
    minHeight: 56,
  },
  divider: { borderTopWidth: 1, borderTopColor: Line.hairline },
  label: { width: 48 },
  main: { flex: 1, gap: Space.hair },
  value: { alignItems: 'flex-end', gap: Space.hair },
  open: { backgroundColor: Ground.base, paddingHorizontal: Space.base, paddingVertical: Space.md, gap: Space.md },
});
