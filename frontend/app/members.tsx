import React, { useCallback, useEffect, useState } from 'react';
import { formatDate } from '@/utils/format-date';
import { useTranslation } from 'react-i18next';
import i18n from '@/i18n';
import {
  ActivityIndicator,
  ScrollView,
  TextInput,
  TouchableOpacity,
  View,
} from 'react-native';
import { styles } from '@/screen-styles/members.styles';
import { CreateInviteModal } from '@/components/CreateInviteModal';
import { useAuth } from '@/hooks/useAuth';
import { useGym } from '@/hooks/useGym';
import { useResponsiveLayout } from '@/hooks/useResponsiveLayout';
import { SafeScreen } from '@/components/SafeScreen';
import { Text, Icon, Button, StatusChip, Avatar, FilterChips } from '@/components/cleanink';
import { Accent, Ground, Ink, Status, Space } from '@/constants/design';
import { createApiClient } from '@/utils/api-client';
import { components } from '@/types/api.gen';
import { DesktopNav } from '@/components/AppSidebar';
import { MobileHeader } from '@/components/MobileHeader';
import { MobileTabBar } from '@/components/MobileTabBar';
import { MemberDetailsPanel } from '@/components/MemberDetailsPanel';
import { membershipChipProps } from '@/utils/membership-chip';
import { MarkPaidBar } from '@/components/members/MarkPaidBar';
import { PaymentsMonth } from '@/components/members/PaymentsMonth';
import { useMarkPaid } from '@/hooks/useMarkPaid';

// ─── Types ────────────────────────────────────────────────────────────────────

type GymMember = components['schemas']['GymMemberItemDto'];
type GetGymMembersResponse = components['schemas']['GetGymMembersResponseDto'];

type MemberFilter = 'all' | 'overdue' | 'dueSoon' | 'payments';
const FILTERS: MemberFilter[] = ['all', 'overdue', 'dueSoon', 'payments'];

// ─── Helpers ──────────────────────────────────────────────────────────────────

function formatJoinedDate(isoDate: string): string {
  const date = new Date(isoDate);
  return formatDate(date, {
    month: 'short',
    day: 'numeric',
    year: 'numeric',
  }, 'en-US');
}

// Deliberately does NOT delegate to formatJoinedDate. expiresAt marks the
// last day a plan covers, and reading it with local-time getters would shift
// that day depending on the viewer's timezone (and disagree with the exact
// date the owner set — see ExtendMembershipRequestDto, whose own Swagger
// example is midnight UTC). Reading it in UTC is deterministic for every
// viewer and always echoes back the date that was set. formatJoinedDate
// covers a different field (joinedAt) with different semantics and is left
// as-is on purpose — do not merge these into a shared helper.
function formatExpiry(isoDate: string | null): string {
  if (!isoDate) return i18n.t('owner.members.noExpiry');
  const date = new Date(isoDate);
  return formatDate(date, {
    month: 'short',
    day: 'numeric',
    year: 'numeric',
    timeZone: 'UTC',
  }, 'en-US');
}

// ─── Table Header Row ─────────────────────────────────────────────────────────

function TableHeaderRow({ payMode }: { payMode: boolean }) {
  const { t } = useTranslation();
  return (
    <View style={styles.hrow}>
      {payMode && <View style={styles.colSelect} />}
      <View style={styles.colName}>
        <Text size="label" weight="semibold" tone="muted" upper>{t('owner.members.colName')}</Text>
      </View>
      <View style={styles.colEmail}>
        <Text size="label" weight="semibold" tone="muted" upper>{t('owner.members.colEmail')}</Text>
      </View>
      <View style={styles.colPlan}>
        <Text size="label" weight="semibold" tone="muted" upper>{t('owner.members.colPlan')}</Text>
      </View>
      <View style={styles.colExpires}>
        <Text size="label" weight="semibold" tone="muted" upper>{t('owner.members.colExpires')}</Text>
      </View>
      <View style={styles.colJoined}>
        <Text size="label" weight="semibold" tone="muted" upper>{t('owner.members.colJoined')}</Text>
      </View>
      <View style={styles.colStatus}>
        <Text size="label" weight="semibold" tone="muted" upper>{t('owner.members.colStatus')}</Text>
      </View>
      {payMode && <View style={styles.colAction} />}
    </View>
  );
}

// ─── Payment controls ────────────────────────────────────────────────────────

interface PayControls {
  /** Overdue / Due soon: rows with a plan can be selected and marked paid. */
  payMode: boolean;
  selected: boolean;
  busy: boolean;
  onToggle: () => void;
  onMarkPaid: () => void;
}

