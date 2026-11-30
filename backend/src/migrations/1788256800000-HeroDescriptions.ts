import { MigrationInterface, QueryRunner } from 'typeorm';

// Line 1 is the format, then one movement per line with the load last. Loads are the CrossFit
// lb prescriptions (men/women) converted to kg, as in the Girls. Source: crossfit.com/benchmark/<name>.
export const HERO_DESCRIPTIONS: [string, string][] = [
  [
    'Josh',
    'For time\n21 Overhead squats 43/30 kg\n42 Pull-ups\n15 Overhead squats 43/30 kg\n30 Pull-ups\n9 Overhead squats 43/30 kg\n18 Pull-ups',
  ],
  ['Badger', '3 rounds for time\n30 Squat cleans 43/30 kg\n30 Pull-ups\nRun 800 m'],
  [
    'Daniel',
    'For time\n50 Pull-ups\nRun 400 m\n21 Thrusters 43/30 kg\nRun 800 m\n21 Thrusters 43/30 kg\nRun 400 m\n50 Pull-ups',
  ],
  [
    'Tommy V',
    'For time\n21 Thrusters 52/34 kg\n12 Rope climbs\n15 Thrusters 52/34 kg\n9 Rope climbs\n9 Thrusters 52/34 kg\n6 Rope climbs',
  ],
  [
    'Holleyman',
    '30 rounds for time\n5 Wall balls 9/6 kg\n3 Handstand push-ups\n1 Power clean 102/70 kg',
  ],
  [
    'Kalsu',
    '100 Thrusters 61/43 kg for time\n5 Burpees at the start and at the top of every minute',
  ],
  [
    'Hansen',
    '5 rounds for time\n30 Kettlebell swings 32/24 kg\n30 Burpees\n30 GHD sit-ups',
  ],
];

export class HeroDescriptions1788256800000 implements MigrationInterface {
  name = 'HeroDescriptions1788256800000';

  public async up(queryRunner: QueryRunner): Promise<void> {
    for (const [name, description] of HERO_DESCRIPTIONS) {
      // Only fill a gap; never overwrite text someone has since edited.
      await queryRunner.query(
        `UPDATE "movements" SET "description" = $2 WHERE "name" = $1 AND "description" IS NULL`,
        [name, description],
      );
    }
  }

  public async down(queryRunner: QueryRunner): Promise<void> {
    for (const [name, description] of HERO_DESCRIPTIONS) {
      await queryRunner.query(
        `UPDATE "movements" SET "description" = NULL WHERE "name" = $1 AND "description" = $2`,
        [name, description],
      );
    }
  }
}
