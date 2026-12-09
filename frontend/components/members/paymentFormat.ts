import { formatDate } from '@/utils/format-date';

/** Paid-on date, read in the viewer's own timezone like the Joined date on the Members screen. */
export function formatPaidDate(iso: string): string {
  return formatDate(iso, { month: 'short', day: 'numeric', year: 'numeric' }, 'en-US');
}

/** Coverage instants are read in UTC, exactly like formatExpiry in app/members.tsx. */
export function formatCoverageDate(iso: string): string {
  return formatDate(iso, { month: 'short', day: 'numeric', year: 'numeric', timeZone: 'UTC' }, 'en-US');
}
