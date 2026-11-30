import { MigrationInterface, QueryRunner } from 'typeorm';

// [name, category, scoreType, description]. A null description means "not yet verified".
// Description format: one piece per line. Line 1 is the FORMAT (e.g. "21-15-9 for time",
// "AMRAP 20 minutes"); each following line is one movement, load as trailing token(s).
export const MOVEMENTS: [string, string, string, string | null][] = [
  ['Back Squat', 'weightlifting', 'load', null],
  ['Front Squat', 'weightlifting', 'load', null],
  ['Deadlift', 'weightlifting', 'load', null],
  ['Snatch', 'weightlifting', 'load', null],
  ['Clean', 'weightlifting', 'load', null],
  ['Clean and Jerk', 'weightlifting', 'load', null],
  ['Power Clean', 'weightlifting', 'load', null],
  ['Power Snatch', 'weightlifting', 'load', null],
  ['Squat Clean', 'weightlifting', 'load', null],
  ['Squat Snatch', 'weightlifting', 'load', null],
  ['Push Press', 'weightlifting', 'load', null],
  ['Push Jerk', 'weightlifting', 'load', null],
  ['Split Jerk', 'weightlifting', 'load', null],
  ['Strict Shoulder Press', 'weightlifting', 'load', null],
  ['Bench Press', 'weightlifting', 'load', null],

  [
    'Fran',
    'girls',
    'time',
    '21-15-9 for time\nThrusters 43/30 kg\nPull-ups',
  ],
  [
    'Cindy',
    'girls',
    'rounds_reps',
    'AMRAP 20 minutes\n5 Pull-ups\n10 Push-ups\n15 Air squats',
  ],
  ['Grace', 'girls', 'time', 'For time\n30 Clean and jerks 61/43 kg'],
  ['Isabel', 'girls', 'time', 'For time\n30 Snatches 61/43 kg'],
  [
    'Helen',
    'girls',
    'time',
    '3 rounds for time\nRun 400 m\n21 Kettlebell swings 24/16 kg\n12 Pull-ups',
  ],
  [
    'Diane',
    'girls',
    'time',
    '21-15-9 for time\nDeadlifts 102/70 kg\nHandstand push-ups',
  ],
  [
    'Elizabeth',
    'girls',
    'time',
    '21-15-9 for time\nCleans 61/43 kg\nRing dips',
  ],
  [
    'Annie',
    'girls',
    'time',
    '50-40-30-20-10 for time\nDouble-unders\nSit-ups',
  ],
  ['Karen', 'girls', 'time', 'For time\n150 Wall balls 9/6 kg'],
  [
    'Jackie',
    'girls',
    'time',
    'For time\nRow 1000 m\n50 Thrusters 20/15 kg\n30 Pull-ups',
  ],
  [
    'Nancy',
    'girls',
    'time',
    '5 rounds for time\nRun 400 m\n15 Overhead squats 43/30 kg',
  ],
  [
    'Angie',
    'girls',
    'time',
    'For time\n100 Pull-ups\n100 Push-ups\n100 Sit-ups\n100 Air squats',
  ],
  [
    'Barbara',
    'girls',
    'time',
    '5 rounds for time\n20 Pull-ups\n30 Push-ups\n40 Sit-ups\n50 Air squats\nRest 3 minutes between rounds',
  ],
  [
    'Chelsea',
    'girls',
    'rounds_reps',
    'EMOM 30 minutes\n5 Pull-ups\n10 Push-ups\n15 Air squats',
  ],
  [
    'Mary',
    'girls',
    'rounds_reps',
    'AMRAP 20 minutes\n5 Handstand push-ups\n10 Pistols\n15 Pull-ups',
  ],

  [
    'Murph',
    'heroes',
    'time',
    'For time\nRun 1 mile\n100 Pull-ups\n200 Push-ups\n300 Air squats\nRun 1 mile\nWear a 9/6 kg vest',
  ],
  [
    'DT',
    'heroes',
    'time',
    '5 rounds for time\n12 Deadlifts 70/47 kg\n9 Hang power cleans 70/47 kg\n6 Push jerks 70/47 kg',
  ],
  [
    'Michael',
    'heroes',
    'time',
    '3 rounds for time\nRun 800 m\n50 Back extensions\n50 Sit-ups',
  ],
  [
    'Nate',
    'heroes',
    'rounds_reps',
    'AMRAP 20 minutes\n2 Muscle-ups\n4 Handstand push-ups\n8 Kettlebell swings 32/24 kg',
  ],
  [
    'Chad',
    'heroes',
    'time',
    'For time\n1000 Box step-ups 51 cm\nWear a 9/6 kg vest',
  ],
  ['Jerry', 'heroes', 'time', 'For time\nRun 1 mile\nRow 2000 m\nRun 1 mile'],
  ['Josh', 'heroes', 'time', null],
  ['Badger', 'heroes', 'time', null],
  ['Daniel', 'heroes', 'time', null],
  ['Randy', 'heroes', 'time', 'For time\n75 Power snatches 34/25 kg'],
  [
    'JT',
    'heroes',
    'time',
    '21-15-9 for time\nHandstand push-ups\nRing dips\nPush-ups',
  ],
  ['Tommy V', 'heroes', 'time', null],
  ['Holleyman', 'heroes', 'time', null],
  ['Kalsu', 'heroes', 'time', null],
  ['Hansen', 'heroes', 'time', null],
];

