import { CommandHandler, ICommandHandler } from '@nestjs/cqrs';
import { InjectRepository } from '@nestjs/typeorm';
import { Repository } from 'typeorm';
import { BadRequestException } from '@nestjs/common';
import { EditPersonalRecordCommand } from '../edit-personal-record.command';
import { PersonalRecordEntity } from '../../../domain/personal-record/entities/personal-record.entity';
import { MovementEntity } from '../../../domain/personal-record/entities/movement.entity';
import { validateScoreShape } from '../../../domain/personal-record/score-validator';
import { notFound } from '../../../http/exceptions';
import {
  PersonalRecordDto,
  PersonalRecordScoreDto,
} from '../../../api/personal-record/dto/personal-record.dto';

@CommandHandler(EditPersonalRecordCommand)
export class EditPersonalRecordHandler implements ICommandHandler<EditPersonalRecordCommand> {
  constructor(
    @InjectRepository(PersonalRecordEntity)
    private readonly recordRepository: Repository<PersonalRecordEntity>,
    @InjectRepository(MovementEntity)
    private readonly movementRepository: Repository<MovementEntity>,
  ) {}

  async execute(
    command: EditPersonalRecordCommand,
  ): Promise<PersonalRecordDto> {
    const { userId, recordId, data } = command;

    // Reject movementId in edit body (cannot change which movement the record is for)
    if ('movementId' in data && data.movementId !== undefined) {
      throw new BadRequestException(
        'Cannot change the movement of an existing record',
      );
    }

    // Load the record
    const record = await this.recordRepository.findOne({
      where: { id: recordId },
      relations: ['movement'],
    });

    if (!record) {
      throw notFound('Record not found');
    }

    // User isolation: 404 (not 403) if another user's record
    if (record.userId !== userId) {
      throw notFound('Record not found');
    }

    // Validate score shape matches movement type (only if any score field is being updated)
    const hasScoreUpdate =
      data.reps !== undefined ||
      data.weightKg !== undefined ||
      data.scaling !== undefined ||
      data.timeSeconds !== undefined ||
      data.rounds !== undefined ||
      data.repsInFinal !== undefined;

    if (hasScoreUpdate) {
      validateScoreShape(record.movement, data);
    }

    // Update fields (all optional)
    if (data.reps !== undefined) record.reps = data.reps;
    if (data.weightKg !== undefined) record.weightKg = data.weightKg;
    if (data.scaling !== undefined) record.scaling = data.scaling;
    if (data.timeSeconds !== undefined) record.timeSeconds = data.timeSeconds;
    if (data.rounds !== undefined) record.rounds = data.rounds;
    if (data.repsInFinal !== undefined) record.repsInFinal = data.repsInFinal;
    if (data.note !== undefined) record.note = data.note;

    const updated = await this.recordRepository.save(record);

    return this.mapToDto(updated);
  }

  private mapToDto(record: PersonalRecordEntity): PersonalRecordDto {
    const movement = record.movement;
    return {
      id: record.id,
      movementId: movement.id,
      movementName: movement.name,
      movementCategory: movement.category,
      scoreType: movement.scoreType,
      bestResult: this.buildScoreDto(movement, record),
      latestNote: record.note,
      lastLoggedAt: record.loggedAt,
    };
  }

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

  private estimatedOneRM(
    weightKg: number | null,
    reps: number | null,
  ): number | null {
    if (!weightKg || !reps) return null;
    if (reps === 1) return weightKg;
    return Math.round(weightKg * (1 + reps / 30) * 10) / 10;
  }
}
