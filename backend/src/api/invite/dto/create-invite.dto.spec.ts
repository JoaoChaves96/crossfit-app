import { plainToInstance } from 'class-transformer';
import { validate } from 'class-validator';
import { CreateInviteDto } from './create-invite.dto';

const errorsFor = (body: object) =>
  validate(plainToInstance(CreateInviteDto, body));

describe('CreateInviteDto locale', () => {
  const base = { inviteeEmail: 'a@example.com' };

  it.each([[undefined], ['en'], ['pt-PT']])('accepts %p', async (locale) => {
    expect(await errorsFor({ ...base, locale })).toHaveLength(0);
  });

  it.each([['ja'], [null], ['']])('rejects %p', async (locale) => {
    expect(await errorsFor({ ...base, locale })).not.toHaveLength(0);
  });
});
