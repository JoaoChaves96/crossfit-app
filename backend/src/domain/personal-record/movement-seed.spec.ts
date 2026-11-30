import { MOVEMENTS } from '../../migrations/1788170400000-PersonalRecords';

describe('PersonalRecords seed descriptions', () => {
  const described = MOVEMENTS.filter(([, , , d]) => d !== null);

  it('keeps the 7 unverified benchmark descriptions null', () => {
    const nullBenchmarks = MOVEMENTS.filter(
      ([, cat, , d]) => cat !== 'weightlifting' && d === null,
    );
    expect(nullBenchmarks).toHaveLength(7);
  });

  it.each(described)(
    '%s has a format line and at least one movement line',
    (_name, _cat, _type, description) => {
      const lines = description!.split('\n');
      expect(lines.length).toBeGreaterThanOrEqual(2);
      expect(lines.every((l) => l.trim().length > 0)).toBe(true);
    },
  );
});
