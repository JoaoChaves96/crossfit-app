import React, { useCallback, useEffect, useState } from 'react';
import { useTranslation } from 'react-i18next';
import i18n from '@/i18n';
import { ActivityIndicator, TextInput, TouchableOpacity, View } from 'react-native';
import { showAlert, showConfirm, showError } from '@/utils/alert';
import { createApiClient } from '@/utils/api-client';
import { components } from '@/types/api.gen';
import { Text, Icon, Button, StatusChip } from '@/components/cleanink';
import { Ink, Status } from '@/constants/design';
import { styles } from './gym-settings.styles';

type MembershipPlan = components['schemas']['MembershipPlanItemDto'];
type GetMembershipPlansResponse = components['schemas']['GetMembershipPlansResponseDto'];
type ClassTypeItem = components['schemas']['ClassTypeItemDto'];
type GetClassTypesResponse = components['schemas']['GetClassTypesResponseDto'];
type CreateMembershipPlanDto = components['schemas']['CreateMembershipPlanDto'];
type CreateMembershipPlanResponse = components['schemas']['CreateMembershipPlanResponseDto'];
type UpdateMembershipPlanDto = components['schemas']['UpdateMembershipPlanDto'];
type UpdateMembershipPlanResponse = components['schemas']['UpdateMembershipPlanResponseDto'];
type ArchiveMembershipPlanResponse = components['schemas']['ArchiveMembershipPlanResponseDto'];

type FormMode = 'add' | 'edit' | null;

const BILLING_CYCLES: ('monthly' | 'annual')[] = ['monthly', 'annual'];

function formatPrice(cents: number): string {
  return `$${(cents / 100).toFixed(2)}`;
}

function parsePrice(value: string): number {
  return Math.round(parseFloat(value) * 100);
}

// Called from components that subscribe to the language, so they re-render on a switch.
function cycleLabel(cycle: 'monthly' | 'annual'): string {
  return i18n.t(cycle === 'annual' ? 'owner.settings.plans.annual' : 'owner.settings.plans.monthly');
}

function membersLabel(n: number): string {
  return i18n.t(n === 1 ? 'owner.settings.plans.membersOne' : 'owner.settings.plans.membersMany', { n });
}

function classTypeNames(ids: string[], classTypes: ClassTypeItem[]): string[] {
  return ids.map(
    (id) => classTypes.find((classType) => classType.id === id)?.name ?? i18n.t('owner.settings.plans.unknown'),
  );
}

// ─── Empty State ─────────────────────────────────────────────────────────────

interface EmptyPlansProps {
  onAddPress: () => void;
}

function EmptyPlans({ onAddPress }: EmptyPlansProps) {
  const { t } = useTranslation();
  return (
    <View style={styles.emptyContainer}>
      <View style={styles.emptyIcon}>
        <Icon name="members" size={28} tone="faint" />
      </View>
      <Text size="title" weight="semibold" tone="strong">{t('owner.settings.plans.emptyTitle')}</Text>
      <Text size="meta" tone="muted" style={styles.emptyDesc}>
        {t('owner.settings.plans.emptyDesc')}
      </Text>
      <View style={styles.emptyBtnWrap}>
        <Button testID="add-plan-btn" label={t('owner.settings.plans.add')} variant="primary" onPress={onAddPress} />
      </View>
    </View>
  );
}

// ─── Plans Table ──────────────────────────────────────────────────────────────

interface PlansTableProps {
  plans: MembershipPlan[];
  classTypes: ClassTypeItem[];
  onEdit: (plan: MembershipPlan) => void;
  onArchive: (plan: MembershipPlan) => void;
  onAddPress: () => void;
}

