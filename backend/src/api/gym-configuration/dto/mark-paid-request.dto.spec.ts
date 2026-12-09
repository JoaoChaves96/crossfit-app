import { plainToInstance } from 'class-transformer';
import { validate } from 'class-validator';
import { v4 as uuid } from 'uuid';
import { MarkPaidRequestDto } from './mark-paid-request.dto';

const check = (extra: object = {}) =>
  validate(
    plainToInstance(MarkPaidRequestDto, {
      method: 'cash',
      idempotencyKey: uuid(),
      ...extra,
    }),
  );

describe('MarkPaidRequestDto', () => {
  it('accepts a real date and the largest int amount', async () => {
    expect(
      await check({ paidAt: '2026-02-20T00:00:00.000Z', amountCents: 2147483647 }),
    ).toHaveLength(0);
  });

  it.each([
    ['an impossible calendar date', { paidAt: '2026-02-30T00:00:00.000Z' }],
    ['an amount above int range', { amountCents: 2147483648 }],
    ['a negative amount', { amountCents: -1 }],
  ])('rejects %s', async (_n, extra) => {
    expect((await check(extra)).length).toBeGreaterThan(0);
  });
});
