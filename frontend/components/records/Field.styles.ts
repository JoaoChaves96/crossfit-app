import { StyleSheet } from 'react-native';
import { Ground, Ink, Line, Radius, Space, Type } from '@/constants/design';

export const styles = StyleSheet.create({
  field: { gap: Space.xs, flex: 1 },
  input: {
    height: 46,
    borderRadius: Radius.control,
    backgroundColor: Ground.surface,
    borderWidth: 1,
    borderColor: Line.divider,
    paddingHorizontal: Space.base,
    fontFamily: Type.family.semibold,
    fontSize: Type.size.body,
    color: Ink.strong,
    fontVariant: ['tabular-nums'],
    // react-native-web honours 'none'; the border colour carries focus instead.
    outlineStyle: 'none' as unknown as 'solid',
  },
  focused: { borderColor: Ink.strong },
  multiline: { height: undefined, minHeight: 64, paddingTop: Space.md, textAlignVertical: 'top' },
});
