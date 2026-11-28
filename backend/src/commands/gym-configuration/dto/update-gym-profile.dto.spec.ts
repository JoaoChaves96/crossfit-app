import 'reflect-metadata';
import { plainToInstance } from 'class-transformer';
import { validate } from 'class-validator';
import { UpdateGymProfileDto } from './update-gym-profile.dto';

const errorsFor = (body: object) =>
  validate(plainToInstance(UpdateGymProfileDto, body));

describe('UpdateGymProfileDto timezone', () => {
  it('accepts an omitted timezone', async () => {
    expect(await errorsFor({ name: 'Box' })).toHaveLength(0);
  });

  it('accepts an IANA timezone', async () => {
    expect(await errorsFor({ timezone: 'America/New_York' })).toHaveLength(0);
  });

  // @IsOptional() also skips null, and the column is NOT NULL: null used to
  // reach the database and come back as a 500.
  it('rejects an explicit null', async () => {
    const errors = await errorsFor({ timezone: null });
    expect(errors.map((e) => e.property)).toContain('timezone');
  });
});
