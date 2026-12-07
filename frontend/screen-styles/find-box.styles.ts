import { StyleSheet } from 'react-native';
import { Ground, Ink, Line, Radius, Space, Type } from '@/constants/design';
import { styles as shell } from '@/screen-styles/invites.styles';

// Shell (rail, page header, divider) is shared with the owner screens on
// purpose: Find a box sits in the same navigation as Members and Invites. A
// person with no gym has no navigation, so they get the plain header below,
// which is the Notifications one (icon-only back, title beside it).
export const styles = StyleSheet.create({
  root: shell.root,
  rootMobile: shell.rootMobile,
  main: shell.main,
  mainMobile: shell.mainMobile,
  // Title 24 from the top; the body's own 24 sets the gap to the search field, as on Members.
  pageHeader: { ...shell.pageHeader, paddingBottom: 0 },

  screen: {
    flex: 1,
    backgroundColor: Ground.base,
  },
  plainHeader: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: Space.sm,
    paddingHorizontal: Space.lg,
    paddingVertical: Space.md,
    backgroundColor: Ground.surface,
    borderBottomWidth: 1,
    borderBottomColor: Line.hairline,
  },

  // Athlete on desktop: the top bar, then the centred column the tab screens use.
  athleteArea: {
    alignItems: 'center',
    paddingVertical: Space.xxl,
    paddingHorizontal: Space.jumbo,
  },
  athleteColumn: {
    width: 1000,
    maxWidth: '100%',
    gap: Space.xl,
  },
  athleteSearch: {
    maxWidth: 720,
    gap: Space.md,
  },

  body: {
    padding: Space.xl,
    gap: Space.md,
    width: '100%',
    maxWidth: 720,
  },
  // Same field as the owner forms (Announcements).
  input: {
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

  locationRow: {
    flexDirection: 'row',
    alignItems: 'center',
    justifyContent: 'space-between',
    gap: Space.md,
  },

  // The toggle's track fills its parent; without a width it collapses beside the button.
  viewToggle: {
    width: 160,
  },

  // Results: one hairline card, rows separated by hairlines.
  list: {
    backgroundColor: Ground.surface,
    borderWidth: 1,
    borderColor: Line.hairline,
    borderRadius: Radius.card,
    overflow: 'hidden',
  },
  row: {
    flexDirection: 'row',
    gap: Space.md,
    padding: Space.base,
  },
  // The pin the person tapped on the map.
  rowSelected: {
    backgroundColor: Ground.sunken,
  },
  rowDivider: {
    borderTopWidth: 1,
    borderTopColor: Line.hairline,
  },
  rowText: {
    flex: 1,
    gap: Space.hair,
  },
  rowAsk: {
    marginTop: Space.xs,
  },

  // Empty state: the app's icon-circle treatment.
  empty: {
    alignItems: 'center',
    gap: Space.md,
    paddingVertical: Space.jumbo,
    paddingHorizontal: Space.xl,
  },
  emptyIconCircle: {
    width: 64,
    height: 64,
    borderRadius: 32,
    backgroundColor: Ground.sunken,
    alignItems: 'center',
    justifyContent: 'center',
  },
  emptyText: {
    textAlign: 'center',
    maxWidth: 360,
  },
});
