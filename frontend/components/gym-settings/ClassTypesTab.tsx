import React, { useCallback, useEffect, useState } from 'react';
import { useTranslation } from 'react-i18next';
import i18n from '@/i18n';
import { ActivityIndicator, TextInput, TouchableOpacity, View } from 'react-native';
import { createApiClient } from '@/utils/api-client';
import { showAlert, showConfirm, showError } from '@/utils/alert';
import { components } from '@/types/api.gen';
import { Text, Icon, Button, StatusChip } from '@/components/cleanink';
import { Ink, Accent, Status } from '@/constants/design';
import { styles } from './gym-settings.styles';

type ClassTypeItem = components['schemas']['ClassTypeItemDto'];
type GetClassTypesResponse = components['schemas']['GetClassTypesResponseDto'];
type ConfigureClassTypesDto = components['schemas']['ConfigureClassTypesDto'];
type ConfigureClassTypesResponse = components['schemas']['ConfigureClassTypesResponseDto'];
type ResultMetric = ClassTypeItem['resultMetrics'];

type FormMode = 'add' | 'edit' | null;

const RESULT_METRICS: ResultMetric[] = ['time', 'reps', 'weight', 'rounds', 'none'];

// Locale keys, resolved at render with `t(metricKey(...))`.
const metricKey = (metric: ResultMetric) => `owner.settings.classTypes.metric.${metric}`;

// ─── Empty State ─────────────────────────────────────────────────────────────

interface EmptyClassTypesProps {
  onAddPress: () => void;
}

function EmptyClassTypes({ onAddPress }: EmptyClassTypesProps) {
  const { t } = useTranslation();
  return (
    <View style={styles.emptyContainer}>
      <View style={styles.emptyIcon}>
        <Icon name="classes" size={28} tone="faint" />
      </View>
      <Text size="title" weight="semibold" tone="strong">{t('owner.settings.classTypes.emptyTitle')}</Text>
      <Text size="meta" tone="muted" style={styles.emptyDesc}>
        {t('owner.settings.classTypes.emptyDesc')}
      </Text>
      <View style={styles.emptyBtnWrap}>
        <Button testID="add-class-type-btn" label={t('owner.settings.classTypes.add')} variant="primary" onPress={onAddPress} />
      </View>
    </View>
  );
}

// ─── Class Types Table ────────────────────────────────────────────────────────

interface ClassTypesTableProps {
  classTypes: ClassTypeItem[];
  onEdit: (classType: ClassTypeItem) => void;
  onDelete: (classType: ClassTypeItem) => void;
  onAddPress: () => void;
}

function ClassTypesTable({ classTypes, onEdit, onDelete, onAddPress }: ClassTypesTableProps) {
  const { t } = useTranslation();
  return (
    <View style={styles.content}>
      <View style={styles.sectionRow}>
        <Text size="title" weight="semibold" tone="strong">{t('owner.settings.tabs.classTypes')}</Text>
        <View style={styles.addBtnWrap}>
          <Button testID="add-class-type-btn" label={t('owner.settings.classTypes.add')} variant="primary" onPress={onAddPress} />
        </View>
      </View>

      <View style={styles.table}>
        <View style={styles.tableHeader}>
          <View style={styles.colName}>
            <Text size="label" weight="semibold" tone="faint" upper>{t('common.name')}</Text>
          </View>
          <View style={styles.colLoggable}>
            <Text size="label" weight="semibold" tone="faint" upper>{t('classes.loggable')}</Text>
          </View>
          <View style={styles.colMetric}>
            <Text size="label" weight="semibold" tone="faint" upper>{t('owner.settings.classTypes.colMetric')}</Text>
          </View>
          <View style={styles.colClassTypeActions}>
            <Text size="label" weight="semibold" tone="faint" upper>{t('owner.common.actions')}</Text>
          </View>
        </View>

        {classTypes.map((classType) => (
          <View key={classType.id} style={styles.tableRow}>
            <View style={styles.colName}>
              <Text size="body" tone="strong">{classType.name}</Text>
            </View>
            <View style={styles.colLoggable}>
              {classType.loggable ? (
                <StatusChip tone="open" label={t('owner.common.yes')} />
              ) : (
                <StatusChip tone="neutral" label={t('owner.common.no')} />
              )}
            </View>
            <View style={styles.colMetric}>
              <Text size="body" tone="strong">
                {t(metricKey(classType.resultMetrics))}
              </Text>
            </View>
            <View style={styles.colClassTypeActionsRow}>
              <View style={styles.entityCardActionBtn}>
                <Button
                  testID={`class-type-edit-btn-${classType.id}`}
                  label={t('owner.common.edit')}
                  variant="quiet"
                  onPress={() => onEdit(classType)}
                />
              </View>
              <View style={styles.entityCardActionBtn}>
                <Button
                  testID={`class-type-delete-btn-${classType.id}`}
                  label={t('owner.common.delete')}
                  variant="danger"
                  onPress={() => onDelete(classType)}
                />
              </View>
            </View>
          </View>
        ))}
      </View>
    </View>
  );
}

