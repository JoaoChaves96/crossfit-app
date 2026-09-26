import { validate } from 'class-validator';
import { IsIanaTimeZone } from './is-iana-time-zone.validator';

class Subject {
  @IsIanaTimeZone()
  timezone: string;
}

describe('IsIanaTimeZone', () => {
  it('accepts a real IANA zone', async () => {
    const subject = new Subject();
    subject.timezone = 'Europe/Lisbon';
    expect(await validate(subject)).toHaveLength(0);
  });

  it('rejects a typo, an offset, and a non-string', async () => {
    for (const value of ['Europe/Lisboa', '+01:00', 42 as unknown as string]) {
      const subject = new Subject();
      subject.timezone = value;
      const errors = await validate(subject);
      expect(errors).toHaveLength(1);
      expect(errors[0].constraints?.isIanaTimeZone).toMatch(/IANA/i);
    }
  });
});
