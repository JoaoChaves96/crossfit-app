import { StyleSheet } from 'react-native';

export const styles = StyleSheet.create({
  row: {
    flex: 1,
    flexDirection: 'row',
  },
  // minWidth 0 lets the tab content shrink beside the fixed-width rail.
  content: {
    flex: 1,
    minWidth: 0,
  },
});
