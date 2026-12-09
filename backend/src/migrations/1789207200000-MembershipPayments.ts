import { MigrationInterface, QueryRunner } from 'typeorm';

/** The payment record: one row per payment an owner logs for a member. */
export class MembershipPayments1789207200000 implements MigrationInterface {
  name = 'MembershipPayments1789207200000';

  public async up(queryRunner: QueryRunner): Promise<void> {
    await queryRunner.query(
      `CREATE TABLE "membership_payments" ("id" uuid NOT NULL, "gymId" uuid NOT NULL, "gymMembershipId" uuid NOT NULL, "athleteMembershipPlanId" uuid NOT NULL, "membershipPlanId" uuid NOT NULL, "amountCents" integer NOT NULL, "method" character varying NOT NULL, "paidAt" TIMESTAMP NOT NULL, "periodStart" TIMESTAMP, "periodEnd" TIMESTAMP, "source" character varying NOT NULL DEFAULT 'manual', "recordedByUserId" uuid NOT NULL, "createdAt" TIMESTAMP NOT NULL DEFAULT now(), "idempotencyKey" character varying NOT NULL, "voidedAt" TIMESTAMP, "voidedByUserId" uuid, "voidReason" character varying, CONSTRAINT "PK_52b7d19d02434346f8eaa6cdd04" PRIMARY KEY ("id"))`,
    );
    await queryRunner.query(
      `CREATE INDEX "IDX_f85871bb421987349188973741" ON "membership_payments" ("gymId", "paidAt")`,
    );
    await queryRunner.query(
      `CREATE INDEX "IDX_fe47d173e7fa70e76076ec4591" ON "membership_payments" ("gymMembershipId")`,
    );
    await queryRunner.query(
      `CREATE UNIQUE INDEX "IDX_bc2061b1cf898f13e4f2d0c81d" ON "membership_payments" ("gymId", "idempotencyKey")`,
    );
    await queryRunner.query(
      `ALTER TABLE "membership_payments" ADD CONSTRAINT "FK_b398e69287ff1075d5c354c366c" FOREIGN KEY ("gymId") REFERENCES "gyms"("id") ON DELETE NO ACTION ON UPDATE NO ACTION`,
    );
    await queryRunner.query(
      `ALTER TABLE "membership_payments" ADD CONSTRAINT "FK_fe47d173e7fa70e76076ec4591e" FOREIGN KEY ("gymMembershipId") REFERENCES "gym_memberships"("id") ON DELETE NO ACTION ON UPDATE NO ACTION`,
    );
  }

  public async down(queryRunner: QueryRunner): Promise<void> {
    await queryRunner.query(`DROP TABLE "membership_payments"`);
  }
}
