import {
  Entity,
  PrimaryColumn,
  Column,
  OneToMany,
  Check,
  Unique,
} from 'typeorm';
import { PersonalRecordEntity } from './personal-record.entity';

/**
 * MovementEntity: Global, read-only catalogue of movements.
 * No gymId: a movement is the same across all gyms.
 * Seeded once during migration and never mutated.
 */
@Entity('movements')
// The constraints below are what the PersonalRecords migration builds. Naming them
// here is what keeps `schema:check` quiet: synchronize drops any constraint the
// entity does not declare.
@Unique('UQ_movements_name', ['name'])
@Check(
  'CK_movements_category',
  `"category" IN ('weightlifting', 'girls', 'heroes')`,
)
@Check(
  'CK_movements_scoreType',
  `"scoreType" IN ('load', 'time', 'rounds_reps')`,
)
export class MovementEntity {
  @PrimaryColumn('uuid')
  id: string;

  @Column('varchar')
  name: string;

  @Column({
    type: 'varchar',
    enum: ['weightlifting', 'girls', 'heroes'],
  })
  category: 'weightlifting' | 'girls' | 'heroes';

  /**
   * Determines the score structure for this movement:
   * - 'load': a weight in kg (for lifts)
   * - 'time': seconds elapsed (for time-based benchmarks)
   * - 'rounds_reps': rounds and reps completed (for rep-based benchmarks)
   */
  @Column({
    type: 'varchar',
    enum: ['load', 'time', 'rounds_reps'],
  })
  scoreType: 'load' | 'time' | 'rounds_reps';

  // One piece per line (\n): line 1 is the format ("21-15-9 for time"), each following
  // line is one movement with its load as trailing token(s) ("Thrusters 43/30 kg").
  @Column('varchar', { nullable: true })
  description: string | null;

  // Relationships
  @OneToMany(() => PersonalRecordEntity, (record) => record.movement)
  records: PersonalRecordEntity[];
}