function PlansTable({ plans, classTypes, onEdit, onArchive, onAddPress }: PlansTableProps) {
  const { t } = useTranslation();
  return (
    <View style={styles.content}>
      <View style={styles.sectionRow}>
        <Text size="title" weight="semibold" tone="strong">{t('nav.plans')}</Text>
        <View style={styles.addBtnWrap}>
          <Button testID="add-plan-btn" label={t('owner.settings.plans.add')} variant="primary" onPress={onAddPress} />
        </View>
      </View>

      <View style={styles.table}>
        <View style={styles.tableHeader}>
          <View style={styles.colName}>
            <Text size="label" weight="semibold" tone="faint" upper>{t('common.name')}</Text>
          </View>
          <View style={styles.colPrice}>
            <Text size="label" weight="semibold" tone="faint" upper>{t('owner.settings.plans.colPrice')}</Text>
          </View>
          <View style={styles.colCycle}>
            <Text size="label" weight="semibold" tone="faint" upper>{t('owner.settings.plans.colCycle')}</Text>
          </View>
          <View style={styles.colClassTypes}>
            <Text size="label" weight="semibold" tone="faint" upper>{t('owner.settings.tabs.classTypes')}</Text>
          </View>
          <View style={styles.colSubscribers}>
            <Text size="label" weight="semibold" tone="faint" upper>{t('nav.members')}</Text>
          </View>
          <View style={styles.colActions}>
            <Text size="label" weight="semibold" tone="faint" upper>{t('owner.common.actions')}</Text>
          </View>
        </View>

        {plans.map((plan) => (
          <View key={plan.id} style={styles.tableRow}>
            <View style={styles.colName}>
              <Text size="body" tone="strong">{plan.name}</Text>
            </View>
            <View style={styles.colPrice}>
              <Text size="body" tone="strong">{formatPrice(plan.pricing)}</Text>
            </View>
            <View style={styles.colCycle}>
              <Text size="body" tone="strong">{cycleLabel(plan.billingCycle)}</Text>
            </View>
            <View style={styles.colClassTypes}>
              {classTypeNames(plan.classTypes, classTypes).map((name, idx) => (
                <View key={`${plan.id}-${idx}`} style={styles.planClassTypeTag}>
                  <Text size="meta" tone="muted">{name}</Text>
                </View>
              ))}
            </View>
            <View style={styles.colSubscribers}>
              <Text size="body" tone="strong">{membersLabel(plan.subscriberCount)}</Text>
            </View>
            <View style={styles.colActionsRow}>
              {plan.status === 'archived' ? (
                <StatusChip tone="neutral" label={t('owner.settings.plans.archived')} />
              ) : (
                <>
                  <View style={styles.entityCardActionBtn}>
                    <Button
                      testID={`plan-edit-btn-${plan.id}`}
                      label={t('owner.common.edit')}
                      variant="quiet"
                      onPress={() => onEdit(plan)}
                    />
                  </View>
                  <View style={styles.entityCardActionBtn}>
                    <Button
                      testID={`plan-archive-btn-${plan.id}`}
                      label={t('owner.settings.plans.archive')}
                      variant="danger"
                      onPress={() => onArchive(plan)}
                    />
                  </View>
                </>
              )}
            </View>
          </View>
        ))}
      </View>
    </View>
  );
}

// ─── Plan Card (Mobile) ─────────────────────────────────────────────────────────

interface PlanCardProps {
  plan: MembershipPlan;
  classTypes: ClassTypeItem[];
  onEdit: (plan: MembershipPlan) => void;
  onArchive: (plan: MembershipPlan) => void;
}

function PlanCard({ plan, classTypes, onEdit, onArchive }: PlanCardProps) {
  const { t } = useTranslation();
  return (
    <View style={styles.entityCard}>
      <View style={styles.entityCardTop}>
        <View style={styles.entityCardTitleWrap}>
          <Text size="body" weight="semibold" tone="strong" numberOfLines={1}>{plan.name}</Text>
        </View>
        <View style={styles.entityCardActions}>
          {plan.status === 'archived' ? (
            <StatusChip tone="neutral" label={t('owner.settings.plans.archived')} />
          ) : (
            <>
              <View style={styles.entityCardActionBtn}>
                <Button
                  testID={`plan-edit-btn-${plan.id}`}
                  label={t('owner.common.edit')}
                  variant="quiet"
                  onPress={() => onEdit(plan)}
                />
              </View>
              <View style={styles.entityCardActionBtn}>
                <Button
                  testID={`plan-archive-btn-${plan.id}`}
                  label={t('owner.settings.plans.archive')}
                  variant="danger"
                  onPress={() => onArchive(plan)}
                />
              </View>
            </>
          )}
        </View>
      </View>
      <View style={styles.planCardMetaRow}>
        <Text size="meta" tone="muted">{formatPrice(plan.pricing)} · {cycleLabel(plan.billingCycle)}</Text>
        <Text size="meta" tone="muted">{membersLabel(plan.subscriberCount)}</Text>
      </View>
      <View style={styles.colClassTypes}>
        {classTypeNames(plan.classTypes, classTypes).map((name, idx) => (
          <View key={`${plan.id}-${idx}`} style={styles.planClassTypeTag}>
            <Text size="meta" tone="muted">{name}</Text>
          </View>
        ))}
      </View>
    </View>
  );
}

