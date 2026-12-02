import { MigrationInterface, QueryRunner } from 'typeorm';

// PersonalRecords gave both ids `DEFAULT gen_random_uuid()`. No other table has one:
// the app always supplies the id, and the entities declare none, so `schema:check`
// reported the default as drift. Dropping it makes these tables match the rest.
export class DropRecordIdDefaults1788343200000 implements MigrationInterface {
  name = 'DropRecordIdDefaults1788343200000';

  public async up(queryRunner: QueryRunner): Promise<void> {
    await queryRunner.query(
      `ALTER TABLE "movements" ALTER COLUMN "id" DROP DEFAULT`,
    );
    await queryRunner.query(
      `ALTER TABLE "personal_records" ALTER COLUMN "id" DROP DEFAULT`,
    );
  }

  public async down(queryRunner: QueryRunner): Promise<void> {
    await queryRunner.query(
      `ALTER TABLE "personal_records" ALTER COLUMN "id" SET DEFAULT gen_random_uuid()`,
    );
    await queryRunner.query(
      `ALTER TABLE "movements" ALTER COLUMN "id" SET DEFAULT gen_random_uuid()`,
    );
  }
}
