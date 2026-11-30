import { StyleSheet } from 'react-native';
import { Ground, Line, Space } from '@/constants/design';

export const styles = StyleSheet.create({
  screen: { flex: 1, backgroundColor: Ground.base },
  header: {
    backgroundColor: Ground.surface,
    flexDirection: 'row',
    alignItems: 'center',
    gap: Space.sm,
    paddingHorizontal: Space.lg,
    paddingBottom: Space.md,
    borderBottomWidth: 1,
    borderBottomColor: Line.hairline,
  },
  backBtn: { padding: Space.xs, marginLeft: -Space.xs },
  headerTitle: { flex: 1 },
  content: { paddingHorizontal: Space.lg, paddingTop: Space.base, paddingBottom: Space.xxl, gap: Space.base },
});

export const desktopStyles = StyleSheet.create({
  contentArea: { alignItems: 'center', paddingVertical: Space.xxl, paddingHorizontal: Space.jumbo },
  inner: { width: '100%', gap: Space.lg },
  backRow: { flexDirection: 'row', alignItems: 'center', gap: Space.xs, alignSelf: 'flex-start' },
  titleRow: { flexDirection: 'row', alignItems: 'center', justifyContent: 'space-between', gap: Space.base },
  action: { width: 168 },
});
