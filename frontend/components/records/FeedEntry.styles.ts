import { StyleSheet } from 'react-native';
import { Space } from '@/constants/design';

export const styles = StyleSheet.create({
  row: {
    flexDirection: 'row',
    alignItems: 'flex-start',
    justifyContent: 'space-between',
    gap: Space.base,
    paddingHorizontal: Space.base,
    paddingVertical: Space.md,
  },
  divider: { borderTopWidth: 1 },
  main: { flex: 1, gap: Space.hair },
  titleRow: { flexDirection: 'row', alignItems: 'center', flexWrap: 'wrap', gap: Space.sm },
  result: { alignItems: 'flex-end', gap: Space.hair, flexShrink: 0 },
});
