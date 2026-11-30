import { BadRequestException } from '@nestjs/common';
import { MovementEntity } from './entities/movement.entity';

/**
 * Validates that the score fields in a record match the movement's scoreType.
 * Throws BadRequestException if validation fails.
 *
 * Rules:
 * - load: must have reps and weightKg; must NOT have timeSeconds, rounds, repsInFinal, or scaling
 * - time: must have timeSeconds and scaling; must NOT have reps, weightKg, rounds, repsInFinal
 * - rounds_reps: must have rounds and optionally repsInFinal and scaling; must NOT have reps, weightKg, timeSeconds
 */
export function validateScoreShape(
  movement: MovementEntity,
  score: {
    reps?: number | null;
    weightKg?: number | null;
    timeSeconds?: number | null;
    rounds?: number | null;
    repsInFinal?: number | null;
    scaling?: string | null;
  },
): void {
  if (movement.scoreType === 'load') {
    if (!score.reps && score.reps !== 0) {
      throw new BadRequestException(`Load movement requires 'reps' (1-10)`);
    }
    if (!score.weightKg && score.weightKg !== 0) {
      throw new BadRequestException(
        `Load movement requires 'weightKg' (positive number)`,
      );
    }
    if (score.timeSeconds) {
      throw new BadRequestException(
        `Load movement does not accept 'timeSeconds' (this is a time-based movement field)`,
      );
    }
    if (score.rounds !== undefined && score.rounds !== null) {
      throw new BadRequestException(
        `Load movement does not accept 'rounds' (this is a rounds_reps movement field)`,
      );
    }
    if (score.scaling) {
      throw new BadRequestException(
        `Load movement does not accept 'scaling' (this is a benchmark field)`,
      );
    }
  } else if (movement.scoreType === 'time') {
    if (!score.timeSeconds && score.timeSeconds !== 0) {
      throw new BadRequestException(
        `Time movement requires 'timeSeconds' (positive number)`,
      );
    }
    if (!score.scaling) {
      throw new BadRequestException(
        `Time movement requires 'scaling' ('rx' or 'scaled')`,
      );
    }
    if (score.reps !== undefined && score.reps !== null) {
      throw new BadRequestException(
        `Time movement does not accept 'reps' (this is a load movement field)`,
      );
    }
    if (score.weightKg !== undefined && score.weightKg !== null) {
      throw new BadRequestException(
        `Time movement does not accept 'weightKg' (this is a load movement field)`,
      );
    }
    if (score.rounds !== undefined && score.rounds !== null) {
      throw new BadRequestException(
        `Time movement does not accept 'rounds' (this is a rounds_reps movement field)`,
      );
    }
  } else if (movement.scoreType === 'rounds_reps') {
    if (score.rounds === undefined || score.rounds === null) {
      throw new BadRequestException(
        `Rounds+Reps movement requires 'rounds' (non-negative number)`,
      );
    }
    if (!score.scaling) {
      throw new BadRequestException(
        `Rounds+Reps movement requires 'scaling' ('rx' or 'scaled')`,
      );
    }
    if (score.reps !== undefined && score.reps !== null) {
      throw new BadRequestException(
        `Rounds+Reps movement does not accept 'reps' (this is a load movement field)`,
      );
    }
    if (score.weightKg !== undefined && score.weightKg !== null) {
      throw new BadRequestException(
        `Rounds+Reps movement does not accept 'weightKg' (this is a load movement field)`,
      );
    }
    if (score.timeSeconds !== undefined && score.timeSeconds !== null) {
      throw new BadRequestException(
        `Rounds+Reps movement does not accept 'timeSeconds' (this is a time movement field)`,
      );
    }
  }
}
