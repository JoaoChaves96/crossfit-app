import React, { useCallback, useEffect, useState } from 'react';
import { View } from 'react-native';
import { useTranslation } from 'react-i18next';
import { Button, Text } from '@/components/cleanink';
import { Status } from '@/constants/design';
import { useAuth } from '@/hooks/useAuth';
import { useGym } from '@/hooks/useGym';
import { createApiClient } from '@/utils/api-client';
import { showConfirm } from '@/utils/alert';
import { formatMoney } from '@/utils/format-money';
import type { components } from '@/types/api.gen';
import { formatCoverageDate, formatPaidDate } from './paymentFormat';
import { styles } from './PaymentHistory.styles';

type Payment = components['schemas']['MembershipPaymentItemDto'];

const CONFLICT = 409;

interface PaymentHistoryProps {
  membershipId: string;
  /** Called after a void so the member list refreshes (coverage may have moved back). */
  onChanged: () => void;
}

/** One member's payments, newest first. Void is a quiet per-row action; voided rows are struck through. */
export function PaymentHistory({ membershipId, onChanged }: PaymentHistoryProps) {
  const { t } = useTranslation();
  const { token } = useAuth();
  const { currentGymId } = useGym();
  const [payments, setPayments] = useState<Payment[] | null>(null);
  const [error, setError] = useState<string | null>(null);
  const [busyId, setBusyId] = useState<string | null>(null);

  const load = useCallback(async () => {
    if (!token || !currentGymId) return;
    try {
      const data = await createApiClient({ token }).get<Payment[]>(
        `/api/gyms/${currentGymId}/members/${membershipId}/payments`,
      );
      setPayments(data);
    } catch {
      setError(t('owner.members.payments.loadFailed'));
    }
  }, [token, currentGymId, membershipId, t]);

  useEffect(() => {
    load();
  }, [load]);

  const doVoid = async (paymentId: string) => {
    if (!token || !currentGymId) return;
    setError(null);
    setBusyId(paymentId);
    try {
      await createApiClient({ token }).post(`/api/gyms/${currentGymId}/payments/${paymentId}/void`, {});
      await load();
      onChanged();
    } catch (err) {
      const status = (err as { status?: number }).status;
      setError(
        status === CONFLICT ? t('owner.members.payments.conflict') : t('owner.members.payments.voidFailed'),
      );
    } finally {
      setBusyId(null);
    }
  };

  const confirmVoid = (paymentId: string) =>
    showConfirm(t('owner.members.payments.confirmTitle'), t('owner.members.payments.confirmBody'), [
      { text: t('common.cancel'), style: 'cancel', onPress: () => {} },
      { text: t('owner.members.payments.void'), style: 'destructive', onPress: () => doVoid(paymentId) },
    ]);

  return (
    <View style={styles.root} testID="payment-history">
      <Text size="label" weight="semibold" tone="faint" upper>{t('owner.members.payments.title')}</Text>
      {payments && payments.length === 0 && (
        <Text size="meta" tone="muted">{t('owner.members.payments.empty')}</Text>
      )}
      {(payments ?? []).map((p) => {
        const voided = p.voidedAt !== null;
        const tone = voided ? 'faint' : 'strong';
        return (
          <View key={p.id} style={styles.row} testID={`payment-row-${p.id}`}>
            <View style={styles.info}>
              <Text size="body" weight="semibold" tone={tone} style={voided ? styles.struck : undefined}>
                {`${formatMoney(p.amountCents)} · ${t(`owner.members.pay.methods.${p.method}`)}`}
              </Text>
              <Text size="meta" tone="muted" style={voided ? styles.struck : undefined}>
                {formatPaidDate(p.paidAt)}
                {p.periodEnd ? ` · ${t('owner.members.payments.coversUntil', { date: formatCoverageDate(p.periodEnd) })}` : ''}
              </Text>
            </View>
            {voided ? (
              <Text size="meta" tone="faint">{t('owner.members.payments.voided')}</Text>
            ) : (
              <Button
                testID={`payment-void-${p.id}`}
                label={t('owner.members.payments.void')}
                variant="quiet"
                loading={busyId === p.id}
                disabled={busyId !== null}
                onPress={() => confirmVoid(p.id)}
              />
            )}
          </View>
        );
      })}
      {error && (
        <Text size="meta" tone={Status.danger} testID="payment-history-error">{error}</Text>
      )}
    </View>
  );
}
