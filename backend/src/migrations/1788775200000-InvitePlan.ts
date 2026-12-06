import { MigrationInterface, QueryRunner } from 'typeorm';

export class InvitePlan1788775200000 implements MigrationInterface {
  name = 'InvitePlan1788775200000';

  public async up(queryRunner: QueryRunner): Promise<void> {
    await queryRunner.query(`ALTER TABLE "invites" ADD "membershipPlanId" uuid`);
  }

  public async down(queryRunner: QueryRunner): Promise<void> {
    await queryRunner.query(`ALTER TABLE "invites" DROP COLUMN "membershipPlanId"`);
  }
}
