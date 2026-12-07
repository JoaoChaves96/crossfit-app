import { Test, TestingModule } from '@nestjs/testing';
import { INestApplication, ValidationPipe } from '@nestjs/common';
import request from 'supertest';
import { DataSource } from 'typeorm';
import { v4 as uuidv4 } from 'uuid';
import { AppModule } from '../src/app.module';
import { generateTestToken } from './helpers/jwt.helper';
import { listenOnEphemeralPort } from './helpers/listen';

/**
 * Find-a-box search E2E — GET /api/gyms/search?q=
 *
 * The one deliberate cross-gym read: any logged-in user may search, and only
 * gyms that are `listed = true AND status = 'active'` come back, as a fixed
 * public projection { id, name, description, location, logoUrl }.
 *
 * Every fixture name carries a per-run token so rows left by other specs (or a
 * previous run) can never match.
 */
describe('Gym search (e2e)', () => {
  let app: INestApplication;
  let dataSource: DataSource;

  const T = uuidv4().replace(/-/g, '').slice(0, 10); // lowercase hex, unique per run
  const T2 = uuidv4().replace(/-/g, '').slice(0, 10); // for the 21-gym cap fixture

  const ownerUserId = uuidv4();
  const noGymUserId = uuidv4();
  const gymIds: string[] = [];

  const noGymToken = generateTestToken({
    id: noGymUserId,
    email: `no-gym-${T}@test.local`,
    gymId: '',
    role: '',
  });

  async function seedGym(
    name: string,
    location: string,
    listed: boolean,
    status: 'active' | 'pending_approval' | 'suspended',
    description: string | null = 'A box',
  ): Promise<string> {
    const id = uuidv4();
    gymIds.push(id);
    await dataSource.query(
      `INSERT INTO gyms (id, name, description, location, "ownerUserId", status, listed, "createdAt", "lastModifiedAt")
       VALUES ($1, $2, $3, $4, $5, $6, $7, NOW(), NOW())`,
      [id, name, description, location, ownerUserId, status, listed],
    );
    return id;
  }

  async function search(
    q: string | undefined,
    token: string | null = noGymToken,
  ) {
    const req = request(app.getHttpServer()).get('/api/gyms/search');
    if (q !== undefined) req.query({ q });
    if (token) req.set('Authorization', `Bearer ${token}`);
    return req;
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
       VALUES ($1, $2, 'Search Owner', 'active', NOW()), ($3, $4, 'No Gym User', 'active', NOW())`,
      [
        ownerUserId,
        `owner-${T}@test.local`,
        noGymUserId,
        `no-gym-${T}@test.local`,
      ],
    );

    await seedGym(`${T} Alpha CrossFit`, 'Lisboa', true, 'active', null);
    await seedGym(`${T} Beta Box`, `Porto, ${T}Rd`, true, 'active');
    await seedGym(`${T} Unlisted Box`, 'Faro', false, 'active');
    await seedGym(`${T} Pending Box`, 'Braga', true, 'pending_approval');
    await seedGym(`${T} Suspended Box`, 'Aveiro', true, 'suspended');
    await seedGym(`${T} Gamma_lab`, 'Coimbra', true, 'active');
    await seedGym(`${T} Gammaxlab`, 'Coimbra', true, 'active');
    for (let i = 0; i < 21; i++) {
      await seedGym(
        `${T2} Bulk ${String(i).padStart(2, '0')}`,
        'Setubal',
        true,
        'active',
      );
    }
  }, 30000);

  afterAll(async () => {
    try {
      await dataSource.query('DELETE FROM gyms WHERE id = ANY($1)', [gymIds]);
      await dataSource.query('DELETE FROM users WHERE id IN ($1, $2)', [
        ownerUserId,
        noGymUserId,
      ]);
    } catch {
      // cleanup is best effort; the e2e database is truncated at the start of every run
    }
    if (app) await app.close();
  }, 30000);

  it('returns only listed, active gyms', async () => {
    // The run token matches every fixture gym, so this sees the whole set.
    const res = await search(T);
    const names = (res.body as { name: string }[]).map((g) => g.name);
    expect(res.status).toBe(200);
    expect(names).toEqual(
      expect.arrayContaining([`${T} Alpha CrossFit`, `${T} Beta Box`]),
    );
    expect(names).not.toContain(`${T} Unlisted Box`);
    expect(names).not.toContain(`${T} Pending Box`);
    expect(names).not.toContain(`${T} Suspended Box`);
  });

  it('returns exactly the public projection and nothing else from the row', async () => {
    const res = await search(`${T} Alpha`);
    expect(res.status).toBe(200);
    const body = res.body as Record<string, unknown>[];
    expect(body).toHaveLength(1);
    expect(Object.keys(body[0]).sort()).toEqual([
      'description',
      'id',
      'location',
      'logoUrl',
      'name',
    ]);
    expect(body[0]).toMatchObject({
      name: `${T} Alpha CrossFit`,
      location: 'Lisboa',
      description: null,
      logoUrl: null,
    });
  });

  it('matches name or location, case-insensitively', async () => {
    const byName = await search(`${T} ALPHA`);
    expect((byName.body as { name: string }[]).map((g) => g.name)).toEqual([
      `${T} Alpha CrossFit`,
    ]);
    const byLocation = await search(`${T}rd`);
    expect((byLocation.body as { name: string }[]).map((g) => g.name)).toEqual([
      `${T} Beta Box`,
    ]);
  });

  it('orders results by name', async () => {
    const res = await search(T);
    const names = (res.body as { name: string }[]).map((g) => g.name);
    expect(names).toEqual([...names].sort((a, b) => a.localeCompare(b)));
    expect(names.indexOf(`${T} Alpha CrossFit`)).toBeLessThan(
      names.indexOf(`${T} Beta Box`),
    );
  });

  it('treats % literally', async () => {
    const res = await search('%%');
    expect(res.status).toBe(200);
    expect(res.body).toEqual([]);
  });

  it('treats _ literally', async () => {
    const res = await search(`${T} Gamma_l`);
    expect((res.body as { name: string }[]).map((g) => g.name)).toEqual([
      `${T} Gamma_lab`,
    ]);
  });

  it.each([
    ['one character', 'a'],
    ['one character with padding', '  a  '],
    ['only spaces', '    '],
    ['more than 100 characters', 'x'.repeat(101)],
  ])('400 for q with %s', async (_label, q) => {
    expect((await search(q)).status).toBe(400);
  });

  it('400 when q is missing', async () => {
    expect((await search(undefined)).status).toBe(400);
  });

  it('401 without a token', async () => {
    expect((await search(`${T}`, null)).status).toBe(401);
  });

  it('200 for a user with no gym membership', async () => {
    expect((await search(`${T} Alpha`)).status).toBe(200);
  });

  it('returns at most 20 results', async () => {
    const res = await search(`${T2} Bulk`);
    expect(res.status).toBe(200);
    expect(res.body as unknown[]).toHaveLength(20);
  });
});