// ─── Class Type Card (Mobile) ───────────────────────────────────────────────────

interface ClassTypeCardProps {
  classType: ClassTypeItem;
  onEdit: (classType: ClassTypeItem) => void;
  onDelete: (classType: ClassTypeItem) => void;
}

function ClassTypeCard({ classType, onEdit, onDelete }: ClassTypeCardProps) {
  const { t } = useTranslation();
  return (
    <View style={styles.entityCard}>
      <View style={styles.entityCardTop}>
        <View style={styles.entityCardTitleWrap}>
          <Text size="body" weight="semibold" tone="strong" numberOfLines={1}>{classType.name}</Text>
        </View>
        <View style={styles.entityCardActions}>
          <View style={styles.entityCardActionBtn}>
            <Button
              testID={`class-type-edit-btn-${classType.id}`}
              label={t('owner.common.edit')}
              variant="quiet"
              onPress={() => onEdit(classType)}
            />
          </View>
          <View style={styles.entityCardActionBtn}>
            <Button
              testID={`class-type-delete-btn-${classType.id}`}
              label={t('owner.common.delete')}
              variant="danger"
              onPress={() => onDelete(classType)}
            />
          </View>
        </View>
      </View>
      <Text size="meta" tone="muted">
        {t('owner.settings.classTypes.metaLine', {
          loggable: classType.loggable ? t('classes.loggable') : t('classes.notLoggable'),
          metric: t(metricKey(classType.resultMetrics)),
        })}
      </Text>
    </View>
  );
}

// ─── Class Types Card List (Mobile) ─────────────────────────────────────────────

interface ClassTypesCardListProps {
  classTypes: ClassTypeItem[];
  onEdit: (classType: ClassTypeItem) => void;
  onDelete: (classType: ClassTypeItem) => void;
  onAddPress: () => void;
}

function ClassTypesCardList({ classTypes, onEdit, onDelete, onAddPress }: ClassTypesCardListProps) {
  const { t } = useTranslation();
  return (
    <View style={styles.content}>
      <View style={styles.sectionRow}>
        <Text size="title" weight="semibold" tone="strong">{t('owner.settings.tabs.classTypes')}</Text>
        <View style={styles.addBtnWrap}>
          <Button testID="add-class-type-btn" label={t('owner.settings.classTypes.add')} variant="primary" onPress={onAddPress} />
        </View>
      </View>
      <View style={styles.spaceCardList}>
        {classTypes.map((classType) => (
          <ClassTypeCard key={classType.id} classType={classType} onEdit={onEdit} onDelete={onDelete} />
        ))}
      </View>
    </View>
  );
}

// ─── Class Type Form ──────────────────────────────────────────────────────────

interface ClassTypeFormProps {
  mode: 'add' | 'edit';
  initialName: string;
  initialLoggable: boolean;
  initialMetric: ResultMetric;
  isSaving: boolean;
  onSave: (name: string, loggable: boolean, resultMetrics: ResultMetric) => void;
  onCancel: () => void;
}