// ─── Plans Card List (Mobile) ───────────────────────────────────────────────────

interface PlansCardListProps {
  plans: MembershipPlan[];
  classTypes: ClassTypeItem[];
  onEdit: (plan: MembershipPlan) => void;
  onArchive: (plan: MembershipPlan) => void;
  onAddPress: () => void;
}

function PlansCardList({ plans, classTypes, onEdit, onArchive, onAddPress }: PlansCardListProps) {
  const { t } = useTranslation();
  return (
    <View style={styles.content}>
      <View style={styles.sectionRow}>
        <Text size="title" weight="semibold" tone="strong">{t('nav.plans')}</Text>
        <View style={styles.addBtnWrap}>
          <Button testID="add-plan-btn" label={t('owner.settings.plans.add')} variant="primary" onPress={onAddPress} />
        </View>
      </View>
      <View style={styles.planCardList}>
        {plans.map((plan) => (
          <PlanCard key={plan.id} plan={plan} classTypes={classTypes} onEdit={onEdit} onArchive={onArchive} />
        ))}
      </View>
    </View>
  );
}

// ─── Plan Form ────────────────────────────────────────────────────────────────

interface PlanFormProps {
  mode: 'add' | 'edit';
  initialPlan: MembershipPlan | null;
  classTypes: ClassTypeItem[];
  isSaving: boolean;
  onSave: (values: {
    name: string;
    pricing: number;
    billingCycle: 'monthly' | 'annual';
    classTypes: string[];
  }) => void;
  onCancel: () => void;
}

