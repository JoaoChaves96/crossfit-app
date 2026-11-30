import React from 'react';
import { Pressable, View } from 'react-native';
import { Ink } from '@/constants/design';
import { Icon, Text } from '@/components/cleanink';
import { formatKg, relativeDate, type Rung } from '@/utils/personal-records';
import { LiftEditor } from './LiftEditor';
import { TABULAR } from './figures';
import { styles } from './LiftLadder.styles';

interface LiftLadderProps {
  rungs: Rung[];
  /** The rep count whose inline editor is open. */
  openReps: number | null;
  onOpen: (reps: number) => void;
  onClose: () => void;
  onSubmit: (reps: number, body: Parameters<React.ComponentProps<typeof LiftEditor>['onSubmit']>[0]) => Promise<void>;
}

/** 1RM to 10RM, hairline separated. The ladder is the input: tap a rung to log it. */
export function LiftLadder({ rungs, openReps, onOpen, onClose, onSubmit }: LiftLadderProps) {
  return (
    <View testID="lift-ladder" style={styles.ladder}>
      {rungs.map(({ reps, logged, estimate }, i) => {
        const divider = i > 0 ? styles.divider : null;
        if (openReps === reps) {
          return (
            <View key={reps} testID={`rung-${reps}`} style={[styles.open, divider]}>
              <Text size="body" weight="bold">{`${reps}RM`}</Text>
              <LiftEditor reps={reps} onSubmit={(body) => onSubmit(reps, body)} onCancel={onClose} />
            </View>
          );
        }
        return (
          <Pressable
            key={reps}
            testID={`rung-${reps}`}
            accessibilityRole="button"
            accessibilityLabel={`Log ${reps}RM`}
            onPress={() => onOpen(reps)}
            style={[styles.row, divider]}
          >
            <Text size="body" weight="semibold" tone={Ink.muted} style={[styles.label, TABULAR]}>{`${reps}RM`}</Text>
            <View style={styles.main} />
            <View style={styles.value}>
              {logged !== null ? (
                <>
                  <Text testID={`rung-${reps}-logged`} size="title" weight="bold" tracking="snug" style={TABULAR}>
                    {formatKg(logged.weightKg!)}
                  </Text>
                  <Text size="label" tone={Ink.muted}>{relativeDate(logged.loggedAt)}</Text>
                </>
              ) : estimate !== null ? (
                <Text testID={`rung-${reps}-estimate`} size="body" tone={Ink.faint} style={TABULAR}>
                  {`est. ${formatKg(estimate)}`}
                </Text>
              ) : (
                <Text size="body" tone={Ink.faint}>Not logged</Text>
              )}
            </View>
            <Icon name="chevronForward" size={16} tone={Ink.faint} />
          </Pressable>
        );
      })}
    </View>
  );
}
