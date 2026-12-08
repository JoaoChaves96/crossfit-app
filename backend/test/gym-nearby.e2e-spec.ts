import { Test, TestingModule } from '@nestjs/testing';
import { INestApplication, ValidationPipe } from '@nestjs/common';
import request from 'supertest';
import { DataSource } from 'typeorm';
import { v4 as uuidv4 } from 'uuid';
import { AppModule } from '../src/app.module';
import { generateTestToken } from './helpers/jwt.helper';
import { listenOnEphemeralPort } from './helpers/listen';

/**
 * Find-a-box nearby E2E — POST /api/gyms/nearby
 *
 * The second deliberate cross-gym read: listed AND active gyms that have a pin,
 * nearest first, as a fixed public projection plus the distance. Every fixture
 * name carries a per-run token so rows from other specs can never match; the
 * positions are chosen so no other spec's gyms (none have pins) can interfere.
 */
describe('Gym nearby (e2e)', () => {
  let app: INestApplication;
  let dataSource: DataSource;

  const T = uuidv4().replace(/-/g, '').slice(0, 10);
  const ownerUserId = uuidv4();
  const noGymUserId = uuidv4();
  const gymIds: string[] = [];

  const noGymToken = generateTestToken({
    id: noGymUserId,
    email: `no-gym-${T}@test.local`,
    gymId: '',
    role: '',
  });

  // Lisbon city centre: the searcher in most tests.
  const LISBON = { latitude: 38.7223, longitude: -9.1393 };

  async function seedGym(
    name: string,
    latitude: number | null,
    longitude: number | null,
    opts: {
      listed?: boolean;
      status?: 'active' | 'pending_approval' | 'suspended';
    } = {},
  ): Promise<string> {
    const id = uuidv4();
    gymIds.push(id);
    await dataSource.query(
      `INSERT INTO gyms (id, name, description, location, "ownerUserId", status, listed, latitude, longitude, "createdAt", "lastModifiedAt")
       VALUES ($1, $2, 'A box', 'Somewhere', $3, $4, $5, $6, $7, NOW(), NOW())`,
      [
        id,
        name,
        ownerUserId,
        opts.status ?? 'active',
        opts.listed ?? true,
        latitude,
        longitude,
      ],
    );
    return id;
  }

  type Row = { name: string; distanceKm: number } & Record<string, unknown>;

  function nearby(body: unknown, token: string | null = noGymToken) {
    const req = request(app.getHttpServer()).post('/api/gyms/nearby');
    if (token) req.set('Authorization', `Bearer ${token}`);
    return req.send(body as object);
  }

  async function names(body: unknown): Promise<string[]> {
    const res = await nearby(body);
    expect(res.status).toBe(200);
    return (res.body as Row[]).map((g) => g.name);
  }

  beforeAll(async () => {
    const moduleFixture: TestingModule = await Test.createTestingModule({
      imports: [AppModule],
    }).compile();
    app = moduleFixture.createNestApplication();
    app.useGlobalPipes(new ValidationPipe({ whitelist: true }));
    await listenOnEphemeralPort(app);
    dataSource = moduleFixture.get(DataSource);

    await dataSource.query(
      `INSERT INTO users (id, email, name, status, "createdAt")
       VALUES ($1, $2, 'Nearby Owner', 'active', NOW()), ($3, $4, 'No Gym User', 'active', NOW())`,
      [
        ownerUserId,
        `owner-${T}@test.local`,
        noGymUserId,
        `no-gym-${T}@test.local`,
      ],
    );

    // Around Lisbon.
    await seedGym(`${T} Far Porto`, 41.1579, -8.6291); // ~274 km
    await seedGym(`${T} Mid Setubal`, 38.5244, -8.8882); // ~40 km
    await seedGym(`${T} Close Cascais`, 38.6979, -9.4215); // ~25 km
    await seedGym(`${T} Here`, LISBON.latitude, LISBON.longitude); // 0 km
    await seedGym(`${T} Tie B`, 38.75, -9.1); // same point as Tie A
    await seedGym(`${T} Tie A`, 38.75, -9.1);
    // Never returned, however close.
    await seedGym(`${T} Unlisted`, 38.7224, -9.1394, { listed: false });
    await seedGym(`${T} Pending`, 38.7224, -9.1394, {
      status: 'pending_approval',
    });
    await seedGym(`${T} Suspended`, 38.7224, -9.1394, { status: 'suspended' });
    await seedGym(`${T} No Pin`, null, null);
    // Across the date line, ~11 km apart.
    await seedGym(`${T} Dateline West`, 0, -179.95);
    // 51 boxes at a point far from Lisbon, for the cap.
    for (let i = 0; i < 51; i++) {
      await seedGym(`${T} Bulk ${String(i).padStart(2, '0')}`, 10, 10);
    }
  }, 60000);

  afterAll(async () => {
    try {
      await dataSource.query('DELETE FROM gyms WHERE id = ANY($1)', [gymIds]);
      await dataSource.query('DELETE FROM users WHERE id IN ($1, $2)', [
        ownerUserId,
        noGymUserId,
      ]);
    } catch {
      // best effort; the e2e database is truncated at the start of every run
    }
    if (app) await app.close();
  }, 30000);

  it('returns listed, active, pinned boxes within the radius, nearest first', async () => {
    const result = (await names({ ...LISBON })).filter((n) => n.startsWith(T));
    expect(result).toEqual([
      `${T} Here`,
      `${T} Tie A`,
      `${T} Tie B`,
      `${T} Close Cascais`,
      `${T} Mid Setubal`,
    ]);
  });

  it('never returns an unlisted, pending, suspended or unpinned box', async () => {
    const result = await names({ ...LISBON, radiusKm: 200 });
    for (const excluded of ['Unlisted', 'Pending', 'Suspended', 'No Pin']) {
      expect(result).not.toContain(`${T} ${excluded}`);
    }
  });

  it('the radius is a hard cut, and a bigger one reaches further', async () => {
    const small = await names({ ...LISBON, radiusKm: 30 });
    expect(small).toContain(`${T} Close Cascais`);
    expect(small).not.toContain(`${T} Mid Setubal`);

    const wide = await names({ ...LISBON, radiusKm: 200 });
    expect(wide).not.toContain(`${T} Far Porto`); // 274 km
  });

  it('returns exactly the public projection and a one-decimal distance', async () => {
    const res = await nearby({ ...LISBON });
    const here = (res.body as Row[]).find((g) => g.name === `${T} Here`)!;
    expect(Object.keys(here).sort()).toEqual([
      'description',
      'distanceKm',
      'id',
      'latitude',
      'location',
      'logoUrl',
      'longitude',
      'name',
    ]);
    expect(here.distanceKm).toBe(0);
    expect(here.logoUrl).toBeNull();

    const cascais = (res.body as Row[]).find(
      (g) => g.name === `${T} Close Cascais`,
    )!;
    expect(cascais.distanceKm).toBeGreaterThan(24);
    expect(cascais.distanceKm).toBeLessThan(27);
    expect(Math.round(cascais.distanceKm * 10)).toBe(cascais.distanceKm * 10);
  });

  it("returns a box's avatar as a public URL built from its stored key", async () => {
    await dataSource.query(
      `UPDATE gyms SET "logoKey" = $1 WHERE name = $2`,
      ['gym-logos/x/y.jpg', `${T} Here`],
    );
    const res = await nearby({ ...LISBON });
    const here = (res.body as Row[]).find((g) => g.name === `${T} Here`)!;
    expect(here.logoUrl).toMatch(/gym-logos\/x\/y\.jpg$/);
  });

  it('orders boxes at the same distance by name', async () => {
    const result = (await names({ ...LISBON })).filter((n) =>
      n.includes('Tie'),
    );
    expect(result).toEqual([`${T} Tie A`, `${T} Tie B`]);
  });

  it('returns at most 50 boxes', async () => {
    const res = await nearby({ latitude: 10, longitude: 10 });
    expect(res.status).toBe(200);
    expect(res.body as unknown[]).toHaveLength(50);
  });

  it('finds a box across the date line', async () => {
    const result = await names({ latitude: 0, longitude: 179.95 });
    expect(result).toContain(`${T} Dateline West`);
  });

  it('does not break at the poles', async () => {
    const res = await nearby({ latitude: 90, longitude: 0 });
    expect(res.status).toBe(200);
    expect(res.body).toEqual([]);
  });

  it.each([
    ['latitude above 90', { latitude: 91, longitude: 0 }],
    ['latitude below -90', { latitude: -91, longitude: 0 }],
    ['longitude above 180', { latitude: 0, longitude: 181 }],
    ['longitude below -180', { latitude: 0, longitude: -181 }],
    ['radius above 200', { ...LISBON, radiusKm: 201 }],
    ['radius below 1', { ...LISBON, radiusKm: 0 }],
    ['a non-numeric latitude', { latitude: 'north', longitude: 0 }],
    ['a missing longitude', { latitude: 0 }],
    ['an empty body', {}],
  ])('400 for %s', async (_label, body) => {
    expect((await nearby(body)).status).toBe(400);
  });

  it('401 without a token', async () => {
    expect((await nearby({ ...LISBON }, null)).status).toBe(401);
  });

  it('200 for a user with no gym membership', async () => {
    expect((await nearby({ ...LISBON })).status).toBe(200);
  });
});
