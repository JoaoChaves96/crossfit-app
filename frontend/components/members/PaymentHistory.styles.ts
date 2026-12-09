import { StyleSheet } from 'react-native';
import { Line, Space } from '@/constants/design';

export const styles = StyleSheet.create({
  root: { gap: Space.sm },
  row: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: Space.md,
    paddingVertical: Space.sm,
    borderTopWidth: 1,
    borderTopColor: Line.hairline,
  },
  info: { flex: 1, gap: Space.hair },
  struck: { textDecorationLine: 'line-through' },
});
