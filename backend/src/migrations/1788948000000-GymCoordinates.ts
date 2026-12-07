import { MigrationInterface, QueryRunner } from 'typeorm';

export class GymCoordinates1788948000000 implements MigrationInterface {
  name = 'GymCoordinates1788948000000';

  public async up(queryRunner: QueryRunner): Promise<void> {
    await queryRunner.query(
      `ALTER TABLE "gyms" ADD "latitude" double precision, ADD "longitude" double precision`,
    );
  }

  public async down(queryRunner: QueryRunner): Promise<void> {
    await queryRunner.query(
      `ALTER TABLE "gyms" DROP COLUMN "latitude", DROP COLUMN "longitude"`,
    );
  }
}