function SelectBox({ member, pay }: { member: GymMember; pay: PayControls }) {
  const { t } = useTranslation();
  return (
    <TouchableOpacity
      testID={`member-select-${member.id}`}
      accessibilityRole="checkbox"
      accessibilityState={{ checked: pay.selected }}
      accessibilityLabel={t('owner.members.pay.select', { name: member.name })}
      style={[styles.checkbox, pay.selected && styles.checkboxOn]}
      onPress={pay.onToggle}
      activeOpacity={0.7}>
      {pay.selected && <Icon name="check" size={16} tone={Ground.surface} />}
    </TouchableOpacity>
  );
}

function MarkPaidButton({ member, pay }: { member: GymMember; pay: PayControls }) {
  const { t } = useTranslation();
  return (
    <Button
      testID={`member-markpaid-${member.id}`}
      label={t('owner.members.pay.markPaid')}
      variant="quiet"
      disabled={pay.busy}
      onPress={pay.onMarkPaid}
    />
  );
}

// ─── Member Row ───────────────────────────────────────────────────────────────

interface MemberRowProps {
  member: GymMember;
  isAlternate: boolean;
  onPress: () => void;
  pay: PayControls;
}

function MemberRow({ member, isAlternate, onPress, pay }: MemberRowProps) {
  const hasPlan = member.planName !== null;
  return (
    <TouchableOpacity
      testID={`member-row-${member.id}`}
      style={[styles.drow, isAlternate && styles.drowAlt]}
      onPress={onPress}
      activeOpacity={0.7}>
      {pay.payMode && (
        <View style={styles.colSelect}>{hasPlan && <SelectBox member={member} pay={pay} />}</View>
      )}
      <View style={[styles.colName, styles.colNameRow]}>
        <Avatar name={member.name} url={member.avatarUrl} size={32} />
        <Text size="body" weight="semibold" tone="strong" style={styles.nameText} numberOfLines={1}>
          {member.name}
        </Text>
      </View>
      <View style={styles.colEmail}>
        <Text size="body" tone="muted" numberOfLines={1}>
          {member.email}
        </Text>
      </View>
      <View style={styles.colPlan}>
        <View style={styles.colPlanRow}>
          <Text size="body" tone="muted" numberOfLines={1}>{member.planName ?? '—'}</Text>
          {member.autoRollCount > 0 && (
            <Text
              size="meta"
              tone="faint"
              testID={`member-autoroll-${member.id}`}>
              {`↻ ${member.autoRollCount}`}
            </Text>
          )}
        </View>
      </View>
      <View style={styles.colExpires}>
        <Text size="body" tone="muted" testID={`member-row-${member.id}-expires`}>
          {member.planName ? formatExpiry(member.expiresAt) : '—'}
        </Text>
      </View>
      <View style={styles.colJoined}>
        <Text size="body" tone="muted">{formatJoinedDate(member.joinedAt)}</Text>
      </View>
      <View style={styles.colStatus}>
        <StatusChip {...membershipChipProps(member.membershipStatus)} />
      </View>
      {pay.payMode && (
        <View style={styles.colAction}>{hasPlan && <MarkPaidButton member={member} pay={pay} />}</View>
      )}
    </TouchableOpacity>
  );
}

// ─── Member Card (Mobile) ────────────────────────────────────────────────────

interface MemberCardProps {
  member: GymMember;
  onPress: () => void;
  pay: PayControls;
}

function MemberCard({ member, onPress, pay }: MemberCardProps) {
  const { t } = useTranslation();
  return (
    <TouchableOpacity
      testID={`member-card-${member.id}`}
      style={styles.memberCard}
      onPress={onPress}
      activeOpacity={0.7}>
      <View style={styles.memberCardTop}>
        <Avatar name={member.name} url={member.avatarUrl} size={32} />
        <View style={styles.memberCardInfo}>
          <Text size="body" weight="semibold" tone="strong" numberOfLines={1}>{member.name}</Text>
          <Text size="meta" tone="muted" numberOfLines={1}>{member.email}</Text>
        </View>
        <StatusChip {...membershipChipProps(member.membershipStatus)} />
      </View>
      <Text size="meta" tone="muted" style={styles.memberCardJoined}>
        {t('owner.members.joined', { date: formatJoinedDate(member.joinedAt) })}
      </Text>
      <Text size="meta" tone="muted" style={styles.memberCardPlan}>
        {member.planName
          ? member.expiresAt
            ? t('owner.members.planExpires', { plan: member.planName, date: formatExpiry(member.expiresAt) })
            : t('owner.members.planNoExpiry', { plan: member.planName })
          : t('owner.members.noPlan')}
      </Text>
      {pay.payMode && member.planName !== null && (
        <View style={styles.cardActions}>
          <SelectBox member={member} pay={pay} />
          <MarkPaidButton member={member} pay={pay} />
        </View>
      )}
    </TouchableOpacity>
  );
}

