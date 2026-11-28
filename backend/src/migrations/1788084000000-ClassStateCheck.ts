import { MigrationInterface, QueryRunner } from "typeorm";

export class ClassStateCheck1788084000000 implements MigrationInterface {
    name = 'ClassStateCheck1788084000000'

    public async up(queryRunner: QueryRunner): Promise<void> {
        // ADD CONSTRAINT validates every existing row, so a stray state value fails
        // this migration (and the Fly release) loudly instead of being grandfathered.
        await queryRunner.query(`ALTER TABLE "classes" ADD CONSTRAINT "CK_classes_state" CHECK ("state" IN ('published', 'booking_closed', 'in_progress', 'completed', 'archived'))`);
    }

    public async down(queryRunner: QueryRunner): Promise<void> {
        await queryRunner.query(`ALTER TABLE "classes" DROP CONSTRAINT "CK_classes_state"`);
    }

}
