import React, { useCallback, useEffect, useState } from 'react';
import { formatDate } from '@/utils/format-date';
import { useTranslation } from 'react-i18next';
import i18n from '@/i18n';
import {
  ActivityIndicator,
  Clipboard,
  Modal,
  ScrollView,
  TextInput,
  TouchableOpacity,
  View,
} from 'react-native';
import { useRouter } from 'expo-router';
import { useAuth } from '@/hooks/useAuth';
import { useGym } from '@/hooks/useGym';
import { useResponsiveLayout } from '@/hooks/useResponsiveLayout';
import { SafeScreen } from '@/components/SafeScreen';
import { Text, Icon, Button, StatusChip, Avatar } from '@/components/cleanink';
import { Ink, Accent, Space, Status } from '@/constants/design';
import { createApiClient } from '@/utils/api-client';
import { showConfirm, showError } from '@/utils/alert';
import { components } from '@/types/api.gen';
import { OwnerSidebar, OWNER_NAV_ITEMS } from '@/components/OwnerSidebar';
import { OwnerNavDrawer } from '@/components/OwnerNavDrawer';
import { NotificationBell } from '@/components/NotificationBell';
import { styles } from '@/screen-styles/coaches.styles';

// ─── Types ────────────────────────────────────────────────────────────────────

type InviteCoachRequest = components['schemas']['InviteCoachDto'];
type InviteCoachResponse = components['schemas']['InviteCoachResponseDto'];

type CoachListItem = components['schemas']['CoachListItemDto'];
type CoachesListResponse = components['schemas']['GetCoachesResponseDto'];
type ChangeCoachStatusResponse = components['schemas']['ChangeCoachStatusResponseDto'];
type CoachStatus = 'active' | 'inactive';
type CoachInvite = components['schemas']['InviteListItemDto'];

// ─── Helpers ──────────────────────────────────────────────────────────────────

function confirmDeactivate(displayName: string, onConfirm: () => void) {
  // `showConfirm`, never `Alert.alert`: react-native-web's Alert is a literal
  // no-op (`static alert() {}`), so on web this confirm silently did nothing —
  // no dialog, no request, no error. Reactivate calls through directly with no
  // confirm, so an owner could enable a coach but never disable one.
  showConfirm(
    i18n.t('owner.coaches.deactivateTitle'),
    i18n.t('owner.coaches.deactivateMessage', { name: displayName }),
    [
      { text: i18n.t('common.cancel'), style: 'cancel', onPress: () => {} },
      { text: i18n.t('owner.coaches.deactivate'), style: 'destructive', onPress: onConfirm },
    ],
  );
}

// ─── Status Badge ─────────────────────────────────────────────────────────────
// Active coaches read as an "open"/available state; inactive is a quiet neutral.

function StatusBadge({ status }: { status: 'active' | 'inactive' }) {
  const { t } = useTranslation();
  return status === 'active' ? (
    <StatusChip tone="open" label={t('owner.common.active')} />
  ) : (
    <StatusChip tone="neutral" label={t('owner.common.inactive')} />
  );
}

// ─── Action Button ────────────────────────────────────────────────────────────
// Deactivate/Disable is destructive → danger. Reactivate/Enable is a quiet
// neutral action; the single crimson accent stays reserved for the Invite CTA.

interface ActionButtonProps {
  label: string;
  onPress: () => void;
  variant: 'deactivate' | 'reactivate';
  disabled: boolean;
}

// The testID is keyed off the variant rather than passed in, so the desktop
// panel and the mobile card expose the same hook for the same action and a
// journey can reach whichever register is mounted (see `visibleTestId`).
function ActionButton({ label, onPress, variant, disabled }: ActionButtonProps) {
  return (
    <Button
      testID={variant === 'deactivate' ? 'coach-disable-btn' : 'coach-enable-btn'}
      label={label}
      onPress={onPress}
      variant={variant === 'deactivate' ? 'danger' : 'quiet'}
      disabled={disabled}
    />
  );
}

// ─── Coach Row ────────────────────────────────────────────────────────────────

interface CoachRowProps {
  coach: CoachListItem;
  isSelected: boolean;
  onSelect: (coachUserId: string) => void;
}

