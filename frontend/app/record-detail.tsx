/*
 * ─── Clean Ink · Workout page ────────────────────────────────────────────────
 * One movement. A benchmark is the whiteboard plus your results; a lift is the
 * 1RM-to-10RM ladder, which is also where you log. Mutations refetch; nothing
 * is updated optimistically.
 */
import React, { useCallback, useEffect, useState } from 'react';
import { View } from 'react-native';
import { useLocalSearchParams, useRouter } from 'expo-router';
import { useTranslation } from 'react-i18next';
import { useAuth } from '@/hooks/useAuth';
import { useResponsiveLayout } from '@/hooks/useResponsiveLayout';
import { createApiClient } from '@/utils/api-client';
import { showConfirm } from '@/utils/alert';
import type { components } from '@/types/api.gen';
import { Ink, Status } from '@/constants/design';
import { Button, Text } from '@/components/cleanink';
import { ScreenShell } from '@/components/records/ScreenShell';
import { Whiteboard } from '@/components/records/Whiteboard';
import { LiftLadder } from '@/components/records/LiftLadder';
import { BenchmarkForm } from '@/components/records/BenchmarkForm';
import { TrendChart } from '@/components/records/TrendChart';
import { ResultHistory } from '@/components/records/ResultHistory';
import { LoadError, SkeletonRows } from '@/components/records/RecordsState';
import {
  SCALING_LABEL,
  bestBenchmark,
  bestLift,
  buildLadder,
  formatResult,
  type BodyResult,
  type HistoryRow,
} from '@/utils/personal-records';
import { styles } from '@/screen-styles/record-detail.styles';

type MovementHistory = components['schemas']['MovementHistoryResponseDto'];
type Body = Extract<BodyResult, { body: unknown }>['body'];

/** What is open for input: a ladder rung, a history row, or the benchmark log form. */
type Editor = { kind: 'rung'; reps: number } | { kind: 'row'; id: string } | { kind: 'log' } | null;

