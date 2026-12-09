import { useCallback, useRef, useState } from 'react';
import i18n from '@/i18n';
import { createApiClient } from '@/utils/api-client';
import { components } from '@/types/api.gen';

export type PaymentMethod = components['schemas']['MarkPaidRequestDto']['method'];

export const PAYMENT_METHODS: PaymentMethod[] = ['cash', 'mbway', 'revolut', 'transfer', 'other'];

const DATE_SHAPE = /^\d{4}-\d{2}-\d{2}$/;

// Remembered for the rest of the session so an owner entering a run of cash
// payments does not re-pick the method each time. MB WAY is the first-ever default.
let lastMethod: PaymentMethod = 'mbway';

// randomUUID exists on web and recent runtimes; the fallback covers native
// engines without it. The key only de-duplicates retries, so Math.random is enough.
function newKey(): string {
  const c = globalThis.crypto as { randomUUID?: () => string } | undefined;
  if (c?.randomUUID) return c.randomUUID();
  return 'xxxxxxxx-xxxx-4xxx-yxxx-xxxxxxxxxxxx'.replace(/[xy]/g, (ch) => {
    const r = Math.floor(Math.random() * 16);
    return (ch === 'x' ? r : (r & 0x3) | 0x8).toString(16);
  });
}

function todayLocal(): string {
  const d = new Date();
  const pad = (n: number) => String(n).padStart(2, '0');
  return `${d.getFullYear()}-${pad(d.getMonth() + 1)}-${pad(d.getDate())}`;
}

interface Options {
  token: string | null;
  gymId: string | null;
  onDone: () => void;
}

export function useMarkPaid({ token, gymId, onDone }: Options) {
  const [method, setMethodState] = useState<PaymentMethod>(lastMethod);
  const [date, setDate] = useState(todayLocal);
  const [submitting, setSubmitting] = useState(false);
  const [error, setError] = useState<string | null>(null);
  const [saved, setSaved] = useState(false);
  // One key per attempt: kept after a failure so a retry of the same request
  // is idempotent, replaced as soon as what is being submitted changes.
  const attempt = useRef<{ signature: string; key: string } | null>(null);

  const setMethod = useCallback((next: PaymentMethod) => {
    lastMethod = next;
    setMethodState(next);
  }, []);

  const submit = useCallback(
    async (path: string, extra: Record<string, unknown>) => {
      if (!token || !gymId) return false;
      setSaved(false);
      if (!DATE_SHAPE.test(date)) {
        setError(i18n.t('owner.members.panel.dateFormat'));
        return false;
      }
      if (date > todayLocal()) {
        setError(i18n.t('owner.members.pay.dateFuture'));
        return false;
      }
      const paidAt = date === todayLocal() ? undefined : `${date}T00:00:00.000Z`;
      const signature = JSON.stringify([path, extra, method, paidAt]);
      if (attempt.current?.signature !== signature) attempt.current = { signature, key: newKey() };

      setError(null);
      setSubmitting(true);
      try {
        await createApiClient({ token }).post(`/api/gyms/${gymId}${path}`, {
          ...extra,
          method,
          ...(paidAt ? { paidAt } : {}),
          idempotencyKey: attempt.current.key,
        });
        attempt.current = null;
        setSaved(true);
        onDone();
        return true;
      } catch (err) {
        setError(err instanceof Error && err.message ? err.message : i18n.t('owner.members.pay.failed'));
        return false;
      } finally {
        setSubmitting(false);
      }
    },
    [token, gymId, date, method, onDone],
  );

  const markOne = useCallback(
    (membershipId: string) => submit(`/members/${membershipId}/payments`, {}),
    [submit],
  );
  const markMany = useCallback(
    (membershipIds: string[]) => submit('/payments/batch', { membershipIds }),
    [submit],
  );

  return { method, setMethod, date, setDate, submitting, error, saved, markOne, markMany };
}
