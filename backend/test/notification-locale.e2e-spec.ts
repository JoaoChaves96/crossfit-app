import { Test, TestingModule } from '@nestjs/testing';
import { INestApplication } from '@nestjs/common';
import request from 'supertest';
import { App } from 'supertest/types';
import { AppModule } from '../src/app.module';
import { DataSource } from 'typeorm';
import { v4 as uuid } from 'uuid';
import { generateTestToken } from './helpers/jwt.helper';
import { listenOnEphemeralPort } from './helpers/listen';

/** GET /api/me/notifications renders in the reader's language, at read time. */
describe('GET /api/me/notifications locale', () => {
  let app: INestApplication<App>;
  let dataSource: DataSource;

  const gymId = uuid();
  const ownerId = uuid();
  const ptId = uuid();
  const nullId = uuid();
  const userIds = [ownerId, ptId, nullId];

  const get = (id: string) =>
    request(app.getHttpServer())
      .get('/api/me/notifications')
      .set(
        'Authorization',
        `Bearer ${generateTestToken({ id, email: `${id}@nl.test`, gymId, role: 'athlete' })}`,
      );

  beforeAll(async () => {
    const moduleFixture: TestingModule = await Test.createTestingModule({
      imports: [AppModule],
    }).compile();
    app = moduleFixture.createNestApplication();
    await listenOnEphemeralPort(app);
    dataSource = moduleFixture.get(DataSource);

    for (const [id, locale] of [
      [ownerId, null],
      [ptId, 'pt-PT'],
      [nullId, null],
    ] as const) {
      await dataSource.query(
        `INSERT INTO users (id, email, name, status, locale, "createdAt")
         VALUES ($1, $2, $3, 'active', $4, NOW())`,
        [id, `${id}@nl.test`, `NL ${id.slice(0, 6)}`, locale],
      );
    }
    await dataSource.query(
      `INSERT INTO gyms (id, name, description, location, "ownerUserId", status, "createdAt", "lastModifiedAt")
       VALUES ($1, 'NL Box', NULL, 'Lisbon', $2, 'active', NOW(), NOW())`,
      [gymId, ownerId],
    );
    for (const u of [ptId, nullId]) {
      const rows: Array<[string, string, string, object]> = [
        [
          'class_cancelled',
          'Class Cancelled',
          'WOD at 18:30 on 2026-06-01',
          {
            classId: uuid(),
            classTypeName: 'WOD',
            scheduledDate: '2026-06-01',
            scheduledTime: '18:30',
          },
        ],
        ['class_cancelled', 'Legacy Title', 'Legacy body', { classId: uuid() }],
        ['announcement', 'Box', 'Hello team', {}],
      ];
      for (const [type, title, body, data] of rows) {
        await dataSource.query(
          `INSERT INTO notifications (id, "userId", "gymId", type, title, body, data, read, "createdAt")
           VALUES ($1, $2, $3, $4, $5, $6, $7, false, NOW())`,
          [uuid(), u, gymId, type, title, body, JSON.stringify(data)],
        );
      }
    }
  });

  afterAll(async () => {
    await dataSource.query(`DELETE FROM notifications WHERE "gymId" = $1`, [
      gymId,
    ]);
    await dataSource.query(`DELETE FROM gyms WHERE id = $1`, [gymId]);
    await dataSource.query(`DELETE FROM users WHERE id = ANY($1)`, [userIds]);
    await app.close();
  });

  const byType = (items: any[], title: string) =>
    items.find((i) => i.type === title);

  it('renders Portuguese for a pt-PT user, keeping legacy rows and announcements as stored', async () => {
    const res = await get(ptId).expect(200);
    const titles = res.body.items.map((i: any) => i.title);
    expect(titles).toEqual(
      expect.arrayContaining(['Aula cancelada', 'Legacy Title', 'Box']),
    );
    expect(
      res.body.items.find((i: any) => i.title === 'Aula cancelada').body,
    ).toContain('às 18:30');
    expect(
      res.body.items.find((i: any) => i.type === 'announcement').body,
    ).toBe('Hello team');
    expect(Object.keys(res.body.items[0]).sort()).toEqual(
      [
        'body',
        'createdAt',
        'data',
        'gymId',
        'id',
        'read',
        'title',
        'type',
        'userId',
      ].sort(),
    );
    expect(byType(res.body.items, 'class_cancelled')).toBeDefined();
  });

  it('renders English for a null-locale user', async () => {
    const res = await get(nullId).expect(200);
    const rendered = res.body.items.find((i: any) => i.data.classTypeName);
    expect(rendered.title).toBe('Class Cancelled');
    expect(rendered.body).toBe('WOD at 18:30 on Jun 1, 2026');
  });
});
