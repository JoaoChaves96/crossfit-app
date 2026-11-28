import { DataSource } from 'typeorm';
import { v4 as uuidv4 } from 'uuid';
import { e2eDataSource } from './helpers/e2e-database';
import { CLASS_STATES } from '../src/domain/class/entities/class.entity';

/**
 * `classes.state` is a varchar; TypeORM's `enum:` is metadata with no Postgres
 * type behind it. CK_classes_state is what makes the database itself refuse a
 * state outside the lifecycle, including from raw SQL (the seed script, a
 * psql session) that never goes through the application's state machine.
 */
describe('classes.state CHECK constraint (e2e)', () => {
  let ds: DataSource;
  const ownerId = uuidv4();
  const gymId = uuidv4();
  const spaceId = uuidv4();
  const classTypeId = uuidv4();

  const insertClass = (id: string, state: string) =>
    ds.query(
      `INSERT INTO classes (
         id, "gymId", "classTypeId", "coachUserId", "spaceId", "scheduledDate", "scheduledTime",
         capacity, state, loggable, "startsAt", "createdAt", "lastModifiedAt"
       ) VALUES ($1, $2, $3, $4, $5, '2099-01-01', '10:00', 10, $6, false,
         '2099-01-01 10:00'::timestamp AT TIME ZONE 'Europe/Lisbon', NOW(), NOW())`,
      [id, gymId, classTypeId, ownerId, spaceId, state],
    );

  beforeAll(async () => {
    ds = e2eDataSource();
    await ds.initialize();
    await ds.query(
      `INSERT INTO users (id, email, name, status, "createdAt")
       VALUES ($1, $2, 'State Check Owner', 'active', NOW())`,
      [ownerId, `state-check-${uuidv4()}@test.local`],
    );
    await ds.query(
      `INSERT INTO gyms (id, name, description, location, "ownerUserId", status, "createdAt", "lastModifiedAt")
       VALUES ($1, 'State Check Gym', 'desc', 'Lisbon', $2, 'active', NOW(), NOW())`,
      [gymId, ownerId],
    );
    await ds.query(
      `INSERT INTO spaces (id, "gymId", name, "baseCapacity") VALUES ($1, $2, 'S', 10)`,
      [spaceId, gymId],
    );
    await ds.query(
      `INSERT INTO class_types (id, "gymId", name, "resultMetrics", loggable)
       VALUES ($1, $2, 'WOD', 'none', false)`,
      [classTypeId, gymId],
    );
  }, 30000);

  afterAll(async () => {
    if (!ds?.isInitialized) return;
    await ds.query(`DELETE FROM classes WHERE "gymId" = $1`, [gymId]);
    await ds.query(`DELETE FROM class_types WHERE "gymId" = $1`, [gymId]);
    await ds.query(`DELETE FROM spaces WHERE "gymId" = $1`, [gymId]);
    await ds.query(`DELETE FROM gyms WHERE id = $1`, [gymId]);
    await ds.query(`DELETE FROM users WHERE id = $1`, [ownerId]);
    await ds.destroy();
  });

  it.each([...CLASS_STATES])('accepts the lifecycle state %s', async (state) => {
    await expect(insertClass(uuidv4(), state)).resolves.toBeDefined();
  });

  it('rejects an unknown state on insert with a check violation', async () => {
    await expect(insertClass(uuidv4(), 'bogus')).rejects.toMatchObject({
      code: '23514',
      constraint: 'CK_classes_state',
    });
  });

  it('rejects an unknown state on update with a check violation', async () => {
    const id = uuidv4();
    await insertClass(id, 'published');

    await expect(
      ds.query(`UPDATE classes SET state = 'cancelled' WHERE id = $1`, [id]),
    ).rejects.toMatchObject({ code: '23514', constraint: 'CK_classes_state' });
  });
});
