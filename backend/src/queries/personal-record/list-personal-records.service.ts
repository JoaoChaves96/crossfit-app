import { Injectable } from '@nestjs/common';
import { InjectRepository } from '@nestjs/typeorm';
import { Repository } from 'typeorm';
import { PersonalRecordEntity } from '../../domain/personal-record/entities/personal-record.entity';
import { ListPersonalRecordsResponseDto } from '../../api/personal-record/dto/list-personal-records-response.dto';
import {
  PersonalRecordDto,
  PersonalRecordScoreDto,
} from '../../api/personal-record/dto/personal-record.dto';
import { MovementEntity } from '../../domain/personal-record/entities/movement.entity';

/**
 * ListPersonalRecordsService: query handler for an athlete's personal records.
 * Computes best results and estimated 1RMs, keyed only on userId (no gym isolation).
 */
@Injectable()
export class ListPersonalRecordsService {
  constructor(
    @InjectRepository(PersonalRecordEntity)
    private readonly recordRepository: Repository<PersonalRecordEntity>,
    @InjectRepository(MovementEntity)
    private readonly movementRepository: Repository<MovementEntity>,
  ) {}

  async listRecords(
    userId: string,
    movementId?: string,
  ): Promise<ListPersonalRecordsResponseDto> {
    // Fetch all records for this user, optionally filtered by movement
    const query = this.recordRepository
      .createQueryBuilder('pr')
      .leftJoinAndSelect('pr.movement', 'movement')
      .where('pr.userId = :userId', { userId });

    if (movementId) {
      query.andWhere('pr.movementId = :movementId', { movementId });
    }

    const records = await query.orderBy('pr.loggedAt', 'DESC').getMany();

    // Group records by movement to compute best results
    const recordsByMovement = new Map<string, PersonalRecordEntity[]>();
    for (const record of records) {
      const key = record.movementId;
      if (!recordsByMovement.has(key)) {
        recordsByMovement.set(key, []);
      }
      recordsByMovement.get(key)!.push(record);
    }

    // Build the response: one record per movement with best result
    const responses: PersonalRecordDto[] = [];
    for (const [mvId, mvRecords] of recordsByMovement.entries()) {
      const movement = mvRecords[0].movement; // All in this group are the same movement
      const best = this.computeBestResult(movement, mvRecords);
      const latest = mvRecords[0]; // Most recent by loggedAt DESC

      responses.push({
        id: best.id,
        movementId: movement.id,
        movementName: movement.name,
        movementCategory: movement.category,
        scoreType: movement.scoreType,
        bestResult: this.buildScoreDto(movement, best),
        latestNote: latest.note,
        lastLoggedAt: latest.loggedAt,
      });
    }

    return {
      records: responses,
      total: responses.length,
    };
  }

  /**
   * Determine the "best" result for a movement based on its scoreType.
   * - Load: highest weight (use most recent if tied)
   * - Time: lowest time, RX beats scaled
   * - Rounds_reps: most rounds, then most reps
   */
  private computeBestResult(
    movement: MovementEntity,
    records: PersonalRecordEntity[],
  ): PersonalRecordEntity {
    if (movement.scoreType === 'load') {
      // Highest weight, most recent if tied
      return records.reduce((best, current) => {
        if (!best.weightKg) return current;
        if (!current.weightKg) return best;
        return current.weightKg > best.weightKg
          ? current
          : current.weightKg === best.weightKg &&
              current.loggedAt > best.loggedAt
            ? current
            : best;
      });
    }

    if (movement.scoreType === 'time') {
      // Lowest time, RX beats scaled
      return records.reduce((best, current) => {
        if (!best.timeSeconds) return current;
        if (!current.timeSeconds) return best;

        const bestTime = best.timeSeconds;
        const currentTime = current.timeSeconds;

        if (currentTime < bestTime) return current;
        if (currentTime === bestTime) {
          // Prefer RX over scaled
          if (current.scaling === 'rx' && best.scaling !== 'rx') return current;
          if (
            current.scaling === best.scaling &&
            current.loggedAt > best.loggedAt
          )
            return current;
        }
        return best;
      });
    }

    if (movement.scoreType === 'rounds_reps') {
      // Most rounds, then most reps, RX beats scaled
      return records.reduce((best, current) => {
        if (!best.rounds) return current;
        if (!current.rounds) return best;

        if (current.rounds > best.rounds) return current;
        if (current.rounds === best.rounds) {
          const bestReps = best.repsInFinal || 0;
          const currentReps = current.repsInFinal || 0;

          if (currentReps > bestReps) return current;
          if (currentReps === bestReps) {
            // Prefer RX over scaled
            if (current.scaling === 'rx' && best.scaling !== 'rx')
              return current;
            if (
              current.scaling === best.scaling &&
              current.loggedAt > best.loggedAt
            )
              return current;
          }
        }
        return best;
      });
    }

    return records[0];
  }

  /**
   * Build a PersonalRecordScoreDto with estimated 1RM for loads
   */
  private buildScoreDto(
    movement: MovementEntity,
    record: PersonalRecordEntity,
  ): PersonalRecordScoreDto {
    if (movement.scoreType === 'load') {
      return {
        weightKg: record.weightKg,
        reps: record.reps,
        estimated1RM: this.estimatedOneRM(record.weightKg, record.reps),
        scaling: null,
        timeSeconds: null,
        rounds: null,
        repsInFinal: null,
      };
    }

    if (movement.scoreType === 'time') {
      return {
        weightKg: null,
        reps: null,
        estimated1RM: null,
        scaling: record.scaling,
        timeSeconds: record.timeSeconds,
        rounds: null,
        repsInFinal: null,
      };
    }

    // rounds_reps
    return {
      weightKg: null,
      reps: null,
      estimated1RM: null,
      scaling: record.scaling,
      timeSeconds: null,
      rounds: record.rounds,
      repsInFinal: record.repsInFinal,
    };
  }

  /**
   * Epley formula: 1RM = weight × (1 + reps / 30)
   * Prefers a true 1RM if one exists (reps === 1)
   */
  private estimatedOneRM(
    weightKg: number | null,
    reps: number | null,
  ): number | null {
    if (!weightKg || !reps) return null;
    if (reps === 1) return weightKg; // True 1RM
    return Math.round(weightKg * (1 + reps / 30) * 10) / 10; // 1 decimal place
  }
}
