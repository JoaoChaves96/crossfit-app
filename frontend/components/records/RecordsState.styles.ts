import { StyleSheet } from 'react-native';
import { Ground, Line, Radius, Space } from '@/constants/design';

export const styles = StyleSheet.create({
  skeletonList: {
    backgroundColor: Ground.surface,
    borderRadius: Radius.card,
    borderWidth: 1,
    borderColor: Line.hairline,
    overflow: 'hidden',
  },
  skeletonRow: {
    flexDirection: 'row',
    justifyContent: 'space-between',
    alignItems: 'center',
    paddingHorizontal: Space.base,
    paddingVertical: Space.base,
    gap: Space.base,
  },
  skeletonDivider: { borderTopWidth: 1, borderTopColor: Line.hairline },
  skeletonCol: { gap: Space.sm },
  bar: { height: 12, borderRadius: Radius.chip, backgroundColor: Ground.sunken },
  error: { paddingVertical: Space.xxl, alignItems: 'center', gap: Space.base },
  retry: { width: 160 },
});
