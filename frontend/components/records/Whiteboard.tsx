import React from 'react';
import { View } from 'react-native';
import { useTranslation } from 'react-i18next';
import { Ink } from '@/constants/design';
import { Text } from '@/components/cleanink';
import { parseWorkout } from '@/utils/personal-records';
import { TABULAR } from './figures';
import { styles } from './Whiteboard.styles';

/** The workout as written on a gym whiteboard: the format on top, one movement per line, loads set apart. */
export function Whiteboard({
  description,
  large = false,
  best = null,
}: {
  description: string | null;
  large?: boolean;
  /** The athlete's best result, e.g. "3:45 RX"; set beside the workout it belongs to. */
  best?: string | null;
}) {
  const { t } = useTranslation();
  const workout = parseWorkout(description);
  if (workout === null) {
    return (
      <View testID="whiteboard" style={[styles.board, styles.boardEmpty]}>
        <Text testID="whiteboard-empty" size="body" tone={Ink.faint}>{t('records.whiteboard.empty')}</Text>
      </View>
    );
  }
  return (
    <View testID="whiteboard" style={[styles.board, large && styles.boardLarge]}>
      <View style={styles.format}>
        {workout.ladder && (
          <Text
            testID="whiteboard-ladder"
            size="display"
            weight="bold"
            tracking="tight"
            style={[TABULAR, large ? styles.scheme : styles.schemeSmall]}
          >
            {workout.ladder.join('-')}
          </Text>
        )}
        {workout.format !== '' && (
          <Text
            testID="whiteboard-format"
            size={workout.ladder ? 'title' : large ? 'display' : 'screen'}
            weight={workout.ladder ? 'medium' : 'bold'}
            tracking={workout.ladder ? undefined : 'tight'}
            tone={workout.ladder ? Ink.muted : Ink.strong}
          >
            {workout.format}
          </Text>
        )}
      </View>
      <View style={styles.lines}>
        {workout.lines.map((line, i) => (
          <View key={i} testID={`whiteboard-line-${i}`} style={styles.line}>
            <Text size="meta" weight="medium" tone={Ink.faint} style={[TABULAR, styles.index]}>{i + 1}</Text>
            <Text size={large ? 'screen' : 'lead'} weight="semibold" tracking="snug" style={styles.lineText}>{line.text}</Text>
            {line.load !== null && (
              <Text testID={`whiteboard-load-${i}`} size={large ? 'lead' : 'body'} weight="medium" tone={Ink.muted} style={TABULAR}>{line.load}</Text>
            )}
          </View>
        ))}
      </View>
      {best !== null && (
        <View testID="whiteboard-best" style={styles.best}>
          <Text size="meta" tone={Ink.muted}>{t('records.whiteboard.yourBest')}</Text>
          <Text size="display" weight="bold" tracking="tight" style={TABULAR}>{best}</Text>
        </View>
      )}
    </View>
  );
}