function CoachRow({ coach, isSelected, onSelect }: CoachRowProps) {
  const { t } = useTranslation();
  const displayName = coach.name || coach.email;
  const classesLabel =
    coach.classesAssigned.length > 0 ? coach.classesAssigned.join(', ') : null;

  return (
    <TouchableOpacity
      style={[styles.coachRow, isSelected && styles.coachRowSelected]}
      onPress={() => onSelect(coach.userId)}
      activeOpacity={0.7}>
      <View style={styles.colName}>
        <Avatar name={displayName} url={coach.avatarUrl} size={36} />
        <View style={styles.coachNameText}>
          <Text size="body" weight="semibold" numberOfLines={1}>{displayName}</Text>
        </View>
      </View>
      <View style={styles.colEmail}>
        <Text size="meta" tone="muted" numberOfLines={1}>{coach.email}</Text>
      </View>
      <View style={styles.colStatus}>
        <StatusBadge status={coach.status} />
      </View>
      <View style={styles.colClasses}>
        {classesLabel !== null ? (
          <Text size="meta" tone="muted" numberOfLines={1}>{classesLabel}</Text>
        ) : (
          <Text size="meta" tone="faint">—</Text>
        )}
      </View>
      <View style={styles.colActions}>
        <TouchableOpacity
          testID={`coach-view-${coach.userId}`}
          style={styles.viewBtn}
          onPress={() => onSelect(coach.userId)}
          activeOpacity={0.7}>
          <Text size="body" weight="medium" tone="muted">{t('owner.common.view')}</Text>
        </TouchableOpacity>
      </View>
    </TouchableOpacity>
  );
}

// ─── Pending Invite Row (Desktop) ─────────────────────────────────────────────
// Per the One Accent Rule the crimson stays on the header CTA, so both row
// actions here are quiet and revoke is Status.danger — a different red.
// There is no name yet — the invitee hasn't accepted — so NAME stays blank
// and the email lands under its own header, same as CoachRow.

interface PendingInviteRowProps {
  invite: CoachInvite;
  onCopy: (invite: CoachInvite) => void;
  onRevoke: (invite: CoachInvite) => void;
  copiedToken: string | null;
  isRevoking: boolean;
}

function PendingInviteRow({
  invite,
  onCopy,
  onRevoke,
  copiedToken,
  isRevoking,
}: PendingInviteRowProps) {
  const { t } = useTranslation();
  return (
    <View testID={`pending-invite-row-${invite.inviteToken}`} style={styles.pendingRow}>
      <View style={styles.colName}>
        <Text size="body" tone="faint">—</Text>
      </View>
      <View style={styles.colEmail}>
        <Text size="body" weight="semibold" numberOfLines={1}>
          {invite.inviteeEmail}
        </Text>
      </View>
      <View style={styles.colStatus}>
        <StatusChip tone="neutral" label={t('owner.invites.status.pending')} />
      </View>
      <View style={styles.colClasses}>
        <Text size="meta" tone="muted" numberOfLines={1}>
          {t('owner.coaches.expires', { date: formatDate(invite.expiresAt, {}) })}
        </Text>
      </View>
      <View style={styles.colActions}>
        <TouchableOpacity
          testID={`copy-invite-link-${invite.inviteToken}`}
          onPress={() => onCopy(invite)}
          activeOpacity={0.7}>
          <Text size="meta" weight="medium" tone="muted">
            {copiedToken === invite.inviteToken ? t('owner.invites.copied') : t('owner.coaches.copyLink')}
          </Text>
        </TouchableOpacity>
        <TouchableOpacity
          testID={`revoke-invite-${invite.inviteToken}`}
          onPress={() => onRevoke(invite)}
          disabled={isRevoking}
          activeOpacity={0.7}
          style={styles.pendingRevokeBtn}>
          <Text size="meta" weight="medium" tone={Status.danger}>
            {t('owner.invites.revoke')}
          </Text>
        </TouchableOpacity>
      </View>
    </View>
  );
}

// ─── Pending Invite Card (Mobile) ─────────────────────────────────────────────
// Follows CoachCard's shape so a pending invite reads as the same list as an
// active coach, rather than a bare table row dropped above rounded cards.

