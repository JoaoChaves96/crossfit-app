import { MigrationInterface, QueryRunner } from "typeorm";

export class PerGymTimezone1787997600000 implements MigrationInterface {
    name = 'PerGymTimezone1787997600000'

    public async up(queryRunner: QueryRunner): Promise<void> {
        // NOT NULL with a DEFAULT backfills every existing row in one statement.
        // 'Europe/Lisbon' rather than 'UTC' so existing dev and staging data
        // becomes correct, not merely defined.
        await queryRunner.query(`ALTER TABLE "gyms" ADD "timezone" character varying NOT NULL DEFAULT 'Europe/Lisbon'`);

        // Added nullable, backfilled, then constrained — all in this one
        // migration, so no deploy window exists in which a write path can
        // insert a class without a resolved start.
        await queryRunner.query(`ALTER TABLE "classes" ADD "startsAt" TIMESTAMP WITH TIME ZONE`);

        // Postgres owns the historical DST rules, which avoids a TypeScript
        // data migration. `AT TIME ZONE <zone>` applied to a naive timestamp
        // reads it AS a wall clock in that zone and yields the instant.
        await queryRunner.query(`
            UPDATE "classes" c
            SET "startsAt" = (
                (c."scheduledDate"::text || ' ' || c."scheduledTime"::text)::timestamp
                AT TIME ZONE g."timezone"
            )
            FROM "gyms" g
            WHERE g."id" = c."gymId"
        `);

        await queryRunner.query(`ALTER TABLE "classes" ALTER COLUMN "startsAt" SET NOT NULL`);
    }

    public async down(queryRunner: QueryRunner): Promise<void> {
        await queryRunner.query(`ALTER TABLE "classes" DROP COLUMN "startsAt"`);
        await queryRunner.query(`ALTER TABLE "gyms" DROP COLUMN "timezone"`);
    }

}
