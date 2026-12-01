import { StyleSheet } from 'react-native';
import { Ground, Line, Radius, Space } from '@/constants/design';

export const styles = StyleSheet.create({
  groups: { gap: Space.lg },
  group: { gap: Space.sm },
  list: {
    backgroundColor: Ground.surface,
    borderRadius: Radius.card,
    borderWidth: 1,
    borderColor: Line.hairline,
    overflow: 'hidden',
  },
  quietRow: {
    flexDirection: 'row',
    alignItems: 'center',
    justifyContent: 'space-between',
    paddingVertical: Space.md,
    paddingHorizontal: Space.xs,
    borderTopWidth: 1,
    borderTopColor: Line.hairline,
  },
  more: { alignSelf: 'center', width: 180 },
  moreError: { alignItems: 'center', gap: Space.sm },
});
