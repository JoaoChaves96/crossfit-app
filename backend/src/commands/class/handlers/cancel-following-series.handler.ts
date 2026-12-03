import { CommandHandler, ICommandHandler } from '@nestjs/cqrs';
import { Inject, Logger } from '@nestjs/common';
import { CancelFollowingSeriesCommand } from '../cancel-following-series.command';
import {
  CancelFollowingSeriesResponseDto,
  SkippedClassDto,
} from '../dto/cancel-following-series-response.dto';
import { ClassRepository } from '../../../repositories/class.repository';
import { resolveFollowingClasses } from '../series/following-classes';
import { DeleteClassHandler } from './delete-class.handler';
import { DeleteClassCommand } from '../delete-class.command';
import { toCalendarDay } from '../../../domain/shared/calendar-day';

@CommandHandler(CancelFollowingSeriesCommand)
export class CancelFollowingSeriesHandler
  implements ICommandHandler<CancelFollowingSeriesCommand>
{
  private readonly logger = new Logger(CancelFollowingSeriesHandler.name);

  constructor(
    @Inject(ClassRepository) private readonly classRepository: ClassRepository,
    @Inject(DeleteClassHandler)
    private readonly deleteClassHandler: DeleteClassHandler,
  ) {}

  async execute(
    command: CancelFollowingSeriesCommand,
  ): Promise<CancelFollowingSeriesResponseDto> {
    // Load the anchor and get all following classes in the series.
    // This throws NotFoundException if the anchor doesn't exist in the gym,
    // or BadRequestException if the anchor is not part of a series.
    const followingClasses = await resolveFollowingClasses(
      this.classRepository,
      command.gymId,
      command.classId,
    );

    let cancelled = 0;
    const skipped: SkippedClassDto[] = [];

    // Loop through each class and attempt to delete it.
    for (const cls of followingClasses) {
      // Skip non-published classes
      if (cls.state !== 'published') {
        skipped.push({
          classId: cls.id,
          scheduledDate: toCalendarDay(cls.scheduledDate),
          reason: 'not_published',
        });
        continue;
      }

      try {
        // Try to delete the class using the existing DeleteClassHandler
        await this.deleteClassHandler.execute(
          new DeleteClassCommand(command.gymId, cls.id),
        );
        cancelled++;
      } catch (error) {
        this.logger.warn(
          `Failed to cancel class ${cls.id} in series: ${error instanceof Error ? error.message : 'Unknown error'}`,
        );
        skipped.push({
          classId: cls.id,
          scheduledDate: toCalendarDay(cls.scheduledDate),
          reason: 'failed',
        });
      }
    }

    return {
      cancelled,
      skipped,
    };
  }
}