function PlanForm({ mode, initialPlan, classTypes, isSaving, onSave, onCancel }: PlanFormProps) {
  const { t } = useTranslation();
  const [name, setName] = useState(initialPlan?.name ?? '');
  const [price, setPrice] = useState(initialPlan ? (initialPlan.pricing / 100).toFixed(2) : '');
  const [billingCycle, setBillingCycle] = useState<'monthly' | 'annual'>(
    initialPlan?.billingCycle ?? 'monthly',
  );
  const [selectedClassTypeIds, setSelectedClassTypeIds] = useState<string[]>(
    initialPlan?.classTypes ?? [],
  );

  function toggleClassType(id: string) {
    if (isSaving) return;
    setSelectedClassTypeIds((current) =>
      current.includes(id) ? current.filter((existingId) => existingId !== id) : [...current, id],
    );
  }

  function handleSave() {
    const trimmedName = name.trim();
    if (!trimmedName) {
      showAlert(t('owner.common.validation'), t('owner.settings.plans.nameRequired'));
      return;
    }
    const parsedPrice = parsePrice(price);
    if (isNaN(parsedPrice) || parsedPrice < 0) {
      showAlert(t('owner.common.validation'), t('owner.settings.plans.priceNumber'));
      return;
    }
    if (selectedClassTypeIds.length === 0) {
      showAlert(t('owner.common.validation'), t('owner.settings.plans.selectClassType'));
      return;
    }
    onSave({
      name: trimmedName,
      pricing: parsedPrice,
      billingCycle,
      classTypes: selectedClassTypeIds,
    });
  }

  return (
    <View style={styles.content}>
      <Text size="title" weight="semibold" tone="strong">{mode === 'add' ? t('owner.settings.plans.add') : t('owner.settings.plans.formEdit')}</Text>
      <View style={styles.formCard}>
        <Text size="body" weight="semibold" tone="strong">{t('owner.settings.plans.formSection')}</Text>

        <View style={styles.fieldGroup}>
          <Text size="label" weight="semibold" tone="faint" upper>{t('owner.settings.plans.planName')}</Text>
          <TextInput
            testID="plan-name-input"
            style={styles.input}
            placeholder={t('owner.settings.plans.namePlaceholder')}
            placeholderTextColor={Ink.faint}
            value={name}
            onChangeText={setName}
            editable={!isSaving}
          />
        </View>

        <View style={styles.fieldGroup}>
          <Text size="label" weight="semibold" tone="faint" upper>{t('owner.settings.plans.colPrice')}</Text>
          <TextInput
            testID="plan-price-input"
            style={styles.input}
            placeholder={t('owner.settings.plans.pricePlaceholder')}
            placeholderTextColor={Ink.faint}
            value={price}
            onChangeText={setPrice}
            keyboardType="decimal-pad"
            editable={!isSaving}
          />
        </View>

        <View style={styles.fieldGroup}>
          <Text size="label" weight="semibold" tone="faint" upper>{t('owner.settings.plans.billingCycle')}</Text>
          <View style={styles.metricRow}>
            {BILLING_CYCLES.map((value) => {
              const isSelected = billingCycle === value;
              return (
                <TouchableOpacity
                  key={value}
                  testID={`plan-cycle-pill-${value}`}
                  style={[styles.metricPill, isSelected && styles.metricPillSelected]}
                  onPress={() => !isSaving && setBillingCycle(value)}
                  activeOpacity={0.7}>
                  <Text
                    size="meta"
                    weight={isSelected ? 'semibold' : 'medium'}
                    tone={isSelected ? Ink.inverse : Ink.muted}>
                    {cycleLabel(value)}
                  </Text>
                </TouchableOpacity>
              );
            })}
          </View>
        </View>

        <View style={styles.fieldGroup}>
          <Text size="label" weight="semibold" tone="faint" upper>{t('owner.settings.tabs.classTypes')}</Text>
          <View style={styles.metricRow}>
            {classTypes.map((classType) => {
              const isSelected = selectedClassTypeIds.includes(classType.id);
              return (
                <TouchableOpacity
                  key={classType.id}
                  testID={`plan-class-type-pill-${classType.id}`}
                  style={[styles.metricPill, isSelected && styles.metricPillSelected]}
                  onPress={() => toggleClassType(classType.id)}
                  activeOpacity={0.7}>
                  <Text
                    size="meta"
                    weight={isSelected ? 'semibold' : 'medium'}
                    tone={isSelected ? Ink.inverse : Ink.muted}>
                    {classType.name}
                  </Text>
                </TouchableOpacity>
              );
            })}
          </View>
        </View>

        <View style={styles.formBtnRow}>
          <View style={styles.formBtnWrap}>
            <Button
              testID="plan-form-save-btn"
              label={t('common.save')}
              variant="primary"
              onPress={handleSave}
              loading={isSaving}
            />
          </View>
          <View style={styles.formBtnWrap}>
            <Button
              testID="plan-form-cancel-btn"
              label={t('common.cancel')}
              variant="quiet"
              onPress={onCancel}
              disabled={isSaving}
            />
          </View>
        </View>
      </View>
    </View>
  );
}

// ─── Plans Tab ────────────────────────────────────────────────────────────────

interface PlansTabProps {
  gymId: string;
  token: string;
  isMobile: boolean;
}

