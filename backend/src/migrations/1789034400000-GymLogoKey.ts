import { MigrationInterface, QueryRunner } from 'typeorm';

/**
 * A box's avatar is stored as an object key (`logoKey`), like a user's `avatarKey`.
 * The old `logoUrl` column was never written (every gym had null), so it is
 * replaced rather than migrated.
 */
export class GymLogoKey1789034400000 implements MigrationInterface {
  name = 'GymLogoKey1789034400000';

  public async up(queryRunner: QueryRunner): Promise<void> {
    await queryRunner.query(
      `ALTER TABLE "gyms" ADD "logoKey" character varying`,
    );
    await queryRunner.query(`ALTER TABLE "gyms" DROP COLUMN "logoUrl"`);
  }

  public async down(queryRunner: QueryRunner): Promise<void> {
    await queryRunner.query(
      `ALTER TABLE "gyms" ADD "logoUrl" character varying`,
    );
    await queryRunner.query(`ALTER TABLE "gyms" DROP COLUMN "logoKey"`);
  }
}
