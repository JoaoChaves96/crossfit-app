import { MigrationInterface, QueryRunner } from 'typeorm';

export class UserAvatarKey1788429600000 implements MigrationInterface {
  name = 'UserAvatarKey1788429600000';

  public async up(queryRunner: QueryRunner): Promise<void> {
    await queryRunner.query(
      `ALTER TABLE "users" ADD "avatarKey" character varying`,
    );
  }

  public async down(queryRunner: QueryRunner): Promise<void> {
    await queryRunner.query(`ALTER TABLE "users" DROP COLUMN "avatarKey"`);
  }
}
