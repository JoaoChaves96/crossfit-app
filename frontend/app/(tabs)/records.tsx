/*
 * ─── Clean Ink · Records (the logbook) ───────────────────────────────────────
 * A chronological feed of every result the athlete logged, newest first,
 * grouped under hairline date headings. The one crimson is "Log a result".
 */
import React, { useCallback, useEffect, useState } from 'react';
import { Pressable, View } from 'react-native';
import { useFocusEffect, useRouter } from 'expo-router';
import { useTranslation } from 'react-i18next';
import { useAuth } from '@/hooks/useAuth';
import { createApiClient } from '@/utils/api-client';
import type { components } from '@/types/api.gen';
import { Ink, Status } from '@/constants/design';
import { RecordsRoute } from '@/constants/records-routes';
import { NotificationBell } from '@/components/NotificationBell';
import { NavButton } from '@/components/NavButton';
import { Button, FilterChips, Icon, Text } from '@/components/cleanink';
import { ScreenShell } from '@/components/records/ScreenShell';
import { FeedEntry } from '@/components/records/FeedEntry';
import { EmptyLogbook } from '@/components/records/EmptyLogbook';
import { LoadError, SkeletonRows } from '@/components/records/RecordsState';
import { groupFeed, type Category } from '@/utils/personal-records';
import { styles } from '@/screen-styles/records.styles';

type FeedResponse = components['schemas']['FeedResponseDto'];
type FeedItem = components['schemas']['FeedItemDto'];
type Movement = components['schemas']['MovementDto'];
type ListMovementsResponse = components['schemas']['ListMovementsResponseDto'];

const PAGE_SIZE = 20;
const FILTERS: Record<string, Category | undefined> = {
  All: undefined,
  Lifts: 'weightlifting',
  Girls: 'girls',
  Heroes: 'heroes',
};

export default function RecordsScreen() {
  const { t } = useTranslation();
  const router = useRouter();
  const { token } = useAuth();

  const [filter, setFilter] = useState('All');
  const [items, setItems] = useState<FeedItem[]>([]);
  const [nextBefore, setNextBefore] = useState<string | null>(null);
  const [loading, setLoading] = useState(true);
  const [loadingMore, setLoadingMore] = useState(false);
  const [error, setError] = useState<string | null>(null);
  const [moreError, setMoreError] = useState(false);
  const [catalogue, setCatalogue] = useState<Movement[]>([]);

  const category = FILTERS[filter];
  const filterLabels: Record<string, string> = {
    All: t('tabs.records.filterAll'),
    Lifts: t('tabs.records.filterLifts'),
    Girls: t('tabs.records.filterGirls'),
    Heroes: t('tabs.records.filterHeroes'),
  };

  const fetchPage = useCallback(
    async (before: string | null) => {
      const params = new URLSearchParams({ limit: String(PAGE_SIZE) });
      if (category) params.set('category', category);
      if (before) params.set('before', before);
      return createApiClient({ token }).get<FeedResponse>(`/api/athletes/me/records/feed?${params}`);
    },
    [token, category],
  );

  const load = useCallback(async () => {
    if (!token) return;
    setLoading(true);
    setError(null);
    setMoreError(false);
    try {
      const page = await fetchPage(null);
      setItems(page.items);
      setNextBefore(page.nextBefore);
    } catch (err) {
      setError(err instanceof Error ? err.message : t('tabs.records.couldNotLoad'));
    } finally {
      setLoading(false);
    }
  }, [token, fetchPage, t]);

  useFocusEffect(useCallback(() => { load(); }, [load]));

  const loadMore = async () => {
    if (!nextBefore) return;
    setLoadingMore(true);
    setMoreError(false);
    try {
      const page = await fetchPage(nextBefore);
      setItems((prev) => [...prev, ...page.items]);
      setNextBefore(page.nextBefore);
    } catch {
      setMoreError(true);
    } finally {
      setLoadingMore(false);
    }
  };

  const isEmptyBook = !loading && error === null && items.length === 0 && category === undefined;

  useEffect(() => {
    if (!isEmptyBook || !token) return;
    createApiClient({ token })
      .get<ListMovementsResponse>('/api/athletes/me/records/movements')
      .then((r) => setCatalogue(r.movements))
      .catch(() => setCatalogue([]));
  }, [isEmptyBook, token]);

  const openMovement = (movementId: string) =>
    router.push({ pathname: RecordsRoute.detail, params: { movementId } } as never);

  let body: React.ReactNode;
  if (loading) {
    body = <SkeletonRows />;
  } else if (error !== null) {
    body = <LoadError message={error} onRetry={load} />;
  } else if (isEmptyBook) {
    body = <EmptyLogbook catalogue={catalogue} onOpen={(m) => openMovement(m.id)} />;
  } else if (items.length === 0) {
    body = <Text testID="records-filter-empty" size="body" tone={Ink.muted}>{t('tabs.records.filterEmpty', { filter: filterLabels[filter] ?? filter })}</Text>;
  } else {
    body = (
      <View testID="records-feed" style={styles.groups}>
        {groupFeed(items).map((group) => (
          <View key={group.heading} style={styles.group}>
            <Text size="meta" weight="semibold" tone={Ink.muted}>{group.heading}</Text>
            <View style={styles.list}>
              {group.items.map((item, i) => (
                <FeedEntry key={item.recordId} item={item} divider={i > 0} onPress={(it) => openMovement(it.movementId)} />
              ))}
            </View>
          </View>
        ))}
        {nextBefore !== null && (
          <View style={styles.moreError}>
            {moreError && <Text testID="records-more-error" size="meta" tone={Status.danger}>{t('tabs.records.couldNotLoadMore')}</Text>}
            <View style={styles.more}>
              <Button testID="records-load-more" variant="quiet" label={t('tabs.records.loadMore')} loading={loadingMore} onPress={loadMore} />
            </View>
          </View>
        )}
      </View>
    );
  }

  return (
    <ScreenShell
      title={t('tabs.records.title')}
      headerLeft={<NavButton activeItem="records" />}
      headerRight={<NotificationBell />}
      action={
        <Button
          testID="records-log"
          icon="add"
          label={t('tabs.records.logResult')}
          onPress={() => router.push({ pathname: RecordsRoute.movements, params: { mode: 'pick' } } as never)}
        />
      }
    >
      <FilterChips options={Object.keys(FILTERS)} active={filter} onChange={setFilter} testIDPrefix="records-chip" labels={filterLabels} />
      {body}
      {!loading && error === null && (
        <Pressable
          testID="records-browse"
          accessibilityRole="link"
          onPress={() => router.push(RecordsRoute.movements as never)}
          style={styles.quietRow}
        >
          <Text size="body" weight="semibold" tone={Ink.muted}>{t('tabs.records.browse')}</Text>
          <Icon name="chevronForward" size={16} tone={Ink.faint} />
        </Pressable>
      )}
    </ScreenShell>
  );
}
