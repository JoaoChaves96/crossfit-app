import { Injectable } from '@nestjs/common';
import { InjectRepository } from '@nestjs/typeorm';
import { Repository } from 'typeorm';
import { PersonalRecordEntity } from '../../domain/personal-record/entities/personal-record.entity';
import { MovementEntity } from '../../domain/personal-record/entities/movement.entity';
import { MovementHistoryResponseDto } from '../../api/personal-record/dto/movement-history-response.dto';
import { MovementDto } from '../../api/personal-record/dto/movement.dto';
import { PersonalRecordHistoryRowDto } from '../../api/personal-record/dto/personal-record-history-row.dto';
import { notFound } from '../../http/exceptions';

@Injectable()
export class GetMovementHistoryService {
  constructor(
    @InjectRepository(PersonalRecordEntity)
    private readonly recordRepository: Repository<PersonalRecordEntity>,
    @InjectRepository(MovementEntity)
    private readonly movementRepository: Repository<MovementEntity>,
  ) {}

  /**
   * Get all logged rows for a specific movement for the authenticated user
   */
  async getMovementHistory(
    userId: string,
    movementId: string,
  ): Promise<MovementHistoryResponseDto> {
    // Fetch the movement
    const movement = await this.movementRepository.findOne({
      where: { id: movementId },
    });

    if (!movement) {
      throw notFound('Movement not found');
    }

    // Fetch all records for this user and movement, newest first
    const records = await this.recordRepository.find({
      where: {
        userId,
        movementId,
      },
      order: {
        loggedAt: 'DESC',
      },
    });

    // Map to history rows
    const historyRows: PersonalRecordHistoryRowDto[] = records.map((record) =>
      this.mapToHistoryRow(movement, record),
    );

    const movementDto: MovementDto = {
      id: movement.id,
      name: movement.name,
      category: movement.category,
      scoreType: movement.scoreType,
      description: movement.description,
    };

    return {
      movement: movementDto,
      history: historyRows,
      total: historyRows.length,
    };
  }

  private mapToHistoryRow(
    movement: MovementEntity,
    record: PersonalRecordEntity,
  ): PersonalRecordHistoryRowDto {
    return {
      id: record.id,
      weightKg: record.weightKg,
      reps: record.reps,
      estimated1RM: this.estimatedOneRM(record.weightKg, record.reps),
      scaling: record.scaling,
      timeSeconds: record.timeSeconds,
      rounds: record.rounds,
      repsInFinal: record.repsInFinal,
      note: record.note,
      loggedAt: record.loggedAt,
    };
  }

  private estimatedOneRM(
    weightKg: number | null,
    reps: number | null,
  ): number | null {
    if (!weightKg || !reps) return null;
    if (reps === 1) return weightKg;
    return Math.round(weightKg * (1 + reps / 30) * 10) / 10;
  }
}
