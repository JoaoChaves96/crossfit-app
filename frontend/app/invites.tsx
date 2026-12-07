import React, { useState } from 'react';
import { formatDate as formatLocaleDate } from '@/utils/format-date';
import {
  View,
  FlatList,
  TouchableOpacity,
  ScrollView,
  ActivityIndicator,
} from 'react-native';
import { useLocalSearchParams } from 'expo-router';
import { useTranslation } from 'react-i18next';
import i18n from '@/i18n';
import { useAuth } from '@/hooks/useAuth';
import { useGym } from '@/hooks/useGym';
import { components } from '@/types/api.gen';
import { createApiClient } from '@/utils/api-client';
import { showError } from '@/utils/alert';
import { Accent, Space, Status } from '@/constants/design';
import { Text, Icon, Button, StatusChip } from '@/components/cleanink';
import type { ChipTone } from '@/components/cleanink';
import { useResponsiveLayout } from '@/hooks/useResponsiveLayout';
import { SafeScreen } from '@/components/SafeScreen';
import { DesktopNav } from '@/components/AppSidebar';
import { MobileHeader } from '@/components/MobileHeader';
import { MobileTabBar } from '@/components/MobileTabBar';
import { styles } from '@/screen-styles/invites.styles';
import { CreateInviteModal, type LocalInvite } from '@/components/CreateInviteModal';

// ─── Types ────────────────────────────────────────────────────────────────────
type InviteStatus = 'pending' | 'accepted' | 'expired';

// ─── Badge config ─────────────────────────────────────────────────────────────
// Tone maps by MEANING: accepted → open (green), pending → neutral,
// expired/revoked → danger (deeper red). Same-Hue Chip Rule via StatusChip.
const BADGE_CONFIG: Record<InviteStatus, { tone: ChipTone; labelKey: string }> = {
  pending: { tone: 'neutral', labelKey: 'owner.invites.status.pending' },
  accepted: { tone: 'open', labelKey: 'owner.invites.status.accepted' },
  expired: { tone: 'danger', labelKey: 'owner.invites.status.expired' },
};

// ─── Helpers ──────────────────────────────────────────────────────────────────
function formatDate(isoString: string): string {
  const date = new Date(isoString);
  return formatLocaleDate(date, { month: 'short', day: 'numeric', year: 'numeric' }, 'en-US');
}

function isExpired(expiresAt: string): boolean {
  return new Date(expiresAt) < new Date();
}

function deriveStatus(invite: LocalInvite): InviteStatus {
  if (invite.status === 'accepted') return 'accepted';
  if (isExpired(invite.expiresAt)) return 'expired';
  return 'pending';
}

// ─── Sub-components ───────────────────────────────────────────────────────────
interface StatusBadgeProps {
  status: InviteStatus;
}

function StatusBadge({ status }: StatusBadgeProps) {
  const { t } = useTranslation();
  const config = BADGE_CONFIG[status];
  return <StatusChip tone={config.tone} label={t(config.labelKey)} />;
}

interface InviteRowProps {
  invite: LocalInvite;
  onResend: (invite: LocalInvite) => void;
  onRevoke: (invite: LocalInvite) => void;
  isRevoking: boolean;
}

function InviteRow({ invite, onResend, onRevoke, isRevoking }: InviteRowProps) {
  const { t } = useTranslation();
  const status = deriveStatus(invite);
  const isAccepted = status === 'accepted';
  const isExpiredStatus = status === 'expired';

  return (
    <View style={[styles.row, isAccepted && styles.rowAccepted, isExpiredStatus && styles.rowExpired]}>
      <View style={styles.rowMain}>
        <View style={styles.rowLeft}>
          <Text
            size="body"
            tone={isExpiredStatus ? 'muted' : 'strong'}
            style={isExpiredStatus ? styles.rowEmailExpired : undefined}
            numberOfLines={1}>
            {invite.inviteeEmail}
          </Text>
          {invite.membershipPlanName ? (
            <Text size="meta" tone="muted" numberOfLines={1}>
              {t('owner.invites.planLine', { plan: invite.membershipPlanName })}
            </Text>
          ) : null}
          <Text size="meta" tone="muted">
            {isAccepted
              ? t('owner.invites.joined', { date: formatDate(invite.createdAt) })
              : t('owner.invites.created', { date: formatDate(invite.createdAt) })}
          </Text>
        </View>
        <StatusBadge status={status} />
      </View>
      <View style={styles.rowActions}>
        {isAccepted ? (
          <Text size="body" tone="faint">—</Text>
        ) : (
          <>
            <TouchableOpacity
              style={styles.actionBtn}
              onPress={() => onResend(invite)}
              activeOpacity={0.7}
            >
              {/* Mints a fresh link and emails it, which is what makes "Resend" honest. */}
              <Text size="meta" weight="medium" tone="muted">{t('owner.invites.resend')}</Text>
            </TouchableOpacity>
            {!isExpiredStatus && (
              <TouchableOpacity
                style={[styles.actionBtn, styles.actionBtnRevoke]}
                onPress={() => onRevoke(invite)}
                activeOpacity={0.7}
                disabled={isRevoking}
              >
                {isRevoking ? (
                  <ActivityIndicator size="small" color={Status.danger} />
                ) : (
                  <Text size="meta" weight="medium" tone={Status.danger}>{t('owner.invites.revoke')}</Text>
                )}
              </TouchableOpacity>
            )}
          </>
        )}
      </View>
    </View>
  );
}

