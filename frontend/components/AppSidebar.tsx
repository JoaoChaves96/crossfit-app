import React from 'react';
import { Pressable, View } from 'react-native';
import { useRouter } from 'expo-router';
import { useTranslation } from 'react-i18next';
import { SafeScreen } from '@/components/SafeScreen';
import { GymMenu } from '@/components/GymMenu';
import { Text, Icon, type IconName } from '@/components/cleanink';
import { Space, Status } from '@/constants/design';
import { useAuth } from '@/hooks/useAuth';
import { useResponsiveLayout } from '@/hooks/useResponsiveLayout';
import { styles } from './AppSidebar.styles';

// ─── Nav model ──────────────────────────────────────────────────────────────
//
// Role-aware navigation sidebar. Renders different sets of items based on the
// current role: athletes see the five tab destinations, coaches see those plus
// assigned classes, owners see those plus owner-specific extras.
//
// Keys are unique per role and match routes to avoid activeItem collisions:
// the Schedule tab uses "schedule" for every role; coach My Classes uses
// "coach-classes".

export interface AppNavItem {
  labelKey: string;
  key: string;
  href: string;
  icon: IconName;
}

// Five tab destinations, common to all roles.
// Keys: schedule, my-bookings, training-history, records, profile
const TAB_ITEMS: AppNavItem[] = [
  { labelKey: 'nav.schedule', key: 'schedule', href: '/(tabs)/schedule', icon: 'schedule' },
  { labelKey: 'nav.tabBookings', key: 'my-bookings', href: '/(tabs)/my-bookings', icon: 'classes' },
  { labelKey: 'nav.tabTraining', key: 'training-history', href: '/(tabs)/training-history', icon: 'classes' },
  { labelKey: 'nav.records', key: 'records', href: '/(tabs)/records', icon: 'coach' },
  { labelKey: 'nav.profile', key: 'profile', href: '/(tabs)/profile', icon: 'coach' },
];

// Find a box: search for boxes that have listed themselves. Offered to every
// role, right after the five tabs. Reuses the screen's own title as its label.
const FIND_BOX_ITEM: AppNavItem = {
  labelKey: 'findBox.cta',
  key: 'find-box',
  href: '/find-box',
  icon: 'place',
};

// Coach-specific extras.
// Key: coach-classes (distinct from owner class-management)
const COACH_EXTRAS: AppNavItem[] = [
  { labelKey: 'nav.myClasses', key: 'coach-classes', href: '/coach-classes', icon: 'classes' },
];

// Owner-specific extras.
// Keys: members, coaches, invites, announcements, settings. Schedule is the
// shared tab; class management is reached by tapping a class.
const OWNER_EXTRAS: AppNavItem[] = [
  { labelKey: 'nav.members', key: 'members', href: '/members', icon: 'members' },
  { labelKey: 'nav.coaches', key: 'coaches', href: '/coaches', icon: 'coach' },
  { labelKey: 'nav.invites', key: 'invites', href: '/invites', icon: 'invites' },
  { labelKey: 'nav.announcements', key: 'announcements', href: '/announcements', icon: 'mail' },
  { labelKey: 'nav.settings', key: 'settings', href: '/gym-settings', icon: 'settings' },
];

function getItemsForRole(role: 'athlete' | 'coach' | 'owner'): AppNavItem[] {
  switch (role) {
    case 'athlete':
      return [...TAB_ITEMS, FIND_BOX_ITEM];
    case 'coach':
      return [...TAB_ITEMS, FIND_BOX_ITEM, ...COACH_EXTRAS];
    case 'owner':
      return [...TAB_ITEMS, FIND_BOX_ITEM, ...OWNER_EXTRAS];
    default:
      return [...TAB_ITEMS, FIND_BOX_ITEM];
  }
}

interface AppSidebarProps {
  role: 'athlete' | 'coach' | 'owner';
  activeItem?: string;
  onNavigate?: (href: string) => void;
}

// The mobile drawer's gym name is the gym switcher (the owner and coach mobile
// headers show the screen title now, so this is where switching lives there).
// Its own component so the gym-list fetch happens only where the menu is shown
// (the drawer mounts its children only while open).
function DrawerGymName() {
  return (
    <View style={styles.sidebarLogo}>
      <GymMenu />
    </View>
  );
}

export function AppSidebar({ role, activeItem, onNavigate }: AppSidebarProps) {
  const { t } = useTranslation();
  const router = useRouter();
  const { logout } = useAuth();
  const { isMobile } = useResponsiveLayout();

  const items = getItemsForRole(role);

  // With no handler the sidebar routes itself (the persistent desktop rail).
  const handlePress = (item: AppNavItem) => {
    if (onNavigate) onNavigate(item.href);
    else router.push(item.href as never);
  };

  const handleLogout = async () => {
    await logout();
    router.replace('/login' as never);
  };

  // Top-left identity: desktop rail shows GymMenu for coach, BoxOps logo for owner;
  // the mobile drawer starts with the gym name for every role.
  const showGymMenuDesktop = role === 'coach' && !isMobile;
  const showLogoDesktop = role === 'owner' && !isMobile;

  return (
    <SafeScreen style={styles.sidebar} extraTopPadding={Space.lg}>
      {isMobile && <DrawerGymName />}
      {showGymMenuDesktop && (
        <View style={styles.sidebarLogo}>
          <GymMenu />
        </View>
      )}
      {showLogoDesktop && (
        <View style={styles.sidebarLogo}>
          <Icon name="gym" size={20} tone="strong" />
          <Text weight="bold" size="title" tone="strong">BoxOps</Text>
        </View>
      )}
      <View style={styles.navGroup}>
        {items.map((item) => {
          const isActive = item.key === activeItem;
          const tone = isActive ? 'strong' : 'muted';
          return (
            <Pressable
              key={`${role}-${item.key}`}
              testID={`nav-${item.key}`}
              style={[
                styles.navItem,
                isActive && styles.navItemActive,
              ]}
              onPress={() => handlePress(item)}>
              <Icon name={item.icon} size={18} tone={tone} />
              <Text weight={isActive ? 'semibold' : 'medium'} tone={tone}>
                {t(item.labelKey)}
              </Text>
            </Pressable>
          );
        })}
      </View>

      {/* The mobile drawer signs out every role; on desktop only the owner rail does
          (the coach's GymMenu carries it there). */}
      {(isMobile || role === 'owner') && (
        <View style={styles.footer}>
          <Pressable testID="nav-logout" style={styles.logoutItem} onPress={handleLogout}>
            <Icon name="logout" size={18} tone={Status.danger} />
            <Text weight="medium" tone={Status.danger}>{t('common.logOut')}</Text>
          </Pressable>
        </View>
      )}
    </SafeScreen>
  );
}

/** Persistent left rail on desktop for owner and coach screens; nothing on mobile (NavButton opens it). */
export function DesktopNav({ activeItem }: { activeItem: string }) {
  const { user } = useAuth();
  const { isMobile } = useResponsiveLayout();
  if (isMobile || !user || user.role === 'athlete') return null;
  return <AppSidebar role={user.role as 'coach' | 'owner'} activeItem={activeItem} />;
}
