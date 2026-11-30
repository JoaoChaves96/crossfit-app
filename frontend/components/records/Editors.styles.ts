import { StyleSheet } from 'react-native';
import { Space } from '@/constants/design';

export const styles = StyleSheet.create({
  form: { gap: Space.md },
  row: { flexDirection: 'row', gap: Space.md },
  actions: { flexDirection: 'row', gap: Space.sm, alignItems: 'center' },
  grow: { flex: 1 },
  cancel: { width: 104 },
});