export default function RecordDetailScreen() {
  const { t } = useTranslation();
  const router = useRouter();
  const { token } = useAuth();
  const { isDesktop } = useResponsiveLayout();
  const { movementId } = useLocalSearchParams<{ movementId: string }>();

  const [data, setData] = useState<MovementHistory | null>(null);
  const [loading, setLoading] = useState(true);
  const [error, setError] = useState<string | null>(null);
  const [editor, setEditor] = useState<Editor>(null);
  const [saved, setSaved] = useState(false);
  const [actionError, setActionError] = useState<string | null>(null);

  const load = useCallback(async (showSkeleton = true) => {
    if (!token || !movementId) return;
    if (showSkeleton) setLoading(true);
    setError(null);
    try {
      setData(await createApiClient({ token }).get<MovementHistory>(`/api/athletes/me/records/movements/${movementId}/history`));
    } catch (err) {
      setError(err instanceof Error ? err.message : t('records.detail.couldNotLoad'));
    } finally {
      setLoading(false);
    }
  }, [token, movementId, t]);

  useEffect(() => { load(); }, [load]);

  const submit = async (body: Body, recordId?: string) => {
    const client = createApiClient({ token });
    if (recordId) {
      await client.patch(`/api/athletes/me/records/${recordId}`, body as Record<string, unknown>);
    } else {
      await client.post('/api/athletes/me/records', { movementId, ...body } as Record<string, unknown>);
    }
    await load(false);
    setEditor(null);
    setSaved(true);
  };

  const open = (next: Editor) => {
    setSaved(false);
    setActionError(null);
    setEditor(next);
  };

  const remove = (row: HistoryRow) => {
    showConfirm(t('records.detail.deleteTitle'), t('records.detail.deleteMessage'), [
      { text: t('common.cancel'), style: 'cancel', onPress: () => undefined },
      {
        text: t('records.delete'),
        style: 'destructive',
        onPress: async () => {
          try {
            setActionError(null);
            await createApiClient({ token }).delete(`/api/athletes/me/records/${row.id}`);
            if (editor?.kind === 'row' && editor.id === row.id) setEditor(null);
            setSaved(false);
            await load(false);
          } catch (err) {
            setActionError(err instanceof Error ? err.message : t('records.detail.deleteError'));
          }
        },
      },
    ]);
  };

  const shell = (title: string, children: React.ReactNode, maxWidth?: number) => (
    <ScreenShell title={title} onBack={() => router.back()} backLabel={t('records.backToRecords')} maxWidth={maxWidth}>
      {children}
    </ScreenShell>
  );

  if (loading) return shell('', <SkeletonRows />);
  if (error !== null || data === null) {
    return shell('', <LoadError testID="record-detail-error" message={error ?? t('records.detail.couldNotLoad')} onRetry={() => load()} />);
  }

  const { movement, history } = data;
  const isLift = movement.scoreType === 'load';
  const best = isLift ? bestLift(history) : bestBenchmark(movement.scoreType, history);
  const bestFigure = best
    ? `${formatResult(movement.scoreType, best)}${best.scaling ? ` ${SCALING_LABEL[best.scaling]}` : ''}`
    : null;
  const bestText = bestFigure === null ? null : t('records.detail.best', { figure: bestFigure });
  const editingId = editor?.kind === 'row' ? editor.id : null;

  const feedback = (
    <>
      {saved && <Text testID="record-saved" size="meta" tone={Ink.muted}>{t('records.detail.saved')}</Text>}
      {actionError !== null && <Text testID="record-action-error" size="meta" tone={Status.danger}>{actionError}</Text>}
    </>
  );

  const historyList = (
    <View style={styles.section}>
      <Text size="title" weight="bold" tracking="snug">{t('records.detail.history')}</Text>
      <ResultHistory
        movement={movement}
        rows={history}
        editingId={editingId}
        onEdit={(row) => open({ kind: 'row', id: row.id })}
        onCancelEdit={() => setEditor(null)}
        onSubmitEdit={(id, body) => submit(body, id)}
        onDelete={remove}
      />
    </View>
  );

  if (isLift) {
    return shell(
      movement.name,
      <View testID="lift-page" style={styles.stack}>
        <Text testID="record-best" size="body" tone={Ink.muted}>{bestText ?? t('records.detail.firstLift')}</Text>
        <TrendChart scoreType={movement.scoreType} rows={history} />
        <LiftLadder
          rungs={buildLadder(history)}
          openReps={editor?.kind === 'rung' ? editor.reps : null}
          onOpen={(reps) => open({ kind: 'rung', reps })}
          onClose={() => setEditor(null)}
          onSubmit={(_reps, body) => submit(body)}
        />
        {feedback}
        {historyList}
      </View>,
      640,
    );
  }

  const formOpen = isDesktop ? editingId === null : editor?.kind === 'log';
  const results = (
    <View testID="results" style={styles.results}>
      <View style={styles.resultsHead}>
        <Text size="title" weight="bold" tracking="snug">{t('records.detail.yourResults')}</Text>
        <Text testID="record-best" size="meta" tone={Ink.muted}>{bestText ?? t('records.detail.nothingLogged')}</Text>
      </View>
      <TrendChart scoreType={movement.scoreType} rows={history} />
      {formOpen ? (
        <BenchmarkForm
          movement={movement}
          onSubmit={(body) => submit(body)}
          onCancel={isDesktop ? undefined : () => setEditor(null)}
        />
      ) : (
        editingId === null && <Button testID="record-open-form" icon="add" label={t('records.detail.logResult')} onPress={() => open({ kind: 'log' })} />
      )}
      {feedback}
      {historyList}
    </View>
  );

  if (isDesktop) {
    return shell(
      movement.name,
      <View style={styles.columns}>
        <View style={styles.column}><Whiteboard description={movement.description} large best={bestFigure} /></View>
        <View style={styles.column}>{results}</View>
      </View>,
      1120,
    );
  }
  return shell(movement.name, <View style={styles.stack}><Whiteboard description={movement.description} best={bestFigure} />{results}</View>);
}