function PendingInviteCard({
  invite,
  onCopy,
  onRevoke,
  copiedToken,
  isRevoking,
}: PendingInviteRowProps) {
  const { t } = useTranslation();
  return (
    <View testID={`pending-invite-row-${invite.inviteToken}`} style={styles.pendingCard}>
      <View style={styles.pendingCardTop}>
        <View style={styles.coachAvatar}>
          <Icon name="mail" size={18} tone="faint" />
        </View>
        <View style={styles.pendingCardInfo}>
          <Text size="body" weight="semibold" numberOfLines={1}>{invite.inviteeEmail}</Text>
          <Text size="meta" tone="muted" numberOfLines={1}>
            {t('owner.coaches.expires', { date: formatDate(invite.expiresAt, {}) })}
          </Text>
        </View>
        <StatusChip tone="neutral" label={t('owner.invites.status.pending')} />
      </View>
      <View style={styles.pendingCardActions}>
        <View style={styles.pendingCardActionBtn}>
          <Button
            testID={`copy-invite-link-${invite.inviteToken}`}
            label={copiedToken === invite.inviteToken ? t('owner.invites.copied') : t('owner.coaches.copyLink')}
            variant="quiet"
            onPress={() => onCopy(invite)}
          />
        </View>
        <View style={styles.pendingCardActionBtn}>
          <Button
            testID={`revoke-invite-${invite.inviteToken}`}
            label={t('owner.invites.revoke')}
            variant="danger"
            onPress={() => onRevoke(invite)}
            disabled={isRevoking}
          />
        </View>
      </View>
    </View>
  );
}

// ─── Coach Detail Panel (Desktop) ───────────────────────────────────────────────

interface CoachDetailPanelProps {
  coach: CoachListItem | null;
  onChangeStatus: (coachUserId: string, status: CoachStatus) => Promise<void>;
  isChangingStatus: boolean;
}

function CoachDetailPanel({ coach, onChangeStatus, isChangingStatus }: CoachDetailPanelProps) {
  const { t } = useTranslation();
  if (coach === null) {
    return (
      <View style={styles.detailPanel}>
        <Text size="meta" tone="faint">{t('owner.coaches.selectCoach')}</Text>
      </View>
    );
  }

  const displayName = coach.name || coach.email;
  const isActive = coach.status === 'active';

  function handleDisable() {
    if (coach === null) return;
    const userId = coach.userId;
    confirmDeactivate(displayName, () => onChangeStatus(userId, 'inactive'));
  }

  return (
    <View style={styles.detailPanel}>
      <Text size="title" weight="semibold">{t('owner.coaches.detailsTitle')}</Text>

      <View style={styles.detailField}>
        <Text size="label" weight="semibold" tone="faint" upper>{t('common.name')}</Text>
        <Text size="body" weight="medium">{displayName}</Text>
      </View>

      <View style={styles.detailField}>
        <Text size="label" weight="semibold" tone="faint" upper>{t('common.email')}</Text>
        <Text size="body" tone="muted">{coach.email}</Text>
      </View>

      <View style={styles.detailField}>
        <Text size="label" weight="semibold" tone="faint" upper>{t('owner.coaches.classesAssigned')}</Text>
        {coach.classesAssigned.length > 0 ? (
          coach.classesAssigned.map((className) => (
            <Text key={className} size="body">{className}</Text>
          ))
        ) : (
          <Text size="meta" tone="faint">{t('owner.coaches.noClassesAssigned')}</Text>
        )}
      </View>

      <View style={styles.detailBtnRow}>
        <View style={styles.detailBtnWrap}>
          {isActive ? (
            <ActionButton
              label={t('owner.coaches.disable')}
              onPress={handleDisable}
              variant="deactivate"
              disabled={isChangingStatus}
            />
          ) : (
            <ActionButton
              label={t('owner.coaches.enable')}
              onPress={() => onChangeStatus(coach.userId, 'active')}
              variant="reactivate"
              disabled={isChangingStatus}
            />
          )}
        </View>
      </View>
    </View>
  );
}

// ─── Invite Modal ─────────────────────────────────────────────────────────────

interface InviteModalProps {
  visible: boolean;
  onClose: () => void;
  onSuccess: () => void;
  gymId: string;
  token: string | null | undefined;
}

