import React, { useEffect, useState } from 'react';
import { ActivityIndicator, Pressable, ScrollView, View } from 'react-native';
import { useTranslation } from 'react-i18next';
import { Icon, Text } from '@/components/cleanink';
import { Ink, Status } from '@/constants/design';
import { useAuth } from '@/hooks/useAuth';
import { useGym } from '@/hooks/useGym';
import { createApiClient } from '@/utils/api-client';
import { formatDate } from '@/utils/format-date';
import { formatMoney } from '@/utils/format-money';
import type { components } from '@/types/api.gen';
import { formatPaidDate } from './paymentFormat';
import { styles } from './PaymentsMonth.styles';

type MonthResponse = components['schemas']['GymPaymentsMonthResponseDto'];

const pad2 = (n: number) => String(n).padStart(2, '0');

// shortcut: the app does not know the gym timezone, so "this month" is the device's month; add it to the gym payload to fix.
function currentMonth(): string {
  const now = new Date();
  return `${now.getFullYear()}-${pad2(now.getMonth() + 1)}`;
}

function shiftMonth(month: string, delta: number): string {
  const [y, m] = month.split('-').map(Number);
  const d = new Date(Date.UTC(y, m - 1 + delta, 1));
  return `${d.getUTCFullYear()}-${pad2(d.getUTCMonth() + 1)}`;
}

function monthLabel(month: string): string {
  const [y, m] = month.split('-').map(Number);
  return formatDate(new Date(Date.UTC(y, m - 1, 1)), { month: 'long', year: 'numeric', timeZone: 'UTC' }, 'en-US');
}

/** Month stepper, the month total (voided excluded by the backend) and that month's payments. */
export function PaymentsMonth() {
  const { t } = useTranslation();
  const { token } = useAuth();
  const { currentGymId } = useGym();
  const [month, setMonth] = useState(currentMonth);
  const [data, setData] = useState<MonthResponse | null>(null);
  const [loading, setLoading] = useState(false);
  const [error, setError] = useState<string | null>(null);

  useEffect(() => {
    if (!token || !currentGymId) return;
    let cancelled = false;
    setLoading(true);
    setError(null);
    createApiClient({ token })
      .get<MonthResponse>(`/api/gyms/${currentGymId}/payments?month=${month}`)
      .then((res) => !cancelled && setData(res))
      .catch(() => !cancelled && setError(t('owner.members.payments.loadFailed')))
      .finally(() => !cancelled && setLoading(false));
    return () => {
      cancelled = true;
    };
  }, [token, currentGymId, month, t]);

  const atCurrent = month >= currentMonth();

  return (
    <View style={styles.root} testID="payments-month">
      <View style={styles.stepper}>
        <Pressable
          testID="payments-month-prev"
          accessibilityLabel={t('owner.members.payments.previousMonth')}
          style={styles.step}
          onPress={() => setMonth((m) => shiftMonth(m, -1))}>
          <Icon name="back" size={20} tone="strong" />
        </Pressable>
        <Text size="body" weight="semibold" style={styles.monthLabel} testID="payments-month-label">
          {monthLabel(month)}
        </Text>
        <Pressable
          testID="payments-month-next"
          accessibilityLabel={t('owner.members.payments.nextMonth')}
          disabled={atCurrent}
          style={styles.step}
          onPress={() => setMonth((m) => shiftMonth(m, 1))}>
          <Icon name="chevronForward" size={20} tone={atCurrent ? Ink.faint : 'strong'} />
        </Pressable>
      </View>

      {loading ? (
        <ActivityIndicator size="large" color={Ink.strong} />
      ) : error ? (
        <Text size="body" tone={Status.danger}>{error}</Text>
      ) : data ? (
        <>
          <View>
            <Text size="label" weight="semibold" tone="faint" upper>{t('owner.members.payments.total')}</Text>
            <Text size="title" weight="bold" testID="payments-month-total">{formatMoney(data.totalCents)}</Text>
          </View>
          {data.payments.length === 0 ? (
            <Text size="body" tone="muted" testID="payments-month-empty">{t('owner.members.payments.monthEmpty')}</Text>
          ) : (
            <ScrollView style={styles.card} showsVerticalScrollIndicator={false}>
              {data.payments.map((p, i) => {
                const voided = p.voidedAt !== null;
                return (
                  <View key={p.id} style={[styles.row, i === 0 && styles.first]} testID={`payments-month-row-${p.id}`}>
                    <View style={styles.info}>
                      <Text size="body" weight="semibold" tone={voided ? 'faint' : 'strong'} style={voided ? styles.struck : undefined}>
                        {p.memberName}
                      </Text>
                      <Text size="meta" tone="muted" style={voided ? styles.struck : undefined}>
                        {`${p.planName ?? '—'} · ${t(`owner.members.pay.methods.${p.method}`)} · ${formatPaidDate(p.paidAt)}`}
                      </Text>
                    </View>
                    <Text size="body" weight="semibold" tone={voided ? 'faint' : 'strong'} style={voided ? styles.struck : undefined}>
                      {formatMoney(p.amountCents)}
                    </Text>
                  </View>
                );
              })}
            </ScrollView>
          )}
        </>
      ) : null}
    </View>
  );
}
