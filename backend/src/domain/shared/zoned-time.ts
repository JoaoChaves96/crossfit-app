/**
 * Resolving an authored wall clock into a real instant.
 *
 * `classes.scheduledDate` and `classes.scheduledTime` hold the wall clock a gym
 * owner typed and carry no zone. Before this module existed, four separate call
 * sites each invented a zone for them — two read UTC, two read server-local —
 * and each carried a comment confidently arguing for its own reading. The zone
 * is the gym's (`gyms.timezone`), and this is the only place that conversion
 * happens.
 */

const CALENDAR_DAY = /^(\d{4})-(\d{2})-(\d{2})$/;
const WALL_CLOCK_TIME = /^(\d{2}):(\d{2})(?::(\d{2}))?$/;

/**
 * Whether `Intl` recognises `value` as an IANA zone name.
 *
 * Used to reject a typo'd zone at the API boundary: an unvalidated
 * `Europe/Lisboa` would poison every subsequent resolve for that gym, and the
 * failure would surface far from the request that caused it.
 */
export function isValidTimeZone(value: string): boolean {
  if (!value) {
    return false;
  }
  try {
    const resolved = new Intl.DateTimeFormat('en-US', {
      timeZone: value,
    }).resolvedOptions().timeZone;
    // ICU 72+ also accepts a bare numeric UTC offset (e.g. "+01:00") as a
    // `timeZone` value, echoing it back unchanged in `resolved`. That is not
    // an IANA zone name — gyms.timezone must store one — so reject it here.
    return !/^[+-]/.test(resolved);
  } catch {
    return false;
  }
}

/**
 * The offset `timeZone` was at `instant`, in milliseconds, positive east of UTC.
 *
 * Derived by formatting the instant into the zone and reading the resulting wall
 * clock back as if it were UTC: the difference between that and the real instant
 * IS the offset. This is the only primitive available — `Intl` exposes zone
 * rules through formatting and nothing else.
 */
function offsetMillisAt(instant: Date, timeZone: string): number {
  const parts = new Intl.DateTimeFormat('en-US', {
    timeZone,
    hour12: false,
    year: 'numeric',
    month: '2-digit',
    day: '2-digit',
    hour: '2-digit',
    minute: '2-digit',
    second: '2-digit',
  }).formatToParts(instant);

  const field: Record<string, string> = {};
  for (const part of parts) {
    field[part.type] = part.value;
  }

  // `hour12: false` still renders midnight as '24' in some ICU versions.
  const hour = field.hour === '24' ? 0 : Number(field.hour);

  const wallAsUtc = Date.UTC(
    Number(field.year),
    Number(field.month) - 1,
    Number(field.day),
    hour,
    Number(field.minute),
    Number(field.second),
  );

  return wallAsUtc - instant.getTime();
}

/**
 * The instant at which the wall clock `day` `time` occurs in `timeZone`.
 *
 * @param day  a bare 'YYYY-MM-DD' calendar day
 * @param time 'HH:MM' or 'HH:MM:SS'
 * @param timeZone an IANA zone name, e.g. 'Europe/Lisbon'
 *
 * @throws RangeError on a malformed day or time, an unknown zone, or a wall
 *   clock that does not exist in that zone (the hour skipped by spring-forward).
 *   A DST gap is a real authoring mistake, and shifting it silently would put a
 *   class an hour away from where the owner put it.
 */
export function resolveZonedStart(
  day: string,
  time: string,
  timeZone: string,
): Date {
  const dayMatch = CALENDAR_DAY.exec(day);
  if (!dayMatch) {
    throw new RangeError(
      `Cannot resolve start: "${day}" is not a YYYY-MM-DD calendar day.`,
    );
  }

  const timeMatch = WALL_CLOCK_TIME.exec(time);
  if (!timeMatch) {
    throw new RangeError(
      `Cannot resolve start: "${time}" is not an HH:MM or HH:MM:SS time.`,
    );
  }

  if (!isValidTimeZone(timeZone)) {
    throw new RangeError(
      `Cannot resolve start: "${timeZone}" is not a known IANA time zone.`,
    );
  }

  // The requested wall clock, read as if it were UTC. Not an answer — a ruler
  // to measure offsets against and to compare the final candidate to.
  const wallAsUtc = Date.UTC(
    Number(dayMatch[1]),
    Number(dayMatch[2]) - 1,
    Number(dayMatch[3]),
    Number(timeMatch[1]),
    Number(timeMatch[2]),
    Number(timeMatch[3] ?? '0'),
  );

  // First pass: subtract the offset in force near the wall clock.
  let candidate = new Date(
    wallAsUtc - offsetMillisAt(new Date(wallAsUtc), timeZone),
  );

  // Second pass: re-measure the offset AT the candidate and correct. Required
  // whenever the first guess landed on the far side of a transition — e.g.
  // 03:30 on a US spring-forward day guesses into EST and needs EDT.
  candidate = new Date(wallAsUtc - offsetMillisAt(candidate, timeZone));

  // Verify by round-trip: format the candidate back into the zone and check it
  // reads as the requested wall clock. This is the load-bearing step — it turns
  // the DST gap from silent arithmetic into a detectable condition, and doubles
  // as a self-check on the offset math for every other case.
  if (candidate.getTime() + offsetMillisAt(candidate, timeZone) !== wallAsUtc) {
    throw new RangeError(
      `${day} ${time} does not exist in ${timeZone} (clocks skip forward).`,
    );
  }

  return candidate;
}