// ─── Screen ───────────────────────────────────────────────────────────────────
export default function InvitesScreen() {
  const { t } = useTranslation();
  const { user, token } = useAuth();
  const { currentGymId } = useGym();
  const { isMobile } = useResponsiveLayout();

  const [invites, setInvites] = useState<LocalInvite[]>([]);
  const [modalVisible, setModalVisible] = useState(false);
  const [modalPrefillEmail, setModalPrefillEmail] = useState('');
  const [revokingToken, setRevokingToken] = useState<string | null>(null);
  // True until the first load settles, so the empty state never flashes before the list.
  const [isLoading, setIsLoading] = useState(true);

  React.useEffect(() => {
    if (!token || !currentGymId) return;
    let cancelled = false;
    (async () => {
      try {
        const rows = await createApiClient({ token }).get<
          components['schemas']['InviteListItemDto'][]
        >(`/api/gyms/${currentGymId}/invites?role=athlete`);
        if (cancelled) return;
        const loaded: LocalInvite[] = (rows ?? [])
          .filter((r) => r.status !== 'revoked')
          .map((r) => ({
            token: r.inviteToken,
            inviteLink: r.inviteLink,
            inviteeEmail: r.inviteeEmail,
            expiresAt: r.expiresAt,
            createdAt: r.createdAt,
            status: r.status as LocalInvite['status'],
            membershipPlanName: r.membershipPlanName,
          }));
        // Anything created while this was loading stays on top.
        setInvites((prev) => [...prev, ...loaded.filter((l) => !prev.some((p) => p.token === l.token))]);
      } catch {
        // The list stays empty; creating an invite still works.
      } finally {
        if (!cancelled) setIsLoading(false);
      }
    })();
    return () => {
      cancelled = true;
    };
  }, [token, currentGymId]);

  // `?new=1` opens the create modal straight away, so arriving from Members'
  // "Invite member" lands on the form rather than on a list the owner then has
  // to find a button on. Mount-only by design: closing the modal must not
  // re-open it while the param is still on the URL.
  //
  // Declared before the guards below — those return early, and a hook after
  // them would change hook order between renders.
  const { new: openNew } = useLocalSearchParams<{ new?: string }>();
  React.useEffect(() => {
    if (openNew === '1') setModalVisible(true);
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, []);

  // Guard: athletes cannot access this screen
  if (!user || user.role === 'athlete') {
    return (
      <View style={[styles.root, isMobile && styles.rootMobile]}>
        {!isMobile && <DesktopNav activeItem="invites" />}
        {isMobile && <MobileHeader activeItem="invites" title={t('nav.invites')} />}
        <View style={styles.main}>
          <View style={styles.centeredState}>
            <Text size="body" tone={Status.danger} style={styles.errorText}>
              {t('owner.invites.accessDenied')}
            </Text>
          </View>
        </View>
        {isMobile && <MobileTabBar />}
      </View>
    );
  }

  if (!token || !currentGymId) {
    return (
      <View style={[styles.root, isMobile && styles.rootMobile]}>
        {!isMobile && <DesktopNav activeItem="invites" />}
        {isMobile && <MobileHeader activeItem="invites" title={t('nav.invites')} />}
        <View style={styles.main}>
          <View style={styles.centeredState}>
            <Text size="body" tone={Status.danger} style={styles.errorText}>
              {t('owner.invites.needLogin')}
            </Text>
          </View>
        </View>
        {isMobile && <MobileTabBar />}
      </View>
    );
  }

  function handleInviteCreated(invite: LocalInvite) {
    setInvites((prev) => [invite, ...prev]);
  }

  function handleResend(invite: LocalInvite) {
    setModalPrefillEmail(invite.inviteeEmail);
    setModalVisible(true);
  }

  async function handleRevoke(invite: LocalInvite) {
    try {
      setRevokingToken(invite.token);
      const client = createApiClient({ token });
      await client.delete(`/api/gyms/${currentGymId}/invites/${invite.token}`);
      setInvites((prev) =>
        prev.map((i) => (i.token === invite.token ? { ...i, status: 'expired' as InviteStatus } : i)),
      );
    } catch (err) {
      const message = err instanceof Error ? err.message : i18n.t('owner.invites.failedRevoke');
      showError(i18n.t('owner.invites.revokeErrorTitle'), message);
    } finally {
      setRevokingToken(null);
    }
  }

  const hasInvites = invites.length > 0;

  const inviteContent = isLoading ? (
    <View style={styles.centeredState}>
      <ActivityIndicator size="large" color={Accent.base} />
    </View>
  ) : hasInvites ? (
    <>
      {/* Table header */}
      <View style={styles.tableHeader}>
        <View style={styles.tableHeaderCellEmail}>
          <Text size="label" weight="semibold" tone="faint" upper>{t('common.email')}</Text>
        </View>
        <View style={styles.tableHeaderCell}>
          <Text size="label" weight="semibold" tone="faint" upper>{t('owner.invites.colDate')}</Text>
        </View>
        <View style={styles.tableHeaderCell}>
          <Text size="label" weight="semibold" tone="faint" upper>{t('owner.common.status')}</Text>
        </View>
        <View style={styles.tableHeaderCell}>
          <Text size="label" weight="semibold" tone="faint" upper>{t('owner.common.actions')}</Text>
        </View>
      </View>
      <View style={styles.tableHeaderDivider} />
      <FlatList
        data={invites}
        keyExtractor={(item) => item.token}
        renderItem={({ item, index }) => (
          <View>
            <InviteRow
              invite={item}
              onResend={handleResend}
              onRevoke={handleRevoke}
              isRevoking={revokingToken === item.token}
            />
            {index < invites.length - 1 && <View style={styles.rowDivider} />}
          </View>
        )}
        contentContainerStyle={styles.tableBody}
      />
    </>
  ) : (
    <ScrollView contentContainerStyle={styles.emptyContainer}>
      <View style={styles.emptyIconCircle}>
        <Icon name="mail" size={28} tone="faint" />
      </View>
      <Text size="title" weight="semibold" style={styles.emptyTitle}>{t('owner.invites.emptyTitle')}</Text>
      <Text size="body" tone="muted" style={styles.emptyDesc}>
        {t('owner.invites.emptyDesc')}
      </Text>
      <View style={styles.emptyBtnWrap}>
        <Button
          label={t('owner.invites.inviteAthlete')}
          variant="primary"
          onPress={() => {
            setModalPrefillEmail('');
            setModalVisible(true);
          }}
        />
      </View>
    </ScrollView>
  );

  const modal = (
    <CreateInviteModal
      visible={modalVisible}
      canPickPlan={user?.role === 'owner'}
      gymId={currentGymId}
      token={token}
      prefillEmail={modalPrefillEmail}
      onClose={() => {
        setModalVisible(false);
        setModalPrefillEmail('');
      }}
      // The modal deliberately stays open: it is the only place the delivery
      // result and the link are shown, and closing here made that box
      // unreachable — a Modal renders nothing once `visible` goes false. The
      // invite is added to the list straight away; the owner closes when done.
      onSuccess={handleInviteCreated}
    />
  );

  const createBtn = (
    <TouchableOpacity
      testID="create-invite-btn"
      accessibilityLabel={t('owner.invites.create')}
      style={styles.createIconBtn}
      onPress={() => {
        setModalPrefillEmail('');
        setModalVisible(true);
      }}
      activeOpacity={0.7}
    >
      <Icon name="add" size={26} tone={Accent.base} />
    </TouchableOpacity>
  );

  return (
    <View style={[styles.root, isMobile && styles.rootMobile]}>
      {!isMobile && <DesktopNav activeItem="invites" />}
      {isMobile && <MobileHeader activeItem="invites" title={t('nav.invites')} right={createBtn} />}
      <View style={[styles.main, isMobile && styles.mainMobile]}>
        {/* Page header: desktop only; on mobile the title is in the header bar */}
        {!isMobile && (
          <SafeScreen style={styles.pageHeader} applyTopInset={false}>
            <View style={styles.pageHeaderLeft}>
              <Text size="screen" weight="bold">{t('nav.invites')}</Text>
            </View>
            <View style={styles.headerActions}>
              <Button
                testID="create-invite-btn"
                label={t('owner.invites.create')}
                icon="add"
                onPress={() => {
                  setModalPrefillEmail('');
                  setModalVisible(true);
                }}
              />
            </View>
          </SafeScreen>
        )}

        {inviteContent}
      </View>
      {isMobile && <MobileTabBar />}
      {modal}
    </View>
  );
}