function InviteModal({ visible, onClose, onSuccess, gymId, token }: InviteModalProps) {
  const { t } = useTranslation();
  const [email, setEmail] = useState('');
  const [isSubmitting, setIsSubmitting] = useState(false);
  const [error, setError] = useState<string | null>(null);
  const [created, setCreated] = useState<InviteCoachResponse | null>(null);
  const [copied, setCopied] = useState(false);

  function handleClose() {
    setEmail('');
    setError(null);
    setIsSubmitting(false);
    setCreated(null);
    setCopied(false);
    onClose();
  }

  async function handleSubmit() {
    const trimmedEmail = email.trim();
    if (!trimmedEmail) {
      setError(t('owner.coaches.emailRequired'));
      return;
    }

    setIsSubmitting(true);
    setError(null);

    try {
      const client = createApiClient({ token });
      const body: InviteCoachRequest = { coachEmail: trimmedEmail };
      const response = await client.post<InviteCoachResponse>(
        `/api/gyms/${gymId}/configuration/coaches`,
        body as Record<string, unknown>,
      );
      setCreated(response);
      // The invite is created and pending — refetch the list behind the
      // modal, but keep the modal open so the owner can copy the link.
      onSuccess();
    } catch (err) {
      const msg = err instanceof Error ? err.message : t('owner.coaches.failedInvite');
      setError(msg);
    } finally {
      setIsSubmitting(false);
    }
  }

  function handleCopyCreatedLink(invite: InviteCoachResponse) {
    Clipboard.setString(invite.inviteLink);
    setCopied(true);
    setTimeout(() => setCopied(false), 2000);
  }

  return (
    <Modal
      visible={visible}
      transparent
      animationType="fade"
      onRequestClose={handleClose}>
      <View style={styles.overlay}>
        <View style={styles.modalCard}>
          <Text size="lead" weight="bold">{t('owner.coaches.inviteTitle')}</Text>
          <Text size="meta" tone="muted" style={styles.modalSubtitle}>
            {t('owner.coaches.inviteSubtitle')}
          </Text>

          <View style={styles.fieldGroup}>
            <Text size="label" weight="semibold" tone="faint" upper>{t('owner.invites.emailAddress')}</Text>
            <View style={styles.inputWrap}>
              <TextInput
                testID="invite-coach-email-input"
                style={styles.input}
                placeholder={t('owner.coaches.emailPlaceholder')}
                placeholderTextColor={Ink.faint}
                value={email}
                onChangeText={(text) => {
                  setEmail(text);
                  if (error) setError(null);
                }}
                keyboardType="email-address"
                autoCapitalize="none"
                autoCorrect={false}
                editable={!isSubmitting && created === null}
              />
            </View>
          </View>

          {error !== null ? (
            <Text size="meta" tone={Ink.strong} style={styles.inlineError}>{error}</Text>
          ) : null}

          {created !== null ? (
            <View style={styles.linkBox}>
              {/*
                Quiet meta text, never a green banner: DESIGN.md has no success
                role. And a delivery failure uses strong ink, not Status.danger
                — danger is destructive-only (Two Reds Rule), and this is
                information the owner can act on.
              */}
              {created.delivery === 'sent' ? (
                <Text size="meta" tone="muted">
                  {t('owner.invites.emailed', { email: created.inviteeEmail })}
                </Text>
              ) : (
                <Text size="meta" weight="semibold" tone="strong">
                  {t('owner.invites.deliveryFailed')}
                </Text>
              )}
              <View style={styles.linkRow}>
                <Text testID="coach-invite-link-text" size="meta" numberOfLines={1} style={styles.linkText}>
                  {created.inviteLink}
                </Text>
                <TouchableOpacity onPress={() => handleCopyCreatedLink(created)} activeOpacity={0.7}>
                  <Text size="meta" weight="semibold">{copied ? t('owner.invites.copied') : t('owner.invites.copy')}</Text>
                </TouchableOpacity>
              </View>
            </View>
          ) : null}

          <View style={styles.modalActions}>
            <View style={styles.modalActionBtn}>
              <Button
                testID="modal-cancel-btn"
                label={t('common.cancel')}
                variant="quiet"
                onPress={handleClose}
                disabled={isSubmitting}
              />
            </View>
            <View style={styles.modalActionBtn}>
              <Button
                testID="modal-confirm-btn"
                label={created !== null ? t('owner.common.done') : t('owner.invites.send')}
                variant="primary"
                onPress={created !== null ? handleClose : handleSubmit}
                loading={isSubmitting}
              />
            </View>
          </View>
        </View>
      </View>
    </Modal>
  );
}

