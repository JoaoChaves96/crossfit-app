import React from 'react';
import { TextInput, View } from 'react-native';
import { useTranslation } from 'react-i18next';
import { Button, SelectField, Text } from '@/components/cleanink';
import { Ink, Status } from '@/constants/design';
import { PAYMENT_METHODS, PaymentMethod } from '@/hooks/useMarkPaid';
import { styles } from './MarkPaidBar.styles';

interface MarkPaidBarProps {
  selectedCount: number;
  method: PaymentMethod;
  onMethod: (method: PaymentMethod) => void;
  date: string;
  onDate: (date: string) => void;
  submitting: boolean;
  error: string | null;
  saved: boolean;
  onSubmit: () => void;
}

/** Method, date and the batch action. The primary button is the view's one accent. */
export function MarkPaidBar({
  selectedCount,
  method,
  onMethod,
  date,
  onDate,
  submitting,
  error,
  saved,
  onSubmit,
}: MarkPaidBarProps) {
  const { t } = useTranslation();
  return (
    <View style={styles.bar} testID="mark-paid-bar">
      <View style={styles.controls}>
        <SelectField
          label={t('owner.members.pay.method')}
          testID="mark-paid-method"
          style={styles.method}
          items={PAYMENT_METHODS.map((id) => ({
            id,
            label: t(`owner.members.pay.methods.${id}`),
            testID: `mark-paid-method-${id}`,
          }))}
          selectedId={method}
          onSelect={(id) => onMethod(id as PaymentMethod)}
          fetchState={{ status: 'success', data: null }}
        />
        <View style={styles.dateField}>
          <Text size="label" weight="semibold" tone="faint" upper>{t('owner.members.pay.date')}</Text>
          <TextInput
            testID="mark-paid-date"
            style={styles.dateInput}
            placeholder={t('owner.members.panel.datePlaceholder')}
            placeholderTextColor={Ink.faint}
            value={date}
            onChangeText={onDate}
            editable={!submitting}
            autoCorrect={false}
          />
        </View>
        <View style={styles.action}>
          <Text size="meta" tone="muted">{t('owner.members.pay.selected', { n: selectedCount })}</Text>
          {selectedCount > 0 && (
            <Button
              testID="mark-paid-submit"
              label={t('owner.members.pay.markN', { n: selectedCount })}
              loading={submitting}
              onPress={onSubmit}
            />
          )}
        </View>
      </View>
      {error ? (
        <Text size="meta" tone={Status.danger}>{error}</Text>
      ) : saved ? (
        <Text size="meta" tone="muted">{t('owner.members.pay.saved')}</Text>
      ) : null}
    </View>
  );
}
