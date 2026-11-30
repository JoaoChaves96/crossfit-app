import { CommandHandler, ICommandHandler } from '@nestjs/cqrs';
import { InjectRepository } from '@nestjs/typeorm';
import { Repository } from 'typeorm';
import { v4 as uuid } from 'uuid';
import { CreatePersonalRecordCommand } from '../create-personal-record.command';
import { PersonalRecordEntity } from '../../../domain/personal-record/entities/personal-record.entity';
import { MovementEntity } from '../../../domain/personal-record/entities/movement.entity';
import { validateScoreShape } from '../../../domain/personal-record/score-validator';
import { notFound } from '../../../http/exceptions';
import {
  PersonalRecordDto,
  PersonalRecordScoreDto,
} from '../../../api/personal-record/dto/personal-record.dto';

@CommandHandler(CreatePersonalRecordCommand)
export class CreatePersonalRecordHandler implements ICommandHandler<CreatePersonalRecordCommand> {
  constructor(
    @InjectRepository(PersonalRecordEntity)
    private readonly recordRepository: Repository<PersonalRecordEntity>,
    @InjectRepository(MovementEntity)
    private readonly movementRepository: Repository<MovementEntity>,
  ) {}

  async execute(
    command: CreatePersonalRecordCommand,
  ): Promise<PersonalRecordDto> {
    const { userId, data } = command;

    // Verify movement exists
    const movement = await this.movementRepository.findOne({
      where: { id: data.movementId },
    });
    if (!movement) {
      throw notFound('Movement not found');
    }

    // Validate score shape matches movement type
    validateScoreShape(movement, data);

    // Create the record
    const record = new PersonalRecordEntity();
    record.id = uuid();
    record.userId = userId;
    record.movementId = data.movementId;
    record.reps = data.reps ?? null;
    record.weightKg = data.weightKg ?? null;
    record.scaling = data.scaling ?? null;
    record.timeSeconds = data.timeSeconds ?? null;
    record.rounds = data.rounds ?? null;
    record.repsInFinal = data.repsInFinal ?? null;
    record.note = data.note ?? null;
    record.movement = movement;

    const saved = await this.recordRepository.save(record);

    return this.mapToDto(saved, movement);
  }

  private mapToDto(
    record: PersonalRecordEntity,
    movement: MovementEntity,
  ): PersonalRecordDto {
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
