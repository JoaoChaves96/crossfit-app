import React, { useState } from 'react';
import { Pressable } from 'react-native';
import { useRouter } from 'expo-router';
import { useTranslation } from 'react-i18next';
import { Icon } from '@/components/cleanink';
import { Space } from '@/constants/design';
import { OwnerNavDrawer } from '@/components/OwnerNavDrawer';
import { AppSidebar } from '@/components/AppSidebar';
import { useAuth } from '@/hooks/useAuth';

interface NavButtonProps {
  activeItem?: string;
}

/**
 * NavButton — the top-left hamburger button that opens a role-aware sidebar drawer.
 *
 * Uses the same drawer shell (OwnerNavDrawer) as the existing owner/coach screens,
 * but renders AppSidebar inside it. The button reads the current role from the
 * auth context and passes it to the sidebar.
 */
export function NavButton({ activeItem }: NavButtonProps) {
  const [drawerVisible, setDrawerVisible] = useState(false);
  const router = useRouter();
  const auth = useAuth();
  const { t } = useTranslation();

  const role = (auth?.user?.role || 'athlete') as 'athlete' | 'coach' | 'owner';

  const handleNavigate = (href: string) => {
    setDrawerVisible(false);
    router.push(href as never);
  };

  return (
    <>
      <Pressable
        onPress={() => setDrawerVisible(true)}
        testID="nav-button-open-drawer"
        accessibilityLabel={t('nav.gymMenu')}
        style={{ padding: Space.md }}>
        <Icon name="menu" size={24} tone="strong" />
      </Pressable>

      <OwnerNavDrawer visible={drawerVisible} onClose={() => setDrawerVisible(false)}>
        <AppSidebar
          role={role}
          activeItem={activeItem}
          onNavigate={handleNavigate}
        />
      </OwnerNavDrawer>
    </>
  );
}
