import { StyleSheet } from 'react-native';
import { Ground, Ink, Line, Radius, Space } from '@/constants/design';

export const styles = StyleSheet.create({
  bar: {
    borderRadius: Radius.card,
    borderWidth: 1,
    borderColor: Line.hairline,
    backgroundColor: Ground.surface,
    padding: Space.base,
    gap: Space.sm,
  },
  controls: {
    flexDirection: 'row',
    flexWrap: 'wrap',
    alignItems: 'flex-end',
    gap: Space.base,
  },
  method: {
    width: 180,
  },
  dateField: {
    gap: Space.xs,
    width: 150,
  },
  dateInput: {
    borderRadius: Radius.control,
    borderWidth: 1,
    borderColor: Line.divider,
    backgroundColor: Ground.surface,
    paddingHorizontal: Space.md,
    paddingVertical: Space.sm,
    minHeight: 46,
    color: Ink.strong,
  },
  action: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: Space.md,
    marginLeft: 'auto',
  },
});