function ClassTypeForm({
  mode,
  initialName,
  initialLoggable,
  initialMetric,
  isSaving,
  onSave,
  onCancel,
}: ClassTypeFormProps) {
  const { t } = useTranslation();
  const [name, setName] = useState(initialName);
  const [loggable, setLoggable] = useState(initialLoggable);
  const [selectedMetric, setSelectedMetric] = useState<ResultMetric>(initialMetric);

  function handleSave() {
    const trimmedName = name.trim();
    if (!trimmedName) {
      showAlert(t('owner.common.validation'), t('owner.settings.classTypes.nameRequired'));
      return;
    }
    onSave(trimmedName, loggable, selectedMetric);
  }

  return (
    <View style={styles.content}>
      <Text size="title" weight="semibold" tone="strong">
        {mode === 'add' ? t('owner.settings.classTypes.add') : t('owner.settings.classTypes.formEdit')}
      </Text>
      <View style={styles.classTypeFormCard}>
        <View style={styles.fieldGroup}>
          <Text size="label" weight="semibold" tone="faint" upper>{t('common.name')}</Text>
          <TextInput
            testID="class-type-name-input"
            style={styles.input}
            placeholder={t('owner.settings.classTypes.namePlaceholder')}
            placeholderTextColor={Ink.faint}
            value={name}
            onChangeText={setName}
            editable={!isSaving}
          />
        </View>

        <View style={styles.toggleRow}>
          <Text size="label" weight="semibold" tone="faint" upper>{t('classes.loggable')}</Text>
          <TouchableOpacity
            style={[styles.toggleTrack, loggable && styles.toggleTrackActive]}
            onPress={() => !isSaving && setLoggable(!loggable)}
            activeOpacity={0.8}>
            <View style={[styles.toggleThumb, loggable && styles.toggleThumbRight]} />
          </TouchableOpacity>
        </View>

        <View style={styles.fieldGroup}>
          <Text size="label" weight="semibold" tone="faint" upper>{t('owner.settings.classTypes.colMetric')}</Text>
          <View style={styles.metricRow}>
            {RESULT_METRICS.map((metric) => {
              const isSelected = selectedMetric === metric;
              return (
                <TouchableOpacity
                  key={metric}
                  style={[styles.metricPill, isSelected && styles.metricPillSelected]}
                  onPress={() => !isSaving && setSelectedMetric(metric)}
                  activeOpacity={0.7}>
                  <Text
                    size="meta"
                    weight={isSelected ? 'semibold' : 'medium'}
                    tone={isSelected ? Ink.inverse : Ink.muted}>
                    {t(metricKey(metric))}
                  </Text>
                </TouchableOpacity>
              );
            })}
          </View>
        </View>

        <View style={styles.formBtnRow}>
          <View style={styles.formBtnWrap}>
            <Button
              testID="class-type-form-save-btn"
              label={t('common.save')}
              variant="primary"
              onPress={handleSave}
              loading={isSaving}
            />
          </View>
          <View style={styles.formBtnWrap}>
            <Button
              testID="class-type-form-cancel-btn"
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

// ─── Class Types Tab ──────────────────────────────────────────────────────────

interface ClassTypesTabProps {
  gymId: string;
  token: string;
  isMobile: boolean;
}

export function ClassTypesTab({ gymId, token, isMobile }: ClassTypesTabProps) {
  const { t } = useTranslation();
  const [classTypes, setClassTypes] = useState<ClassTypeItem[]>([]);
  const [isLoading, setIsLoading] = useState(false);
  const [error, setError] = useState<string | null>(null);
  const [formMode, setFormMode] = useState<FormMode>(null);
  const [editingClassType, setEditingClassType] = useState<ClassTypeItem | null>(null);
  const [isSaving, setIsSaving] = useState(false);

  const fetchClassTypes = useCallback(async () => {
    setIsLoading(true);
    setError(null);
    try {
      const client = createApiClient({ token });
      const data = await client.get<GetClassTypesResponse>(
        `/api/gyms/${gymId}/configuration/class-types`
      );
      setClassTypes(data.classTypes ?? []);
    } catch (err) {
      const msg = err instanceof Error ? err.message : i18n.t('owner.settings.classTypes.failedLoad');
      setError(msg);
    } finally {
      setIsLoading(false);
    }
  }, [token, gymId]);

  useEffect(() => {
    fetchClassTypes();
  }, [fetchClassTypes]);

  const handleAddPress = useCallback(() => {
    setEditingClassType(null);
    setFormMode('add');
  }, []);

  const handleEditPress = useCallback((classType: ClassTypeItem) => {
    setEditingClassType(classType);
    setFormMode('edit');
  }, []);

  const handleDeletePress = useCallback(
    (classType: ClassTypeItem) => {
      // `showConfirm`, never `Alert.alert`: react-native-web's Alert is a literal
      // no-op (`static alert() {}`), so on web Delete silently did nothing.
      showConfirm(
        i18n.t('owner.settings.classTypes.deleteTitle'),
        i18n.t('owner.settings.classTypes.deleteMessage', { name: classType.name }),
        [
          { text: i18n.t('common.cancel'), style: 'cancel', onPress: () => {} },
          {
            text: i18n.t('owner.common.delete'),
            style: 'destructive',
            onPress: async () => {
              try {
                const client = createApiClient({ token });
                const body: ConfigureClassTypesDto = {
                  operation: 'delete',
                  classTypeId: classType.id,
                };
                await client.post<ConfigureClassTypesResponse>(
                  `/api/gyms/${gymId}/configuration/class-types`,
                  body as unknown as Record<string, unknown>
                );
                await fetchClassTypes();
              } catch (err) {
                const msg = err instanceof Error ? err.message : i18n.t('owner.settings.classTypes.failedDelete');
                showError(i18n.t('owner.common.error'), msg);
              }
            },
          },
        ]
      );
    },
    [token, gymId, fetchClassTypes]
  );

  const handleSave = useCallback(
    async (name: string, loggable: boolean, resultMetrics: ResultMetric) => {
      setIsSaving(true);
      try {
        const client = createApiClient({ token });
        let body: ConfigureClassTypesDto;
        if (formMode === 'add') {
          body = { operation: 'create', name, loggable, resultMetrics };
        } else {
          body = {
            operation: 'update',
            classTypeId: editingClassType?.id,
            name,
            loggable,
            resultMetrics,
          };
        }
        await client.post<ConfigureClassTypesResponse>(
          `/api/gyms/${gymId}/configuration/class-types`,
          body as unknown as Record<string, unknown>
        );
        setFormMode(null);
        setEditingClassType(null);
        await fetchClassTypes();
      } catch (err) {
        const msg = err instanceof Error ? err.message : i18n.t('owner.settings.classTypes.failedSave');
        showError(i18n.t('owner.common.error'), msg);
      } finally {
        setIsSaving(false);
      }
    },
    [token, gymId, formMode, editingClassType, fetchClassTypes]
  );

  const handleCancel = useCallback(() => {
    setFormMode(null);
    setEditingClassType(null);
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
        <TouchableOpacity style={styles.retryBtn} onPress={fetchClassTypes}>
          <Text size="body" tone="strong">{t('common.retry')}</Text>
        </TouchableOpacity>
      </View>
    );
  }

  if (formMode === 'add' || formMode === 'edit') {
    return (
      <ClassTypeForm
        mode={formMode}
        initialName={editingClassType?.name ?? ''}
        initialLoggable={editingClassType?.loggable ?? false}
        initialMetric={editingClassType?.resultMetrics ?? 'none'}
        isSaving={isSaving}
        onSave={handleSave}
        onCancel={handleCancel}
      />
    );
  }

  if (classTypes.length === 0) {
    return <EmptyClassTypes onAddPress={handleAddPress} />;
  }

  if (isMobile) {
    return (
      <ClassTypesCardList
        classTypes={classTypes}
        onEdit={handleEditPress}
        onDelete={handleDeletePress}
        onAddPress={handleAddPress}
      />
    );
  }

  return (
    <ClassTypesTable
      classTypes={classTypes}
      onEdit={handleEditPress}
      onDelete={handleDeletePress}
      onAddPress={handleAddPress}
    />
  );
}
