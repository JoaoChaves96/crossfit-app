import { StyleSheet } from 'react-native';
import { Ground, Line, Radius, Space } from '@/constants/design';

export const styles = StyleSheet.create({
  root: { gap: Space.base },
  stepper: { flexDirection: 'row', alignItems: 'center', gap: Space.md },
  step: { padding: Space.sm },
  monthLabel: { minWidth: 160, textAlign: 'center' },
  card: {
    borderRadius: Radius.card,
    borderWidth: 1,
    borderColor: Line.hairline,
    backgroundColor: Ground.surface,
    paddingHorizontal: Space.base,
  },
  row: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: Space.md,
    paddingVertical: Space.md,
    borderTopWidth: 1,
    borderTopColor: Line.hairline,
  },
  first: { borderTopWidth: 0 },
  info: { flex: 1, gap: Space.hair },
  struck: { textDecorationLine: 'line-through' },
});
