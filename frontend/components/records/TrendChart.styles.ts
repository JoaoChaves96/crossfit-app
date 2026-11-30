import { StyleSheet } from 'react-native';
import { Ground, Line, Radius, Space } from '@/constants/design';

export const CHART_HEIGHT = 160;

export const styles = StyleSheet.create({
  wrap: { gap: Space.sm },
  readout: { minHeight: 20 },
  card: {
    backgroundColor: Ground.surface,
    borderRadius: Radius.card,
    borderWidth: 1,
    borderColor: Line.hairline,
    padding: Space.base,
    gap: Space.sm,
  },
  plot: { flexDirection: 'row', gap: Space.sm, height: CHART_HEIGHT },
  yLabels: { justifyContent: 'space-between', alignItems: 'flex-end' },
  svgBox: { flex: 1 },
  xLabels: { flexDirection: 'row', justifyContent: 'space-between' },
  empty: { paddingVertical: Space.base },
});
