import {
  Entity,
  PrimaryColumn,
  Column,
  ManyToOne,
  JoinColumn,
  CreateDateColumn,
  Index,
  Check,
} from 'typeorm';
import { MovementEntity } from './movement.entity';
import { UserEntity } from '../../user/entities/user.entity';

/**
 * PersonalRecordEntity: A single logged personal record.
 * User-scoped: keyed on userId, no gymId.
 * One row per log; history is the full list of rows, ordered by loggedAt descending.
 *
 * Score shape varies by movement.scoreType:
 * - 'load': reps (1–10) + weightKg
 * - 'time': scaling (rx | scaled) + timeSeconds
 * - 'rounds_reps': scaling (rx | scaled) + rounds + reps
 */
@Entity('personal_records')
@Index('IDX_personal_records_user_movement', ['userId', 'movementId'])
@Index('IDX_personal_records_user_logged_desc', ['userId', 'loggedAt'])
// Named to match the PersonalRecords migration exactly; see MovementEntity.
@Check(
  'CK_personal_records_reps',
  `"reps" IS NULL OR ("reps" >= 1 AND "reps" <= 10)`,
)
@Check('CK_personal_records_weightKg', `"weightKg" IS NULL OR "weightKg" > 0`)
@Check(
  'CK_personal_records_timeSeconds',
  `"timeSeconds" IS NULL OR "timeSeconds" > 0`,
)
@Check('CK_personal_records_rounds', `"rounds" IS NULL OR "rounds" >= 0`)
@Check(
  'CK_personal_records_repsInFinal',
  `"repsInFinal" IS NULL OR "repsInFinal" >= 0`,
)
@Check(
  'CK_personal_records_scaling',
  `"scaling" IS NULL OR "scaling" IN ('rx', 'scaled')`,
)
export class PersonalRecordEntity {
  @PrimaryColumn('uuid')
  id: string;

  @Column('uuid')
  userId: string;

  @Column('uuid')
  movementId: string;

  // Load-based score (lifts)
  @Column('smallint', { nullable: true })
  reps: number | null; // 1–10 for lifts

  @Column('numeric', {
    nullable: true,
    precision: 6,
    scale: 2,
    // pg returns numeric as a string; the API contract says number
    transformer: {
      to: (v: number | null) => v,
      from: (v: string | null) => (v === null ? null : Number(v)),
    },
  })
  weightKg: number | null; // kg for lifts

  // Time-based score (benchmark WOD)
  @Column({
    type: 'varchar',
    enum: ['rx', 'scaled'],
    nullable: true,
  })
  scaling: 'rx' | 'scaled' | null; // rx | scaled for benchmarks

  @Column('integer', { nullable: true })
  timeSeconds: number | null; // seconds for time-based

  // Rounds+reps score (benchmark WOD)
  @Column('smallint', { nullable: true })
  rounds: number | null; // rounds for rounds_reps

  @Column('smallint', { nullable: true })
  repsInFinal: number | null; // reps in the final incomplete round

  @Column('varchar', { nullable: true, length: 500 })
  note: string | null; // free-text note (max 500 chars)

  @CreateDateColumn()
  loggedAt: Date;

  // Relationships
  @ManyToOne(() => MovementEntity, (movement) => movement.records, {
    onDelete: 'NO ACTION',
  })
  @JoinColumn({
    name: 'movementId',
    foreignKeyConstraintName: 'FK_personal_records_movement',
  })
  movement: MovementEntity;

  // A user's records go with the user; the migration's FK cascades, so say so here.
  @ManyToOne(() => UserEntity, { onDelete: 'CASCADE' })
  @JoinColumn({
    name: 'userId',
    foreignKeyConstraintName: 'FK_personal_records_user',
  })
  user: UserEntity;
}
