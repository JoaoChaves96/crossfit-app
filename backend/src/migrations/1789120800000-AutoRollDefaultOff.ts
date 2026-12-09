import { MigrationInterface, QueryRunner } from 'typeorm';

/**
 * New plan assignments default to auto-renew off. Only the column default
 * changes: existing rows keep whatever autoRoll they have.
 */
export class AutoRollDefaultOff1789120800000 implements MigrationInterface {
  name = 'AutoRollDefaultOff1789120800000';

  public async up(queryRunner: QueryRunner): Promise<void> {
    await queryRunner.query(
      `ALTER TABLE "athlete_membership_plans" ALTER COLUMN "autoRoll" SET DEFAULT false`,
    );
  }

  public async down(queryRunner: QueryRunner): Promise<void> {
    await queryRunner.query(
      `ALTER TABLE "athlete_membership_plans" ALTER COLUMN "autoRoll" SET DEFAULT true`,
    );
  }
}
