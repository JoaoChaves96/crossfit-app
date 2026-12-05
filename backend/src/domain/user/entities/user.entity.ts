import {
  Entity,
  PrimaryColumn,
  Column,
  CreateDateColumn,
  OneToMany,
  Index,
} from 'typeorm';
import { GymMembershipEntity } from '../../gym-membership/entities/gym-membership.entity';

// One Google account, one user. Partial: most users have no social id.
@Index('UQ_users_socialLoginId', ['socialLoginId'], {
  unique: true,
  where: '"socialLoginId" IS NOT NULL',
})
@Entity('users')
export class UserEntity {
  @PrimaryColumn('uuid')
  id: string;

  @Column('varchar', { unique: true })
  email: string;

  @Column('varchar', { nullable: true })
  passwordHash: string | null;

  @Column('varchar', { nullable: true })
  socialLoginId: string | null;

  @Column('varchar')
  name: string;

  /** Object key of the profile photo in storage; null means no photo. Belongs to the user, not to any gym. */
  @Column('varchar', { nullable: true })
  avatarKey: string | null;

  /** Preferred language; null means not chosen yet (resolved to the default at use). */
  @Column('varchar', { nullable: true })
  locale: string | null;

  /** When the address was proven by clicking the emailed link; null means unverified and login is refused. */
  @Column({ type: 'timestamp', nullable: true })
  emailVerifiedAt: Date | null;

  @Column({
    type: 'varchar',
    enum: ['active', 'inactive', 'pending'],
    default: 'pending',
  })
  status: 'active' | 'inactive' | 'pending';

  @Column('jsonb', {
    default: {
      booking_confirmations: true,
      waitlist_updates: true,
      class_changes: true,
      class_reminders: true,
    },
  })
  notificationPreferences: {
    booking_confirmations: boolean;
    waitlist_updates: boolean;
    class_changes: boolean;
    class_reminders: boolean;
  };

  @CreateDateColumn()
  createdAt: Date;

  // Relationships
  @OneToMany(() => GymMembershipEntity, (gm) => gm.user)
  gymMemberships: GymMembershipEntity[];
}
