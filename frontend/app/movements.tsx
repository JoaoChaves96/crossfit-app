/*
 * ─── Clean Ink · Movements ───────────────────────────────────────────────────
 * Every movement grouped by category with your last result. In pick mode
 * (from "Log a result") it also floats the most-logged movements to the top.
 */
import React, { useCallback, useEffect, useMemo, useState } from 'react';
import { Pressable, TextInput, View } from 'react-native';
import { useLocalSearchParams, useRouter } from 'expo-router';
import { useTranslation } from 'react-i18next';
import { useAuth } from '@/hooks/useAuth';
import { createApiClient } from '@/utils/api-client';
import type { components } from '@/types/api.gen';
import { Ink } from '@/constants/design';
import { RecordsRoute } from '@/constants/records-routes';
import { Icon, Text } from '@/components/cleanink';
import { ScreenShell } from '@/components/records/ScreenShell';
import { LoadError, SkeletonRows } from '@/components/records/RecordsState';
import { TABULAR } from '@/components/records/figures';
import {
  CATEGORY_ORDER,
  SCALING_LABEL,
  categoryLabel,
  formatResult,
  type Movement,
} from '@/utils/personal-records';
import { styles } from '@/screen-styles/movements.styles';

type PersonalRecord = components['schemas']['PersonalRecordDto'];
type ListMovementsResponse = components['schemas']['ListMovementsResponseDto'];
type ListRecordsResponse = components['schemas']['ListPersonalRecordsResponseDto'];
type FeedResponse = components['schemas']['FeedResponseDto'];

const MOST_LOGGED_COUNT = 5;
const FEED_LIMIT = 100;

function MovementRow({ movement, record, divider, testID, onPress }: {
  testID: string;
  movement: Movement;
  record: PersonalRecord | undefined;
  divider: boolean;
  onPress: () => void;
}) {
  const best = record?.bestResult;
  const last = best ? formatResult(movement.scoreType, best) : null;
  return (
    <Pressable
      testID={testID}
      accessibilityRole="button"
      onPress={onPress}
      style={[styles.row, divider && styles.divider]}
    >
      <Text size="body" weight="semibold" style={styles.name}>{movement.name}</Text>
      {last !== null && (
        <View style={styles.last}>
          <Text size="body" weight="semibold" style={TABULAR}>{last}</Text>
          {best?.scaling ? <Text size="label" tone={Ink.muted}>{SCALING_LABEL[best.scaling]}</Text> : null}
        </View>
      )}
      <Icon name="chevronForward" size={16} tone={Ink.faint} />
    </Pressable>
  );
}

export default function MovementsScreen() {
  const { t } = useTranslation();
  const router = useRouter();
  const { token } = useAuth();
  const { mode } = useLocalSearchParams<{ mode?: string }>();
  const picking = mode === 'pick';

  const [movements, setMovements] = useState<Movement[]>([]);
  const [records, setRecords] = useState<PersonalRecord[]>([]);
  const [counts, setCounts] = useState<Map<string, number>>(new Map());
  const [query, setQuery] = useState('');
  const [searchFocused, setSearchFocused] = useState(false);
  const [loading, setLoading] = useState(true);
  const [error, setError] = useState<string | null>(null);

  const load = useCallback(async () => {
    if (!token) return;
    setLoading(true);
    setError(null);
    try {
      const client = createApiClient({ token });
      const [m, r, feed] = await Promise.all([
        client.get<ListMovementsResponse>('/api/athletes/me/records/movements'),
        client.get<ListRecordsResponse>('/api/athletes/me/records'),
        picking
          ? client.get<FeedResponse>(`/api/athletes/me/records/feed?limit=${FEED_LIMIT}`)
          : Promise.resolve(null),
      ]);
      const tally = new Map<string, number>();
      feed?.items.forEach((i) => tally.set(i.movementId, (tally.get(i.movementId) ?? 0) + 1));
      setMovements(m.movements);
      setRecords(r.records);
      setCounts(tally);
    } catch (err) {
      setError(err instanceof Error ? err.message : t('records.movements.couldNotLoad'));
    } finally {
      setLoading(false);
    }
  }, [token, picking, t]);

  useEffect(() => { load(); }, [load]);

  const byMovement = useMemo(() => new Map(records.map((r) => [r.movementId, r])), [records]);
  const open = (m: Movement) => router.push({ pathname: RecordsRoute.detail, params: { movementId: m.id } } as never);

  const q = query.trim().toLowerCase();
  const matches = movements.filter((m) => q === '' || m.name.toLowerCase().includes(q));
  const mostLogged =
    picking && q === ''
      ? [...movements]
          .filter((m) => (counts.get(m.id) ?? 0) > 0)
          .sort((a, b) => (counts.get(b.id) ?? 0) - (counts.get(a.id) ?? 0) || a.name.localeCompare(b.name))
          .slice(0, MOST_LOGGED_COUNT)
      : [];
  const sections = [
    ...(mostLogged.length > 0 ? [{ key: 'most', heading: t('records.movements.mostLogged'), list: mostLogged }] : []),
    ...CATEGORY_ORDER.map((c) => ({
      key: c,
      heading: categoryLabel(c),
      list: matches.filter((m) => m.category === c),
    })).filter((s) => s.list.length > 0),
  ];

  let body: React.ReactNode;
  if (loading) body = <SkeletonRows />;
  else if (error !== null) body = <LoadError message={error} onRetry={load} />;
  else if (sections.length === 0) body = <Text testID="movements-none" size="body" tone={Ink.muted}>{t('records.movements.noMatch', { query: query.trim() })}</Text>;
  else {
    body = (
      <View testID="movements-list" style={styles.groups}>
        {sections.map((s) => (
          <View key={s.key} style={styles.group}>
            <Text size="meta" weight="semibold" tone={Ink.muted}>{s.heading}</Text>
            <View style={styles.list}>
              {s.list.map((m, i) => (
                <MovementRow key={m.id} testID={`${s.key === 'most' ? 'most' : 'movement'}-row-${m.id}`} movement={m} record={byMovement.get(m.id)} divider={i > 0} onPress={() => open(m)} />
              ))}
            </View>
          </View>
        ))}
      </View>
    );
  }

  return (
    <ScreenShell title={picking ? t('records.movements.pickTitle') : t('records.movements.allTitle')} onBack={() => router.back()} backLabel={t('records.backToRecords')}>
      <TextInput
        testID="movements-search"
        style={[styles.search, searchFocused && styles.searchFocused]}
        onFocus={() => setSearchFocused(true)}
        onBlur={() => setSearchFocused(false)}
        value={query}
        onChangeText={setQuery}
        placeholder={t('records.movements.searchPlaceholder')}
        placeholderTextColor={Ink.faint}
        autoFocus={picking}
        autoCorrect={false}
      />
      {body}
    </ScreenShell>
  );
}