export class PersonalRecords1788170400000 implements MigrationInterface {
  name = 'PersonalRecords1788170400000';

  public async up(queryRunner: QueryRunner): Promise<void> {
    await queryRunner.query(`
      CREATE TABLE "movements" (
        "id" uuid NOT NULL DEFAULT gen_random_uuid(),
        "name" character varying NOT NULL,
        "category" character varying NOT NULL,
        "scoreType" character varying NOT NULL,
        "description" character varying,
        CONSTRAINT "PK_movements" PRIMARY KEY ("id"),
        CONSTRAINT "UQ_movements_name" UNIQUE ("name"),
        CONSTRAINT "CK_movements_category" CHECK ("category" IN ('weightlifting', 'girls', 'heroes')),
        CONSTRAINT "CK_movements_scoreType" CHECK ("scoreType" IN ('load', 'time', 'rounds_reps'))
      )
    `);

    await queryRunner.query(`
      CREATE TABLE "personal_records" (
        "id" uuid NOT NULL DEFAULT gen_random_uuid(),
        "userId" uuid NOT NULL,
        "movementId" uuid NOT NULL,
        "reps" smallint,
        "weightKg" numeric(6,2),
        "scaling" character varying,
        "timeSeconds" integer,
        "rounds" smallint,
        "repsInFinal" smallint,
        "note" character varying(500),
        "loggedAt" TIMESTAMP NOT NULL DEFAULT now(),
        CONSTRAINT "PK_personal_records" PRIMARY KEY ("id"),
        CONSTRAINT "FK_personal_records_user" FOREIGN KEY ("userId") REFERENCES "users"("id") ON DELETE CASCADE,
        CONSTRAINT "FK_personal_records_movement" FOREIGN KEY ("movementId") REFERENCES "movements"("id"),
        CONSTRAINT "CK_personal_records_reps" CHECK ("reps" IS NULL OR ("reps" >= 1 AND "reps" <= 10)),
        CONSTRAINT "CK_personal_records_weightKg" CHECK ("weightKg" IS NULL OR "weightKg" > 0),
        CONSTRAINT "CK_personal_records_timeSeconds" CHECK ("timeSeconds" IS NULL OR "timeSeconds" > 0),
        CONSTRAINT "CK_personal_records_rounds" CHECK ("rounds" IS NULL OR "rounds" >= 0),
        CONSTRAINT "CK_personal_records_repsInFinal" CHECK ("repsInFinal" IS NULL OR "repsInFinal" >= 0),
        CONSTRAINT "CK_personal_records_scaling" CHECK ("scaling" IS NULL OR "scaling" IN ('rx', 'scaled'))
      )
    `);

    await queryRunner.query(
      `CREATE INDEX "IDX_personal_records_user_movement" ON "personal_records" ("userId", "movementId")`,
    );
    await queryRunner.query(
      `CREATE INDEX "IDX_personal_records_user_logged_desc" ON "personal_records" ("userId", "loggedAt")`,
    );

    for (const [name, category, scoreType, description] of MOVEMENTS) {
      await queryRunner.query(
        `INSERT INTO "movements" ("name", "category", "scoreType", "description")
         VALUES ($1, $2, $3, $4)
         ON CONFLICT ("name") DO NOTHING`,
        [name, category, scoreType, description],
      );
    }
  }

  public async down(queryRunner: QueryRunner): Promise<void> {
    await queryRunner.query(`DROP TABLE "personal_records"`);
    await queryRunner.query(`DROP TABLE "movements"`);
  }
}