// ─── Empty State ──────────────────────────────────────────────────────────────

function EmptyState() {
  const { t } = useTranslation();
  return (
    <View style={styles.emptyCard}>
      <View style={styles.emptyIconCircle}>
        <Icon name="people" size={28} tone="faint" />
      </View>
      <Text size="title" weight="semibold" tone="strong">{t('owner.members.emptyTitle')}</Text>
      {/* No button here — the header's Invite member is the view's one accent. */}
      <Text size="body" tone="muted" style={styles.emptyDesc}>
        {t('owner.members.emptyDesc')}
      </Text>
    </View>
  );
}

// ─── Main Screen ──────────────────────────────────────────────────────────────

export default function MembersScreen() {
  const { t } = useTranslation();
  const { token, user } = useAuth();
  const { currentGymId } = useGym();
  const { isMobile } = useResponsiveLayout();

  const [members, setMembers] = useState<GymMember[]>([]);
  const [isLoading, setIsLoading] = useState(false);
  const [error, setError] = useState<string | null>(null);
  const [search, setSearch] = useState('');
  const [selectedId, setSelectedId] = useState<string | null>(null);
  const [inviteOpen, setInviteOpen] = useState(false);
  const [filter, setFilter] = useState<MemberFilter>('all');
  const [selectedIds, setSelectedIds] = useState<string[]>([]);

  const fetchMembers = useCallback(async () => {
    if (!token || !currentGymId) return;

    setIsLoading(true);
    setError(null);

    try {
      const client = createApiClient({ token });
      const data = await client.get<GetGymMembersResponse>(
        `/api/gyms/${currentGymId}/members`
      );
      setMembers(data.members ?? []);
    } catch (err) {
      const msg = err instanceof Error ? err.message : i18n.t('owner.members.failedLoad');
      setError(msg);
    } finally {
      setIsLoading(false);
    }
  }, [token, currentGymId]);

  useEffect(() => {
    fetchMembers();
  }, [fetchMembers]);

  const afterPaid = useCallback(() => {
    setSelectedIds([]);
    fetchMembers();
  }, [fetchMembers]);
  const pay = useMarkPaid({ token, gymId: currentGymId, onDone: afterPaid });

  const statusOf = { overdue: 'expired', dueSoon: 'expiring' } as const;
  const countOf = (f: 'overdue' | 'dueSoon') =>
    members.filter((m) => m.membershipStatus === statusOf[f]).length;
  const paymentsView = filter === 'payments';
  const payMode = filter === 'overdue' || filter === 'dueSoon';

  const query = search.trim().toLowerCase();
  const visibleMembers = members.filter(
    (member) =>
      (filter === 'all' || (!paymentsView && member.membershipStatus === statusOf[filter])) &&
      (!query ||
        member.name.toLowerCase().includes(query) ||
        member.email.toLowerCase().includes(query)),
  );
  const payFor = (member: GymMember): PayControls => ({
    payMode,
    selected: selectedIds.includes(member.id),
    busy: pay.submitting,
    onToggle: () =>
      setSelectedIds((ids) =>
        ids.includes(member.id) ? ids.filter((id) => id !== member.id) : [...ids, member.id],
      ),
    onMarkPaid: () => pay.markOne(member.id),
  });
  const changeFilter = (next: string) => {
    setFilter(next as MemberFilter);
    setSelectedIds([]);
  };
  const selectedMember = visibleMembers.find((m) => m.id === selectedId) ?? null;

  const inviteBtn = (
    <TouchableOpacity
      testID="members-invite-btn"
      accessibilityLabel={t('owner.members.invite')}
      style={styles.inviteBtnMobile}
      onPress={() => setInviteOpen(true)}
      activeOpacity={0.7}>
      <Icon name="add" size={26} tone={selectedIds.length > 0 || paymentsView ? Ink.strong : Accent.base} />
    </TouchableOpacity>
  );

  return (
    <View style={[styles.root, isMobile && styles.rootMobile]}>
      {!isMobile && <DesktopNav activeItem="members" />}
      {isMobile && <MobileHeader activeItem="members" title={t('nav.members')} right={inviteBtn} />}
      <SafeScreen style={[styles.contentRow, isMobile && styles.contentRowMobile]} applyTopInset={false} extraTopPadding={isMobile ? 0 : Space.base}>
          <View style={[styles.main, isMobile && styles.mainMobile]}>
            {/* Page Header */}
            {!isMobile && (
              <View style={styles.pageHeader}>
                <Text size="screen" weight="bold" tone="strong">{t('nav.members')}</Text>
                {!paymentsView && (
                  <View style={styles.countBadge}>
                    <Text size="meta" weight="medium" tone="muted">
                      {isLoading
                        ? '…'
                        : t(visibleMembers.length === 1 ? 'owner.members.countOne' : 'owner.members.countMany', {
                            n: visibleMembers.length,
                          })}
                    </Text>
                  </View>
                )}
                <View style={styles.inviteBtn}>
                  <Button
                    testID="members-invite-btn"
                    label={t('owner.members.invite')}
                    icon="add"
                    variant={selectedIds.length > 0 || paymentsView ? 'quiet' : 'primary'}
                    onPress={() => setInviteOpen(true)}
                  />
                </View>
              </View>
            )}

            {isMobile && (
              <View style={styles.pageHeaderMobile}>
                {!paymentsView && (
                  <View style={styles.countBadge}>
                    <Text size="meta" weight="medium" tone="muted">
                      {isLoading
                        ? '…'
                        : t(visibleMembers.length === 1 ? 'owner.members.countOne' : 'owner.members.countMany', {
                            n: visibleMembers.length,
                          })}
                    </Text>
                  </View>
                )}
              </View>
            )}
  
            {!paymentsView && (
            <View style={styles.searchRow}>
              <TextInput
                testID="members-search-input"
                style={styles.searchInput}
                placeholder={t('owner.members.searchPlaceholder')}
                placeholderTextColor={Ink.faint}
                value={search}
                onChangeText={(text) => {
                  setSearch(text);
                  setSelectedIds([]);
                }}
                autoCorrect={false}
              />
            </View>
            )}

            <FilterChips
              wrap
              testIDPrefix="members-filter"
              options={FILTERS}
              active={filter}
              onChange={changeFilter}
              labels={{
                all: t('owner.members.filter.all'),
                overdue: t('owner.members.filter.overdue', { n: countOf('overdue') }),
                dueSoon: t('owner.members.filter.dueSoon', { n: countOf('dueSoon') }),
                payments: t('owner.members.filter.payments'),
              }}
            />

            {payMode && (
              <MarkPaidBar
                selectedCount={selectedIds.length}
                method={pay.method}
                onMethod={pay.setMethod}
                date={pay.date}
                onDate={pay.setDate}
                submitting={pay.submitting}
                error={pay.error}
                saved={pay.saved}
                onSubmit={() => pay.markMany(selectedIds)}
              />
            )}

            {/* Content */}
            {paymentsView ? (
              <PaymentsMonth />
            ) : isLoading ? (
                <View style={styles.loadingContainer}>
                  <ActivityIndicator size="large" color={Ink.strong} />
                </View>
              ) : error ? (
                <View style={styles.errorContainer}>
                  <Text size="body" tone={Status.danger} style={styles.errorText}>{error}</Text>
                  <TouchableOpacity style={styles.retryBtn} onPress={fetchMembers}>
                    <Text size="body" tone="strong">{t('common.retry')}</Text>
                  </TouchableOpacity>
                </View>
              ) : visibleMembers.length === 0 ? (
                <EmptyState />
              ) : isMobile ? (
                /* Mobile: card-based list */
                <ScrollView showsVerticalScrollIndicator={false} contentContainerStyle={styles.memberCardList}>
                  {visibleMembers.map((member) => (
                    <MemberCard key={member.id} member={member} onPress={() => setSelectedId(member.id)} pay={payFor(member)} />
                  ))}
                </ScrollView>
              ) : (
                <View style={styles.tableCard}>
                  <TableHeaderRow payMode={payMode} />
                  <ScrollView showsVerticalScrollIndicator={false}>
                    {visibleMembers.map((member, idx) => (
                      <MemberRow
                        key={member.id}
                        member={member}
                        isAlternate={idx === 0}
                        onPress={() => setSelectedId(member.id)}
                        pay={payFor(member)}
                      />
                    ))}
                  </ScrollView>
                </View>
              )}
            </View>
  
          {selectedMember && (
            <MemberDetailsPanel
              member={selectedMember}
              onClose={() => setSelectedId(null)}
              onChanged={fetchMembers}
            />
          )}
        </SafeScreen>
        {isMobile && <MobileTabBar />}
      {token && currentGymId && (
        <CreateInviteModal
          canPickPlan={user?.role === 'owner'}
          visible={inviteOpen}
          gymId={currentGymId}
          token={token}
          onClose={() => setInviteOpen(false)}
          onSuccess={() => {}}
        />
      )}
    </View>
  );
}
