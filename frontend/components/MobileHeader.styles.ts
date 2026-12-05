import { StyleSheet } from 'react-native';
import { Ground, Line, Space } from '@/constants/design';

export const styles = StyleSheet.create({
  header: {
    backgroundColor: Ground.surface,
    borderBottomWidth: StyleSheet.hairlineWidth,
    borderBottomColor: Line.hairline,
  },
  headerRow: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: Space.sm,
    paddingHorizontal: Space.lg,
    paddingVertical: Space.md,
  },
  spacer: {
    flex: 1,
  },
  rightAction: {
    marginLeft: Space.sm,
  },
});
