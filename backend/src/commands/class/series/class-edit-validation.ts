import { ClassTypeService } from '../../../domain/class-type/class-type.service';
import { GymStaffService } from '../../../domain/gym-staff/gym-staff.service';
import { SpaceService } from '../../../domain/space/space.service';
import { notFound, invalidState } from '../../../http/exceptions';

export async function assertClassTypeInGym(
  classTypeService: ClassTypeService,
  classTypeId: string,
  gymId: string,
): Promise<void> {
  const classType = await classTypeService.getClassTypeById(classTypeId);
  if (!classType) {
    throw notFound('ClassType not found');
  }
  if (classType.gymId !== gymId) {
    throw invalidState('ClassType does not belong to this gym');
  }
}

export async function assertCoachAssignable(
  gymStaffService: GymStaffService,
  coachUserId: string,
  gymId: string,
): Promise<void> {
  const coachStaff = await gymStaffService.getGymStaffByUserAndGym(
    coachUserId,
    gymId,
  );
  if (!coachStaff) {
    throw notFound('Coach is not assigned to this gym');
  }
  if (coachStaff.role !== 'coach' && coachStaff.role !== 'owner') {
    throw invalidState('Staff member cannot be assigned as a coach');
  }
  if (coachStaff.status !== 'active') {
    throw invalidState('Coach is not active');
  }
}

export async function assertSpaceInGym(
  spaceService: SpaceService,
  spaceId: string,
  gymId: string,
): Promise<void> {
  const space = await spaceService.getSpaceById(spaceId);
  if (!space) {
    throw notFound('Space not found');
  }
  if (space.gymId !== gymId) {
    throw invalidState('Space does not belong to this gym');
  }
}