// ─── Coach Card (Mobile) ─────────────────────────────────────────────────────

interface CoachCardProps {
  coach: CoachListItem;
  onChangeStatus: (coachUserId: string, status: CoachStatus) => Promise<void>;
  isChangingStatus: boolean;
}

function CoachCard({ coach, onChangeStatus, isChangingStatus }: CoachCardProps) {
  const { t } = useTranslation();
  const isActive = coach.status === 'active';
  const displayName = coach.name || coach.email;
  const classesLabel = coach.classesAssigned.join(', ');

  function handleDeactivate() {
    confirmDeactivate(displayName, () => onChangeStatus(coach.userId, 'inactive'));
  }

  return (
    <View style={styles.coachCard}>
      <View style={styles.coachCardTop}>
        <Avatar name={displayName} url={coach.avatarUrl} size={36} />
        <View style={styles.coachCardInfo}>
          <Text size="body" weight="semibold" numberOfLines={1}>{displayName}</Text>
          <Text size="meta" tone="muted" numberOfLines={1}>{coach.email}</Text>
        </View>
        <StatusBadge status={coach.status} />
      </View>
      <View style={styles.coachCardClasses}>
        <Text size="label" weight="semibold" tone="faint" upper>{t('owner.coaches.classesAssigned')}</Text>
        <Text size="body">
          {classesLabel !== '' ? classesLabel : t('owner.coaches.noClassesAssigned')}
        </Text>
      </View>
      <View style={styles.coachCardActions}>
        <View style={styles.coachCardActionBtn}>
          {isActive ? (
            <ActionButton
              label={t('owner.coaches.deactivate')}
              onPress={handleDeactivate}
              variant="deactivate"
              disabled={isChangingStatus}
            />
          ) : (
            <ActionButton
              label={t('owner.coaches.reactivate')}
              onPress={() => onChangeStatus(coach.userId, 'active')}
              variant="reactivate"
              disabled={isChangingStatus}
            />
          )}
        </View>
      </View>
    </View>
  );
}

// ─── Main Screen ──────────────────────────────────────────────────────────────

