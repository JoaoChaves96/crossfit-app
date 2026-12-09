import { plainToInstance } from 'class-transformer';
import { validate } from 'class-validator';
import { v4 as uuid } from 'uuid';
import { MarkMembershipsPaidRequestDto } from './mark-memberships-paid-request.dto';

const check = (membershipIds: unknown, extra: object = {}) =>
  validate(
    plainToInstance(MarkMembershipsPaidRequestDto, {
      membershipIds,
      method: 'cash',
      idempotencyKey: uuid(),
      ...extra,
    }),
  );
const ids = (n: number) => Array.from({ length: n }, () => uuid());

describe('MarkMembershipsPaidRequestDto', () => {
  it.each([1, 200])('accepts %i ids', async (n) => {
    expect(await check(ids(n))).toHaveLength(0);
  });

  it.each([
    ['none', []],
    ['201 ids', ids(201)],
    ['a non-uuid', ['nope']],
    ['duplicates', (() => { const a = uuid(); return [a, a]; })()],
  ])('rejects %s', async (_n, value) => {
    expect((await check(value)).length).toBeGreaterThan(0);
  });

  it('rejects an impossible calendar date and accepts a real one', async () => {
    expect(
      (await check(ids(1), { paidAt: '2026-02-30T00:00:00.000Z' })).length,
    ).toBeGreaterThan(0);
    expect(await check(ids(1), { paidAt: '2026-02-20T00:00:00.000Z' })).toHaveLength(0);
  });
});
