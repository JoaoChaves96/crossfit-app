import { MigrationInterface, QueryRunner } from 'typeorm';

export class SocialLoginUniqueIndex1788688800000 implements MigrationInterface {
  name = 'SocialLoginUniqueIndex1788688800000';

  public async up(queryRunner: QueryRunner): Promise<void> {
    await queryRunner.query(
      `CREATE UNIQUE INDEX "UQ_users_socialLoginId" ON "users" ("socialLoginId") WHERE "socialLoginId" IS NOT NULL`,
    );
  }

  public async down(queryRunner: QueryRunner): Promise<void> {
    await queryRunner.query(`DROP INDEX "UQ_users_socialLoginId"`);
  }
}
