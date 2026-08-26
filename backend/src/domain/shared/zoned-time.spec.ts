import { resolveZonedStart, isValidTimeZone } from './zoned-time';

describe('zoned-time', () => {
  /**
   * The unit run is pinned to America/New_York by test/jest-tz.setup.ts. Assert
   * that before anything else: if the pin ever silently stops applying, the
   * host-independence of every case below becomes an untested assumption
   * rather than a fact.
   */
  it('runs under the pinned non-UTC host zone', () => {
    expect(new Date('2026-07-15T12:00:00.000Z').getTimezoneOffset()).toBe(240);
  });

  describe('isValidTimeZone', () => {
    it('accepts real IANA zones', () => {
      expect(isValidTimeZone('Europe/Lisbon')).toBe(true);
      expect(isValidTimeZone('UTC')).toBe(true);
      expect(isValidTimeZone('Australia/Adelaide')).toBe(true);
    });

    it('rejects a typo, an offset, and an empty string', () => {
      expect(isValidTimeZone('Europe/Lisboa')).toBe(false);
      expect(isValidTimeZone('+01:00')).toBe(false);
      expect(isValidTimeZone('')).toBe(false);
    });
  });

  describe('resolveZonedStart', () => {
    it('resolves a summer wall clock in Europe/Lisbon at UTC+1', () => {
      expect(
        resolveZonedStart('2026-07-15', '09:30', 'Europe/Lisbon').toISOString(),
      ).toBe('2026-07-15T08:30:00.000Z');
    });

    // Same zone, same wall clock, a different instant: proof the offset really
    // varies rather than being read once and cached.
    it('resolves a winter wall clock in Europe/Lisbon at UTC+0', () => {
      expect(
        resolveZonedStart('2026-01-15', '09:30', 'Europe/Lisbon').toISOString(),
      ).toBe('2026-01-15T09:30:00.000Z');
    });

    it('accepts an HH:MM:SS time', () => {
      expect(
        resolveZonedStart('2026-07-15', '09:30:45', 'Europe/Lisbon').toISOString(),
      ).toBe('2026-07-15T08:30:45.000Z');
    });

    it('throws for a wall clock inside the spring-forward gap', () => {
      // Lisbon jumps 01:00 -> 02:00 local on 2026-03-29; 01:30 never happens.
      expect(() =>
        resolveZonedStart('2026-03-29', '01:30', 'Europe/Lisbon'),
      ).toThrow(RangeError);
      expect(() =>
        resolveZonedStart('2026-03-29', '01:30', 'Europe/Lisbon'),
      ).toThrow(/does not exist/i);
    });

    it('resolves the wall clock immediately after a spring-forward gap', () => {
      // 02:30 local on the transition day is valid and is already at UTC+1.
      expect(
        resolveZonedStart('2026-03-29', '02:30', 'Europe/Lisbon').toISOString(),
      ).toBe('2026-03-29T01:30:00.000Z');
    });

    /**
     * The case that needs the SECOND offset pass. The naive-UTC guess
     * (03:30Z) falls in EST, so a single pass lands on 08:30Z, whose local
     * reading is 04:30 — the verification then rejects a perfectly valid wall
     * clock. Deleting the second pass must break this test.
     */
    it('resolves a wall clock just after the US spring-forward via the second pass', () => {
      expect(
        resolveZonedStart('2026-03-08', '03:30', 'America/New_York').toISOString(),
      ).toBe('2026-03-08T07:30:00.000Z');
    });

    /**
     * An ambiguous fall-back wall clock happens twice. The two-pass converges
     * on the SECOND (standard-time) occurrence, and that choice is pinned here
     * as an exact instant — asserting merely "does not throw" would let the
     * answer drift by an hour unnoticed.
     */
    it('resolves an ambiguous fall-back hour to the standard-time occurrence', () => {
      expect(
        resolveZonedStart('2026-10-25', '01:30', 'Europe/Lisbon').toISOString(),
      ).toBe('2026-10-25T01:30:00.000Z');
      expect(
        resolveZonedStart('2026-11-01', '01:30', 'America/New_York').toISOString(),
      ).toBe('2026-11-01T05:30:00.000Z');
    });

    it('resolves in a zone with no DST', () => {
      expect(
        resolveZonedStart('2026-07-15', '09:30', 'America/Sao_Paulo').toISOString(),
      ).toBe('2026-07-15T12:30:00.000Z');
    });

    it('resolves in UTC itself', () => {
      expect(
        resolveZonedStart('2026-07-15', '09:30', 'UTC').toISOString(),
      ).toBe('2026-07-15T09:30:00.000Z');
    });

    // Catches minute-level arithmetic: a whole-hour-only implementation passes
    // every case above and fails both of these.
    it('resolves a half-hour-offset zone', () => {
      expect(
        resolveZonedStart('2026-07-15', '09:30', 'Asia/Kolkata').toISOString(),
      ).toBe('2026-07-15T04:00:00.000Z');
      expect(
        resolveZonedStart('2026-07-15', '09:30', 'Australia/Adelaide').toISOString(),
      ).toBe('2026-07-15T00:00:00.000Z');
    });

    it('throws for an unknown zone', () => {
      expect(() =>
        resolveZonedStart('2026-07-15', '09:30', 'Europe/Lisboa'),
      ).toThrow(RangeError);
    });

    it('throws for a malformed day or time', () => {
      expect(() =>
        resolveZonedStart('15-07-2026', '09:30', 'Europe/Lisbon'),
      ).toThrow(RangeError);
      expect(() =>
        resolveZonedStart('2026-07-15', '9:30', 'Europe/Lisbon'),
      ).toThrow(RangeError);
    });
  });
});
