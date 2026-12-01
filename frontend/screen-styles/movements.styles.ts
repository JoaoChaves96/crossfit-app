import { StyleSheet } from 'react-native';
import { Ground, Ink, Line, Radius, Space, Type } from '@/constants/design';

export const styles = StyleSheet.create({
  search: {
    height: 46,
    borderRadius: Radius.control,
    backgroundColor: Ground.surface,
    borderWidth: 1,
    borderColor: Line.divider,
    paddingHorizontal: Space.base,
    fontFamily: Type.family.regular,
    fontSize: Type.size.body,
    color: Ink.strong,
    // react-native-web honours 'none'; the border colour carries focus instead.
    outlineStyle: 'none' as unknown as 'solid',
  },
  searchFocused: { borderColor: Ink.strong },
  groups: { gap: Space.lg },
  group: { gap: Space.sm },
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
    gap: Space.md,
    paddingHorizontal: Space.base,
    paddingVertical: Space.md,
    minHeight: 52,
  },
  divider: { borderTopWidth: 1, borderTopColor: Line.hairline },
  name: { flex: 1 },
  last: { alignItems: 'flex-end' },
});
