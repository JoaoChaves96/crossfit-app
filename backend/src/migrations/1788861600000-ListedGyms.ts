import { MigrationInterface, QueryRunner } from 'typeorm';

export class ListedGyms1788861600000 implements MigrationInterface {
  name = 'ListedGyms1788861600000';

  public async up(queryRunner: QueryRunner): Promise<void> {
    await queryRunner.query(
      `ALTER TABLE "gyms" ADD "listed" boolean NOT NULL DEFAULT false`,
    );
  }

  public async down(queryRunner: QueryRunner): Promise<void> {
    await queryRunner.query(`ALTER TABLE "gyms" DROP COLUMN "listed"`);
  }
}
