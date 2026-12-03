import { MigrationInterface, QueryRunner } from 'typeorm';

export class UserLocale1788516000000 implements MigrationInterface {
  name = 'UserLocale1788516000000';

  public async up(queryRunner: QueryRunner): Promise<void> {
    await queryRunner.query(
      `ALTER TABLE "users" ADD "locale" character varying`,
    );
  }

  public async down(queryRunner: QueryRunner): Promise<void> {
    await queryRunner.query(`ALTER TABLE "users" DROP COLUMN "locale"`);
  }
}
