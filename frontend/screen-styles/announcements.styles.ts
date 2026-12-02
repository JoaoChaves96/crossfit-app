import { StyleSheet } from 'react-native';
import { Ground, Ink, Line, Radius, Space, Type } from '@/constants/design';
import { styles as shell } from '@/screen-styles/invites.styles';

// Shell (sidebar + header) is shared with the invites screen on purpose: both
// are owner screens with the same chrome.
export const styles = StyleSheet.create({
  root: shell.root,
  main: shell.main,
  mainMobile: shell.mainMobile,
  pageHeader: shell.pageHeader,
  pageHeaderLeft: shell.pageHeaderLeft,
  headerActions: shell.headerActions,
  headerDivider: shell.headerDivider,
  hamburgerBtn: shell.hamburgerBtn,
  centeredState: shell.centeredState,
  errorText: shell.errorText,

  body: {
    padding: Space.xl,
    gap: Space.md,
    maxWidth: 720,
  },
  input: {
    minHeight: 160,
    borderWidth: 1,
    borderColor: Line.divider,
    borderRadius: Radius.control,
    backgroundColor: Ground.surface,
    paddingHorizontal: Space.md,
    paddingVertical: Space.md,
    fontFamily: Type.family.regular,
    fontSize: Type.size.body,
    color: Ink.strong,
  },
  footerRow: {
    flexDirection: 'row',
    alignItems: 'center',
    justifyContent: 'space-between',
    gap: Space.md,
  },
});
