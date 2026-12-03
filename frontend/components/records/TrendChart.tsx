import React, { useState } from 'react';
import { View } from 'react-native';
import { useTranslation } from 'react-i18next';
import Svg, { Circle, Line as SvgLine, Polyline } from 'react-native-svg';
import { Ground, Ink, Line } from '@/constants/design';
import { SegmentedToggle, Text } from '@/components/cleanink';
import {
  TREND_RANGES,
  relativeDate,
  trendPoints,
  type HistoryRow,
  type Movement,
  type TrendRange,
} from '@/utils/personal-records';
import { TABULAR } from './figures';
import { CHART_HEIGHT, styles } from './TrendChart.styles';

const PAD = 10;
const FALLBACK_WIDTH = 280;

/** Estimated 1RM (lifts) or score (benchmarks) over time; up always means better. */
export function TrendChart({ scoreType, rows }: { scoreType: Movement['scoreType']; rows: HistoryRow[] }) {
  const { t } = useTranslation();
  const [range, setRange] = useState<TrendRange>('All');
  const [width, setWidth] = useState(FALLBACK_WIDTH);
  const [selected, setSelected] = useState<string | null>(null);

  const points = trendPoints(scoreType, rows, range);
  const scored = trendPoints(scoreType, rows, 'All');
  const chips = (
    <SegmentedToggle
      testIDPrefix="trend-range"
      value={range}
      onChange={(r) => { setRange(r); setSelected(null); }}
      options={TREND_RANGES.map((r) => ({ value: r, label: t(`records.trend.range${r}`) }))}
    />
  );

  if (scored.length < 2 || points.length < 2) {
    return (
      <View testID="trend" style={styles.wrap}>
        {scored.length >= 2 && chips}
        <Text testID="trend-empty" size="meta" tone={Ink.muted} style={styles.empty}>
          {scored.length < 2 ? t('records.trend.needMore') : t('records.trend.notEnough')}
        </Text>
      </View>
    );
  }

  const ats = points.map((p) => p.at);
  const vals = points.map((p) => p.value);
  const [minAt, maxAt, minV, maxV] = [Math.min(...ats), Math.max(...ats), Math.min(...vals), Math.max(...vals)];
  const x = (at: number) => (maxAt === minAt ? width / 2 : PAD + ((at - minAt) / (maxAt - minAt)) * (width - 2 * PAD));
  const y = (v: number) => (maxV === minV ? CHART_HEIGHT / 2 : CHART_HEIGHT - PAD - ((v - minV) / (maxV - minV)) * (CHART_HEIGHT - 2 * PAD));
  const top = points.find((p) => p.value === maxV)!;
  const bottom = points.find((p) => p.value === minV)!;
  const sel = points.find((p) => p.id === selected);
  const date = (at: number) => relativeDate(new Date(at).toISOString());

  return (
    <View testID="trend" style={styles.wrap}>
      {chips}
      <View style={styles.card}>
        <Text testID="trend-readout" size="meta" tone={Ink.muted} style={[styles.readout, TABULAR]}>
          {sel ? `${date(sel.at)} · ${sel.label}` : ''}
        </Text>
        <View style={styles.plot}>
          <View style={styles.yLabels}>
            <Text testID="trend-y-max" size="meta" tone={Ink.faint} style={TABULAR}>{top.label}</Text>
            <Text testID="trend-y-min" size="meta" tone={Ink.faint} style={TABULAR}>{bottom.label}</Text>
          </View>
          <View testID="trend-chart" style={styles.svgBox} onLayout={(e) => setWidth(e.nativeEvent.layout.width)}>
            <Svg width={width} height={CHART_HEIGHT}>
              <SvgLine x1={0} y1={CHART_HEIGHT - 1} x2={width} y2={CHART_HEIGHT - 1} stroke={Line.hairline} strokeWidth={1} />
              <Polyline
                points={points.map((p) => `${x(p.at)},${y(p.value)}`).join(' ')}
                fill="none"
                stroke={Ink.strong}
                strokeWidth={1.5}
              />
              {points.map((p) => (
                <React.Fragment key={p.id}>
                  <Circle
                    cx={x(p.at)}
                    cy={y(p.value)}
                    r={4}
                    fill={p.scaling === 'scaled' ? Ground.surface : Ink.strong}
                    stroke={Ink.strong}
                    strokeWidth={1.5}
                  />
                  {/* The PR is ringed, not crimson: the page already has an accent (its primary button). */}
                  {p.isPr && <Circle cx={x(p.at)} cy={y(p.value)} r={8} fill="none" stroke={Ink.strong} strokeWidth={1.5} />}
                </React.Fragment>
              ))}
              {points.map((p) => (
                <Circle
                  key={`hit-${p.id}`}
                  testID={`trend-point-${p.id}`}
                  cx={x(p.at)}
                  cy={y(p.value)}
                  r={14}
                  fill="transparent"
                  onPress={() => setSelected(p.id)}
                />
              ))}
            </Svg>
          </View>
        </View>
        <View style={styles.xLabels}>
          <Text size="meta" tone={Ink.faint}>{date(minAt)}</Text>
          <Text size="meta" tone={Ink.faint}>{date(maxAt)}</Text>
        </View>
      </View>
    </View>
  );
}
