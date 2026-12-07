import { StyleSheet } from 'react-native';
import { Ground, Ink, Line, Radius, Space, Type } from '@/constants/design';
import { styles as shell } from '@/screen-styles/invites.styles';

// Shell (sidebar + header) is shared with the invites screen on purpose: both
// are owner screens with the same chrome.
export const styles = StyleSheet.create({
  root: shell.root,
  rootMobile: shell.rootMobile,
  main: shell.main,
  mainMobile: shell.mainMobile,
  // Announcements keeps its white header band (and divider); only Invites and Find a box moved to the page ground.
  pageHeader: {
    ...shell.pageHeader,
    backgroundColor: Ground.surface,
    paddingTop: Space.jumbo,
    paddingBottom: Space.base,
  },
  pageHeaderLeft: shell.pageHeaderLeft,
  headerActions: shell.headerActions,
  headerDivider: shell.headerDivider,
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
