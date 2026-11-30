import { CommandHandler, ICommandHandler } from '@nestjs/cqrs';
import { InjectRepository } from '@nestjs/typeorm';
import { Repository } from 'typeorm';
import { DeletePersonalRecordCommand } from '../delete-personal-record.command';
import { PersonalRecordEntity } from '../../../domain/personal-record/entities/personal-record.entity';
import { notFound } from '../../../http/exceptions';

@CommandHandler(DeletePersonalRecordCommand)
export class DeletePersonalRecordHandler implements ICommandHandler<DeletePersonalRecordCommand> {
  constructor(
    @InjectRepository(PersonalRecordEntity)
    private readonly recordRepository: Repository<PersonalRecordEntity>,
  ) {}

  async execute(
    command: DeletePersonalRecordCommand,
  ): Promise<{ success: boolean }> {
    const { userId, recordId } = command;

    // Load to verify ownership
    const record = await this.recordRepository.findOne({
      where: { id: recordId },
    });

    if (!record) {
      throw notFound('Record not found');
    }

    // User isolation: 404 (not 403) if another user's record
    if (record.userId !== userId) {
      throw notFound('Record not found');
    }

    await this.recordRepository.delete(recordId);

    return { success: true };
  }
}