export default function CoachesScreen() {
  const router = useRouter();
  const { t } = useTranslation();
  const { token } = useAuth();
  const { currentGymId } = useGym();
  const { isMobile } = useResponsiveLayout();

  const [coaches, setCoaches] = useState<CoachListItem[]>([]);
  const [isLoading, setIsLoading] = useState(false);
  const [error, setError] = useState<string | null>(null);
  const [modalVisible, setModalVisible] = useState(false);
  const [changingStatusId, setChangingStatusId] = useState<string | null>(null);
  const [drawerOpen, setDrawerOpen] = useState(false);
  const [selectedCoachUserId, setSelectedCoachUserId] = useState<string | null>(null);
  const [pendingInvites, setPendingInvites] = useState<CoachInvite[]>([]);
  const [copiedToken, setCopiedToken] = useState<string | null>(null);
  const [revokingToken, setRevokingToken] = useState<string | null>(null);

  const selectedCoach =
    coaches.find((c) => c.userId === selectedCoachUserId) ?? null;

  const fetchCoaches = useCallback(async () => {
    if (!token || !currentGymId) return;

    setIsLoading(true);
    setError(null);

    try {
      const client = createApiClient({ token });
      const data = await client.get<CoachesListResponse>(
        `/api/gyms/${currentGymId}/configuration/coaches`,
      );
      setCoaches(data.coaches ?? []);
    } catch (err) {
      const msg = err instanceof Error ? err.message : i18n.t('owner.coaches.failedLoad');
      setError(msg);
    } finally {
      setIsLoading(false);
    }
  }, [token, currentGymId]);

  const fetchPendingInvites = useCallback(async () => {
    if (!token || !currentGymId) return;
    try {
      const client = createApiClient({ token });
      const invites = await client.get<CoachInvite[]>(
        `/api/gyms/${currentGymId}/invites?role=coach`,
      );
      setPendingInvites(invites.filter((i) => i.status === 'pending'));
    } catch {
      // A failed invite fetch must not blank the coach list — the roster is
      // the screen's primary job and it has its own error state.
      setPendingInvites([]);
    }
  }, [token, currentGymId]);

  useEffect(() => {
    fetchCoaches();
    fetchPendingInvites();
  }, [fetchCoaches, fetchPendingInvites]);

  async function handleChangeStatus(coachUserId: string, status: CoachStatus) {
    if (!token || !currentGymId) return;

    setChangingStatusId(coachUserId);

    try {
      const client = createApiClient({ token });
      await client.patch<ChangeCoachStatusResponse>(
        `/api/gyms/${currentGymId}/configuration/coaches/${coachUserId}`,
        { status } as Record<string, unknown>,
      );
      await fetchCoaches();
    } catch (err) {
      const msg = err instanceof Error ? err.message : i18n.t('owner.coaches.failedStatus');
      showError(i18n.t('owner.common.error'), msg);
    } finally {
      setChangingStatusId(null);
    }
  }

  function handleInviteSuccess() {
    fetchCoaches();
    fetchPendingInvites();
  }

  function handleCopyInviteLink(invite: CoachInvite) {
    // The API's own link, never one rebuilt from this origin: the email and the
    // Copy button must not be able to name different hosts.
    Clipboard.setString(invite.inviteLink);
    setCopiedToken(invite.inviteToken);
    setTimeout(() => setCopiedToken(null), 2000);
  }

  async function handleRevokeInvite(invite: CoachInvite) {
    if (!token || !currentGymId) return;
    setRevokingToken(invite.inviteToken);
    try {
      const client = createApiClient({ token });
      await client.delete(`/api/gyms/${currentGymId}/invites/${invite.inviteToken}`);
      await fetchPendingInvites();
    } catch (err) {
      const msg = err instanceof Error ? err.message : i18n.t('owner.coaches.failedRevoke');
      showError(i18n.t('owner.common.error'), msg);
    } finally {
      setRevokingToken(null);
    }
  }

  const handleSidebarNav = (key: string) => {
    setDrawerOpen(false);
    const target = OWNER_NAV_ITEMS.find((item) => item.key === key);
    if (target?.route) router.push(target.route as never);
  };

  return (
    <View style={styles.root}>
      {!isMobile && <OwnerSidebar activeItem="coaches" onNavigate={handleSidebarNav} />}

      {/* Mobile drawer */}
      {isMobile && (
        <OwnerNavDrawer visible={drawerOpen} onClose={() => setDrawerOpen(false)}>
          <OwnerSidebar activeItem="coaches" onNavigate={handleSidebarNav} />
        </OwnerNavDrawer>
      )}

      <SafeScreen style={[styles.main, isMobile && styles.mainMobile]} applyTopInset={isMobile} extraTopPadding={Space.base}>
        {/* Header */}
        <View style={styles.header}>
          <View style={styles.headerLeft}>
            {isMobile && (
              <TouchableOpacity
                testID="hamburger-btn"
                style={styles.hamburgerBtn}
                onPress={() => setDrawerOpen(true)}>
                <Icon name="menu" size={24} tone="strong" />
              </TouchableOpacity>
            )}
            <View style={styles.headerTitleWrap}>
              <Text size="screen" weight="bold">{t('nav.coaches')}</Text>
              {!isMobile && (
                <Text size="meta" tone="muted">
                  {t('owner.coaches.subtitle')}
                </Text>
              )}
            </View>
          </View>
          {isMobile ? (
            <View style={{ flexDirection: 'row', alignItems: 'center' }}>
            <NotificationBell />
            <TouchableOpacity
              testID="invite-coach-btn"
              style={styles.createIconBtn}
              onPress={() => setModalVisible(true)}>
              <Icon name="add" size={24} tone={Accent.on} />
            </TouchableOpacity>
            </View>
          ) : (
            <TouchableOpacity
              testID="invite-coach-btn"
              style={styles.createBtn}
              onPress={() => setModalVisible(true)}>
              <Icon name="add" size={18} tone={Accent.on} />
              <Text size="body" weight="semibold" tone={Accent.on}>{t('owner.coaches.inviteTitle')}</Text>
            </TouchableOpacity>
          )}
        </View>

        {/* Content */}
        {isLoading ? (
          <View style={styles.centered}>
            <ActivityIndicator size="large" color={Ink.strong} />
          </View>
        ) : error !== null ? (
          <View style={styles.centered}>
            <Text size="body" tone={Ink.strong} style={styles.errorText}>{error}</Text>
            <TouchableOpacity style={styles.retryBtn} onPress={fetchCoaches}>
              <Text size="body" weight="medium">{t('common.retry')}</Text>
            </TouchableOpacity>
          </View>
        ) : coaches.length === 0 && pendingInvites.length === 0 ? (
          <View style={styles.emptyState}>
            <View style={styles.emptyIconCircle}>
              <Icon name="coach" size={28} tone="faint" />
            </View>
            <Text size="title" weight="semibold">{t('owner.coaches.emptyTitle')}</Text>
            <Text size="meta" tone="muted">
              {t('owner.coaches.emptyDesc')}
            </Text>
            <View style={styles.emptyBtnWrap}>
              <Button label={t('owner.coaches.inviteTitle')} variant="primary" onPress={() => setModalVisible(true)} />
            </View>
          </View>
        ) : isMobile ? (
          /* Mobile: card-based layout */
          <ScrollView showsVerticalScrollIndicator={false} contentContainerStyle={styles.coachCardList}>
            {pendingInvites.map((invite) => (
              <PendingInviteCard
                key={invite.inviteToken}
                invite={invite}
                onCopy={handleCopyInviteLink}
                onRevoke={handleRevokeInvite}
                copiedToken={copiedToken}
                isRevoking={revokingToken === invite.inviteToken}
              />
            ))}
            {coaches.map((coach) => (
              <CoachCard
                key={coach.id}
                coach={coach}
                onChangeStatus={handleChangeStatus}
                isChangingStatus={changingStatusId === coach.userId}
              />
            ))}
          </ScrollView>
        ) : (
          <View style={styles.contentRow}>
            <View style={styles.listCard}>
              {/* Table header */}
              <View style={styles.tableHeader}>
                <View style={styles.colName}>
                  <Text size="label" weight="semibold" tone="faint" upper>{t('common.name')}</Text>
                </View>
                <View style={styles.colEmail}>
                  <Text size="label" weight="semibold" tone="faint" upper>{t('common.email')}</Text>
                </View>
                <View style={styles.colStatus}>
                  <Text size="label" weight="semibold" tone="faint" upper>{t('owner.common.status')}</Text>
                </View>
                <View style={styles.colClasses}>
                  <Text size="label" weight="semibold" tone="faint" upper>{t('owner.coaches.classesAssigned')}</Text>
                </View>
                <Text size="label" weight="semibold" tone="faint" upper style={styles.colActionsHeader}>{t('owner.common.actions')}</Text>
              </View>

              <ScrollView showsVerticalScrollIndicator={false}>
                {pendingInvites.map((invite) => (
                  <PendingInviteRow
                    key={invite.inviteToken}
                    invite={invite}
                    onCopy={handleCopyInviteLink}
                    onRevoke={handleRevokeInvite}
                    copiedToken={copiedToken}
                    isRevoking={revokingToken === invite.inviteToken}
                  />
                ))}
                {coaches.map((coach) => (
                  <CoachRow
                    key={coach.id}
                    coach={coach}
                    isSelected={coach.userId === selectedCoachUserId}
                    onSelect={setSelectedCoachUserId}
                  />
                ))}
              </ScrollView>
            </View>

            <CoachDetailPanel
              coach={selectedCoach}
              onChangeStatus={handleChangeStatus}
              isChangingStatus={
                selectedCoach !== null && changingStatusId === selectedCoach.userId
              }
            />
          </View>
        )}
      </SafeScreen>

      {currentGymId !== null && currentGymId !== undefined ? (
        <InviteModal
          visible={modalVisible}
          onClose={() => setModalVisible(false)}
          onSuccess={handleInviteSuccess}
          gymId={currentGymId}
          token={token}
        />
      ) : null}
    </View>
  );
}
