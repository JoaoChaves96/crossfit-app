import type { SelectItem } from '@/components/cleanink/SelectField';

/**
 * The zones offered in the gym-settings picker.
 *
 * A curated list rather than the full IANA set: `Intl.supportedValuesOf` is not
 * dependable across Hermes versions, and 400-odd rows is a worse picker than 30
 * plausible ones. A gym whose stored zone is outside this list is still handled
 * — ProfileTab prepends the current value so it is always selectable.
 */
export const COMMON_TIME_ZONES: SelectItem[] = [
  { id: 'Europe/Lisbon', label: 'Lisbon (Europe/Lisbon)' },
  { id: 'Europe/London', label: 'London (Europe/London)' },
  { id: 'Europe/Madrid', label: 'Madrid (Europe/Madrid)' },
  { id: 'Europe/Paris', label: 'Paris (Europe/Paris)' },
  { id: 'Europe/Berlin', label: 'Berlin (Europe/Berlin)' },
  { id: 'Europe/Amsterdam', label: 'Amsterdam (Europe/Amsterdam)' },
  { id: 'Europe/Zurich', label: 'Zurich (Europe/Zurich)' },
  { id: 'Europe/Rome', label: 'Rome (Europe/Rome)' },
  { id: 'Europe/Warsaw', label: 'Warsaw (Europe/Warsaw)' },
  { id: 'Europe/Athens', label: 'Athens (Europe/Athens)' },
  { id: 'Europe/Dublin', label: 'Dublin (Europe/Dublin)' },
  { id: 'Atlantic/Azores', label: 'Azores (Atlantic/Azores)' },
  { id: 'Atlantic/Madeira', label: 'Madeira (Atlantic/Madeira)' },
  { id: 'America/New_York', label: 'New York (America/New_York)' },
  { id: 'America/Chicago', label: 'Chicago (America/Chicago)' },
  { id: 'America/Denver', label: 'Denver (America/Denver)' },
  { id: 'America/Los_Angeles', label: 'Los Angeles (America/Los_Angeles)' },
  { id: 'America/Toronto', label: 'Toronto (America/Toronto)' },
  { id: 'America/Sao_Paulo', label: 'São Paulo (America/Sao_Paulo)' },
  { id: 'America/Mexico_City', label: 'Mexico City (America/Mexico_City)' },
  { id: 'America/Bogota', label: 'Bogotá (America/Bogota)' },
  { id: 'America/Buenos_Aires', label: 'Buenos Aires (America/Buenos_Aires)' },
  { id: 'Africa/Luanda', label: 'Luanda (Africa/Luanda)' },
  { id: 'Africa/Johannesburg', label: 'Johannesburg (Africa/Johannesburg)' },
  { id: 'Africa/Lagos', label: 'Lagos (Africa/Lagos)' },
  { id: 'Africa/Cairo', label: 'Cairo (Africa/Cairo)' },
  { id: 'Asia/Dubai', label: 'Dubai (Asia/Dubai)' },
  { id: 'Asia/Kolkata', label: 'Kolkata (Asia/Kolkata)' },
  { id: 'Asia/Singapore', label: 'Singapore (Asia/Singapore)' },
  { id: 'Asia/Tokyo', label: 'Tokyo (Asia/Tokyo)' },
  { id: 'Australia/Sydney', label: 'Sydney (Australia/Sydney)' },
  { id: 'Australia/Adelaide', label: 'Adelaide (Australia/Adelaide)' },
  { id: 'Pacific/Auckland', label: 'Auckland (Pacific/Auckland)' },
  { id: 'UTC', label: 'UTC' },
];

/**
 * The zone this device is in, or 'Europe/Lisbon' if the runtime will not say.
 * Used to pre-fill gym registration.
 */
export function detectTimeZone(): string {
  try {
    return (
      Intl.DateTimeFormat().resolvedOptions().timeZone || 'Europe/Lisbon'
    );
  } catch {
    return 'Europe/Lisbon';
  }
}
