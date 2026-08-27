import {
  Entity,
  PrimaryColumn,
  Column,
  CreateDateColumn,
  UpdateDateColumn,
  ManyToOne,
  OneToMany,
  JoinColumn,
  Index,
} from 'typeorm';
import { GymEntity } from '../../gym/entities/gym.entity';
import { ClassTypeEntity } from '../../class-type/entities/class-type.entity';
import { SpaceEntity } from '../../space/entities/space.entity';
import { UserEntity } from '../../user/entities/user.entity';
import { BookingEntity } from '../../booking/entities/booking.entity';
import { ProgrammingEntity } from '../../programming/entities/programming.entity';
import { AttendanceEntity } from '../../attendance/entities/attendance.entity';
import { ResultEntity } from '../../result/entities/result.entity';

@Entity('classes')
@Index(['gymId', 'state'])
@Index(['gymId', 'scheduledDate'])
@Index(['coachUserId'])
export class ClassEntity {
  @PrimaryColumn('uuid')
  id: string;

  @Column('uuid')
  gymId: string;

  @Column('uuid')
  classTypeId: string;

  @Column('uuid')
  coachUserId: string;

  @Column('uuid')
  spaceId: string;

  @Column('date')
  scheduledDate: Date;

  @Column('time')
  scheduledTime: string;

  /**
   * The instant this class begins, resolved from `scheduledDate` +
   * `scheduledTime` in the gym's timezone at write time.
   *
   * The naive columns above remain the authored truth; this is derived from
   * them and is what every scheduler compares against. NOT NULL on purpose: a
   * write path that forgets to set it cannot insert, so the invariant is held
   * by the database rather than by a test hoping to catch the omission.
   */
  @Column('timestamptz')
  startsAt: Date;

  @Column('integer')
  capacity: number;

  @Column('integer', { default: 60 })
  duration: number;

  @Column('uuid', { nullable: true })
  seriesId: string | null;

  @Column('boolean', { default: true })
  loggable: boolean;

  @Column({
    type: 'varchar',
    enum: [
      'published',
      'booking_closed',
      'in_progress',
      'completed',
      'archived',
    ],
    default: 'published',
  })
  state:
    | 'published'
    | 'booking_closed'
    | 'in_progress'
    | 'completed'
    | 'archived';

  @CreateDateColumn()
  createdAt: Date;

  @UpdateDateColumn()
  lastModifiedAt: Date;

  @Column('timestamp', { nullable: true })
  deletedAt: Date | null;

  /**
   * When the "starting soon" reminder went out for this class. De-duplicates the
   * reminder scheduler, and is reset when the class is rescheduled so the new
   * start time gets its own reminder.
   */
  @Column('timestamp', { nullable: true })
  reminderSentAt: Date | null;

  // Relationships
  @ManyToOne(() => GymEntity, { eager: true })
  @JoinColumn({ name: 'gymId' })
  gym: GymEntity;

  @ManyToOne(() => ClassTypeEntity, { eager: true })
  @JoinColumn({ name: 'classTypeId' })
  classType: ClassTypeEntity;

  @ManyToOne(() => SpaceEntity, { eager: true })
  @JoinColumn({ name: 'spaceId' })
  space: SpaceEntity;

  @ManyToOne(() => UserEntity, { eager: true })
  @JoinColumn({ name: 'coachUserId' })
  coach: UserEntity;

  @OneToMany(() => BookingEntity, (booking) => booking.class)
  bookings: BookingEntity[];

  @OneToMany(() => ProgrammingEntity, (programming) => programming.class)
  programming: ProgrammingEntity | null;

  @OneToMany(() => AttendanceEntity, (attendance) => attendance.class)
  attendance: AttendanceEntity[];

  @OneToMany(() => ResultEntity, (result) => result.class)
  results: ResultEntity[];
}
