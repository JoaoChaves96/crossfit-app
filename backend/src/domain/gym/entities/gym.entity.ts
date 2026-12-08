import {
  Entity,
  PrimaryColumn,
  Column,
  CreateDateColumn,
  UpdateDateColumn,
  OneToMany,
} from 'typeorm';
import { GymStaffEntity } from '../../gym-staff/entities/gym-staff.entity';
import { ClassTypeEntity } from '../../class-type/entities/class-type.entity';
import { MembershipPlanEntity } from '../../membership-plan/entities/membership-plan.entity';
import { SpaceEntity } from '../../space/entities/space.entity';
import { ClassEntity } from '../../class/entities/class.entity';
import { GymMembershipEntity } from '../../gym-membership/entities/gym-membership.entity';

@Entity('gyms')
export class GymEntity {
  @PrimaryColumn('uuid')
  id: string;

  @Column('varchar')
  name: string;

  @Column('varchar', { nullable: true })
  description: string | null;

  @Column('varchar')
  location: string;

  /**
   * The gym's IANA time zone, e.g. 'Europe/Lisbon'. The zone every
   * `scheduledDate` + `scheduledTime` a gym owner authors is interpreted in —
   * see domain/shared/zoned-time.ts. An IANA name rather than an offset so a
   * gym's schedule survives a DST change without every class shifting an hour.
   */
  @Column('varchar', { default: 'Europe/Lisbon' })
  timezone: string;

  /**
   * The object key of the box's avatar in public storage (`gym-logos/<gymId>/...`),
   * or null. A key rather than a URL, like a user's `avatarKey`, so a change of
   * the storage address never strands a row; the URL is built on read.
   */
  @Column('varchar', { nullable: true })
  logoKey: string | null;

  /**
   * Whether the owner has put this gym in find-a-box search. Off by default so
   * no existing gym appears without its owner's say; a gym is findable only
   * when this is true AND its status is 'active'.
   */
  @Column('boolean', { default: false })
  listed: boolean;

  /**
   * Where the gym is, from geocoding `location` when the box is listed. Both
   * null for a box that is unlisted, whose address changed and could not be
   * placed, or that was listed before coordinates existed. Never both-or-neither
   * broken: they are set and cleared together.
   */
  @Column('double precision', { nullable: true })
  latitude: number | null;

  @Column('double precision', { nullable: true })
  longitude: number | null;

  @Column('uuid')
  ownerUserId: string;

  @Column({
    type: 'varchar',
    enum: ['active', 'pending_approval', 'suspended'],
    default: 'pending_approval',
  })
  status: 'active' | 'pending_approval' | 'suspended';

  @CreateDateColumn()
  createdAt: Date;

  @UpdateDateColumn()
  lastModifiedAt: Date;

  // Relationships
  @OneToMany(() => GymStaffEntity, (staff) => staff.gym)
  staff: GymStaffEntity[];

  @OneToMany(() => ClassTypeEntity, (classType) => classType.gym)
  classTypes: ClassTypeEntity[];

  @OneToMany(() => MembershipPlanEntity, (plan) => plan.gym)
  membershipPlans: MembershipPlanEntity[];

  @OneToMany(() => SpaceEntity, (space) => space.gym)
  spaces: SpaceEntity[];

  @OneToMany(() => ClassEntity, (cls) => cls.gym)
  classes: ClassEntity[];

  @OneToMany(() => GymMembershipEntity, (gm) => gm.gym)
  gymMemberships: GymMembershipEntity[];
}
