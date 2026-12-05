import { StyleSheet } from 'react-native';
import { Ground, Line, Space } from '@/constants/design';

export const styles = StyleSheet.create({
  tabBar: {
    flexDirection: 'row',
    backgroundColor: Ground.surface,
    borderTopWidth: StyleSheet.hairlineWidth,
    borderTopColor: Line.hairline,
    paddingTop: 6,
    justifyContent: 'space-around',
    alignItems: 'center',
  },
  tabItem: {
    flex: 1,
    alignItems: 'center',
    justifyContent: 'center',
    gap: Space.xs,
    paddingVertical: Space.xs,
  },
});