export function PlansTab({ gymId, token, isMobile }: PlansTabProps) {
  const { t } = useTranslation();
  const [plans, setPlans] = useState<MembershipPlan[]>([]);
  const [classTypes, setClassTypes] = useState<ClassTypeItem[]>([]);
  const [isLoading, setIsLoading] = useState(false);
  const [error, setError] = useState<string | null>(null);
  const [formMode, setFormMode] = useState<FormMode>(null);
  const [editingPlan, setEditingPlan] = useState<MembershipPlan | null>(null);
  const [isSaving, setIsSaving] = useState(false);

  const fetchData = useCallback(async () => {
    setIsLoading(true);
    setError(null);
    try {
      const client = createApiClient({ token });
      const [plansData, classTypesData] = await Promise.all([
        client.get<GetMembershipPlansResponse>(
          `/api/gyms/${gymId}/configuration/membership-plans`
        ),
        client.get<GetClassTypesResponse>(
          `/api/gyms/${gymId}/configuration/class-types`
        ),
      ]);
      setPlans(plansData.plans ?? []);
      setClassTypes(classTypesData.classTypes ?? []);
    } catch (err) {
      const msg = err instanceof Error ? err.message : i18n.t('owner.settings.plans.failedLoad');
      setError(msg);
    } finally {
      setIsLoading(false);
    }
  }, [token, gymId]);

  useEffect(() => {
    fetchData();
  }, [fetchData]);

  const handleAddPress = useCallback(() => {
    setEditingPlan(null);
    setFormMode('add');
  }, []);

  const handleEditPress = useCallback((plan: MembershipPlan) => {
    setEditingPlan(plan);
    setFormMode('edit');
  }, []);

  const handleArchivePress = useCallback((plan: MembershipPlan) => {
    // `showConfirm`, never `Alert.alert`: react-native-web's Alert is a literal
    // no-op (`static alert() {}`), so on web Archive silently did nothing.
    showConfirm(
      i18n.t('owner.settings.plans.archiveTitle'),
      plan.subscriberCount > 0
        ? i18n.t(
            plan.subscriberCount === 1
              ? 'owner.settings.plans.archiveWithMembersOne'
              : 'owner.settings.plans.archiveWithMembersMany',
            { n: plan.subscriberCount },
          )
        : i18n.t('owner.settings.plans.archiveEmpty', { name: plan.name }),
      [
        { text: i18n.t('common.cancel'), style: 'cancel', onPress: () => {} },
        {
          text: i18n.t('owner.settings.plans.archive'),
          style: 'destructive',
          onPress: async () => {
            try {
              const client = createApiClient({ token });
              await client.post<ArchiveMembershipPlanResponse>(
                `/api/gyms/${gymId}/configuration/membership-plans/${plan.id}/archive`,
                {},
              );
              await fetchData();
            } catch (err) {
              const msg = err instanceof Error ? err.message : i18n.t('owner.settings.plans.failedArchive');
              showError(i18n.t('owner.common.error'), msg);
            }
          },
        },
      ],
    );
  }, [token, gymId, fetchData]);

  const handleSave = useCallback(
    async (values: { name: string; pricing: number; billingCycle: 'monthly' | 'annual'; classTypes: string[] }) => {
      setIsSaving(true);
      try {
        const client = createApiClient({ token });
        if (formMode === 'add') {
          const body: CreateMembershipPlanDto = values;
          await client.post<CreateMembershipPlanResponse>(
            `/api/gyms/${gymId}/configuration/membership-plans`,
            body as unknown as Record<string, unknown>
          );
        } else if (formMode === 'edit' && editingPlan) {
          const body: UpdateMembershipPlanDto = values;
          await client.patch<UpdateMembershipPlanResponse>(
            `/api/gyms/${gymId}/configuration/membership-plans/${editingPlan.id}`,
            body as unknown as Record<string, unknown>
          );
        }
        setFormMode(null);
        setEditingPlan(null);
        await fetchData();
      } catch (err) {
        const msg = err instanceof Error ? err.message : i18n.t('owner.settings.plans.failedSave');
        showError(i18n.t('owner.common.error'), msg);
      } finally {
        setIsSaving(false);
      }
    },
    [token, gymId, formMode, editingPlan, fetchData]
  );

  const handleCancel = useCallback(() => {
    setFormMode(null);
    setEditingPlan(null);
  }, []);

  if (isLoading) {
    return (
      <View style={styles.feedbackContainer}>
        <ActivityIndicator size="large" color={Ink.strong} />
      </View>
    );
  }

  if (error) {
    return (
      <View style={styles.feedbackContainer}>
        <Text size="body" tone={Status.danger} style={styles.errorText}>{error}</Text>
        <TouchableOpacity style={styles.retryBtn} onPress={fetchData}>
          <Text size="body" tone="strong">{t('common.retry')}</Text>
        </TouchableOpacity>
      </View>
    );
  }

  if (formMode === 'add' || formMode === 'edit') {
    return (
      <PlanForm
        mode={formMode}
        initialPlan={editingPlan}
        classTypes={classTypes}
        isSaving={isSaving}
        onSave={handleSave}
        onCancel={handleCancel}
      />
    );
  }

  if (plans.length === 0) {
    return <EmptyPlans onAddPress={handleAddPress} />;
  }

  if (isMobile) {
    return (
      <PlansCardList
        plans={plans}
        classTypes={classTypes}
        onEdit={handleEditPress}
        onArchive={handleArchivePress}
        onAddPress={handleAddPress}
      />
    );
  }

  return (
    <PlansTable
      plans={plans}
      classTypes={classTypes}
      onEdit={handleEditPress}
      onArchive={handleArchivePress}
      onAddPress={handleAddPress}
    />
  );
}
