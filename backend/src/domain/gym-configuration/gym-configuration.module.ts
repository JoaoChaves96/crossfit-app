import { Module } from '@nestjs/common';
import { CqrsModule } from '@nestjs/cqrs';
import { TypeOrmModule } from '@nestjs/typeorm';
import { SpaceEntity } from '../space/entities/space.entity';
import { ClassTypeEntity } from '../class-type/entities/class-type.entity';
import { MembershipPlanEntity } from '../membership-plan/entities/membership-plan.entity';
import { GymMembershipEntity } from '../gym-membership/entities/gym-membership.entity';
import { AthleteMembershipPlanEntity } from '../athlete-membership-plan/entities/athlete-membership-plan.entity';
import { GymStaffEntity } from '../gym-staff/entities/gym-staff.entity';
import { UserEntity } from '../user/entities/user.entity';
import { ClassEntity } from '../class/entities/class.entity';
import { BookingEntity } from '../booking/entities/booking.entity';
import { GymEntity } from '../gym/entities/gym.entity';
import { GymModule } from '../gym/gym.module';
import { GeocodingModule } from '../../infrastructure/geocoding/geocoding.module';
import { NotificationModule } from '../notification/notification.module';
import { InviteModule } from '../../api/invite/invite.module';
import { MembershipPaymentEntity } from '../membership-payment/entities/membership-payment.entity';
import { MembershipPaymentService } from '../membership-payment/membership-payment.service';
import { GymStaffService } from '../gym-staff/gym-staff.service';
import { SpaceService } from '../space/space.service';
import { ClassTypeService } from '../class-type/class-type.service';

// Command Handlers
import { CreateSpaceHandler } from '../../commands/gym-configuration/handlers/create-space.handler';
import { UpdateSpaceHandler } from '../../commands/gym-configuration/handlers/update-space.handler';
import { DeleteSpaceHandler } from '../../commands/gym-configuration/handlers/delete-space.handler';
import { ConfigureClassTypesHandler } from '../../commands/gym-configuration/handlers/configure-class-types.handler';
import { CreateMembershipPlanHandler } from '../../commands/gym-configuration/handlers/create-membership-plan.handler';
import { UpdateMembershipPlanHandler } from '../../commands/gym-configuration/handlers/update-membership-plan.handler';
import { ArchiveMembershipPlanHandler } from '../../commands/gym-configuration/handlers/archive-membership-plan.handler';
import { PurchaseMembershipPlanHandler } from '../../commands/gym-configuration/handlers/purchase-membership-plan.handler';
import { ManuallyAddMemberHandler } from '../../commands/gym-configuration/handlers/manually-add-member.handler';
import { InviteCoachHandler } from '../../commands/gym-configuration/handlers/invite-coach.handler';
import { ChangeCoachStatusHandler } from '../../commands/gym-configuration/handlers/change-coach-status.handler';
import { UpdateGymProfileHandler } from '../../commands/gym-configuration/handlers/update-gym-profile.handler';
import { ExtendMembershipHandler } from '../../commands/gym-configuration/handlers/extend-membership.handler';
import { AssignMembershipPlanHandler } from '../../commands/gym-configuration/handlers/assign-membership-plan.handler';
import { SetGymMembershipStatusHandler } from '../../commands/gym-configuration/handlers/set-gym-membership-status.handler';
import { PostAnnouncementHandler } from '../../commands/gym-configuration/handlers/post-announcement.handler';
import { SetMembershipAutoRollHandler } from '../../commands/gym-configuration/handlers/set-membership-auto-roll.handler';
import { MarkMembershipPaidHandler } from '../../commands/gym-configuration/handlers/mark-membership-paid.handler';
import { VoidPaymentHandler } from '../../commands/gym-configuration/handlers/void-payment.handler';
import { MarkMembershipsPaidHandler } from '../../commands/gym-configuration/handlers/mark-memberships-paid.handler';
import { GetGymProfileService } from '../../queries/gym-configuration/get-gym-profile.service';
import { CoachesQueryService } from '../../queries/gym-configuration/coaches.service';
import { ClassTypesQueryService } from '../../queries/gym-configuration/class-types.service';
import { SpacesQueryService } from '../../queries/gym-configuration/spaces.service';
import { GymMembersQueryService } from '../../queries/gym-configuration/gym-members.service';
import { MembershipPaymentsQueryService } from '../../queries/gym-configuration/membership-payments.service';
import { MembershipPlansQueryService } from '../../queries/gym-configuration/membership-plans.service';

/**
 * GymConfigurationModule: Wires gym configuration and monetization commands
 *
 * This module:
 * - Imports CQRS for command handling
 * - Registers TypeORM entities
 * - Provides domain services (Gym, GymStaff, Space, ClassType)
 * - Registers all Phase 3 command handlers
 */
@Module({
  imports: [
    CqrsModule,
    GymModule,
    InviteModule,
    NotificationModule,
    GeocodingModule,
    TypeOrmModule.forFeature([
      SpaceEntity,
      ClassTypeEntity,
      MembershipPlanEntity,
      GymMembershipEntity,
      AthleteMembershipPlanEntity,
      GymStaffEntity,
      GymEntity,
      UserEntity,
      ClassEntity,
      BookingEntity,
      MembershipPaymentEntity,
    ]),
  ],
  providers: [
    // Domain services
    GymStaffService,
    SpaceService,
    ClassTypeService,
    MembershipPaymentService,

    // Command handlers
    CreateSpaceHandler,
    UpdateSpaceHandler,
    DeleteSpaceHandler,
    ConfigureClassTypesHandler,
    CreateMembershipPlanHandler,
    UpdateMembershipPlanHandler,
    ArchiveMembershipPlanHandler,
    PurchaseMembershipPlanHandler,
    ManuallyAddMemberHandler,
    InviteCoachHandler,
    ChangeCoachStatusHandler,
    UpdateGymProfileHandler,
    ExtendMembershipHandler,
    AssignMembershipPlanHandler,
    SetGymMembershipStatusHandler,
    SetMembershipAutoRollHandler,
    PostAnnouncementHandler,
    MarkMembershipPaidHandler,
    MarkMembershipsPaidHandler,
    VoidPaymentHandler,

    // Query services
    GetGymProfileService,
    CoachesQueryService,
    ClassTypesQueryService,
    SpacesQueryService,
    GymMembersQueryService,
    MembershipPaymentsQueryService,
    MembershipPlansQueryService,
  ],
  exports: [
    GymStaffService,
    SpaceService,
    ClassTypeService,
    MembershipPaymentService,
    GetGymProfileService,
    CoachesQueryService,
    ClassTypesQueryService,
    SpacesQueryService,
    GymMembersQueryService,
    MembershipPaymentsQueryService,
    MembershipPlansQueryService,
  ],
})
export class GymConfigurationModule {}
