import { ClassRepository } from '../../../repositories/class.repository';
import { ClassEntity } from '../../../domain/class/entities/class.entity';
import { notFound, invalidState } from '../../../http/exceptions';
import { toCalendarDay } from '../../../domain/shared/calendar-day';

/**
 * Load the anchor class by (classId, gymId) and return all following classes in the series.
 * The anchor is included in the returned set.
 *
 * Throws NotFoundException if the anchor does not exist in the gym.
 * Throws BadRequestException if the anchor is not part of a series.
 */
export async function resolveFollowingClasses(
  repo: ClassRepository,
  gymId: string,
  classId: string,
): Promise<ClassEntity[]> {
  const anchor = await repo.getClassById(classId, gymId);

  if (!anchor) {
    throw notFound(`Class ${classId} not found in gym ${gymId}`);
  }

  if (!anchor.seriesId) {
    throw invalidState('Class is not part of a series');
  }

  const fromDate = toCalendarDay(anchor.scheduledDate);
  return repo.findFollowingInSeries({
    seriesId: anchor.seriesId,
    gymId,
    fromDate,
  });
}
