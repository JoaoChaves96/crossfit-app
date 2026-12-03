import React from 'react';
import { useTranslation } from 'react-i18next';
import { View } from 'react-native';
import { Text, StatusChip, Avatar } from '@/components/cleanink';
import { useResponsiveLayout } from '@/hooks/useResponsiveLayout';
import { components } from '@/types/api.gen';
import { styles } from './class-management.styles';

type ClassBookingItem = components['schemas']['ClassBookingItemDto'];

/** Shown when the backend has not assigned a queue position yet. */
const UNASSIGNED_POSITION = '—';

// ─── Booking Status Badge ─────────────────────────────────────────────────────
// Confirmed booking reads as an "open"/held state; waitlisted is a quiet neutral.

interface BookingStatusBadgeProps {
  status: ClassBookingItem['status'];
}

function BookingStatusBadge({ status }: BookingStatusBadgeProps) {
  const { t } = useTranslation();
  return status === 'booked' ? (
    <StatusChip tone="open" label={t('classes.bookings.confirmed')} />
  ) : (
    <StatusChip tone="neutral" label={t('tabs.schedule.chipWaitlisted')} />
  );
}

// ─── Attendance List ──────────────────────────────────────────────────────────

interface AttendanceListProps {
  bookings: ClassBookingItem[];
  /** Stacked (mobile) layout: fill the column width, take content height. */
  stacked: boolean;
}

function AttendanceList({ bookings, stacked }: AttendanceListProps) {
  const { t } = useTranslation();
  return (
    <View style={[styles.listSection, stacked && styles.sectionStackedMobile]}>
      <View style={styles.listHeader}>
        <Text size="title" weight="semibold">{t('classes.bookings.attendanceList')}</Text>
        <StatusChip tone="neutral" label={t('classes.bookings.nBooked', { n: bookings.length })} />
      </View>
      <View style={styles.table}>
        <View style={styles.tableHeader}>
          <View style={styles.tableColFill}>
            <Text size="label" weight="semibold" tone="faint" upper>{t('classes.label.athlete')}</Text>
          </View>
          <View style={styles.tableColStatus}>
            <Text size="label" weight="semibold" tone="faint" upper>{t('classes.label.status')}</Text>
          </View>
        </View>
        {bookings.length === 0 ? (
          <View style={styles.tableEmpty}>
            <Text size="meta" tone="faint">{t('classes.bookings.noBooked')}</Text>
          </View>
        ) : (
          bookings.map((booking) => (
            <View key={booking.bookingId} style={styles.tableRow}>
              <View style={styles.tableRowName}>
                <Avatar name={booking.displayName} url={booking.avatarUrl} size={24} />
                <Text size="meta">{booking.displayName}</Text>
              </View>
              <View style={styles.tableColStatus}>
                <BookingStatusBadge status={booking.status} />
              </View>
            </View>
          ))
        )}
      </View>
    </View>
  );
}

// ─── Waitlist ─────────────────────────────────────────────────────────────────

interface WaitlistProps {
  bookings: ClassBookingItem[];
  /** Stacked (mobile) layout: fill the column width, take content height. */
  stacked: boolean;
}

function Waitlist({ bookings, stacked }: WaitlistProps) {
  const { t } = useTranslation();
  return (
    <View style={[styles.waitSection, stacked && styles.sectionStackedMobile]}>
      <View style={styles.listHeader}>
        <Text size="title" weight="semibold">{t('classes.bookings.waitlist')}</Text>
        <StatusChip tone="neutral" label={t('classes.bookings.nWaiting', { n: bookings.length })} />
      </View>
      <View style={styles.table}>
        <View style={styles.tableHeader}>
          <View style={styles.tableColPos}>
            <Text size="label" weight="semibold" tone="faint" upper>#</Text>
          </View>
          <View style={styles.tableColFill}>
            <Text size="label" weight="semibold" tone="faint" upper>{t('classes.label.athlete')}</Text>
          </View>
        </View>
        {bookings.length === 0 ? (
          <View style={styles.tableEmpty}>
            <Text size="meta" tone="faint">{t('classes.bookings.noWaitlist')}</Text>
          </View>
        ) : (
          bookings.map((booking) => (
            <View key={booking.bookingId} style={styles.tableRow}>
              <View style={styles.tableColPos}>
                {/* Authoritative promotion order from the API — never derived
                    from the array index. Unassigned reads as a neutral dash. */}
                <Text
                  testID={`waitlist-position-${booking.bookingId}`}
                  size="meta"
                  weight={booking.waitlistPosition == null ? 'regular' : 'semibold'}
                  tone={booking.waitlistPosition == null ? 'faint' : 'strong'}>
                  {booking.waitlistPosition == null ? UNASSIGNED_POSITION : String(booking.waitlistPosition)}
                </Text>
              </View>
              <View style={styles.tableRowName}>
                <Avatar name={booking.displayName} url={booking.avatarUrl} size={24} />
                <Text size="meta" numberOfLines={1}>{booking.displayName}</Text>
              </View>
            </View>
          ))
        )}
      </View>
    </View>
  );
}

// ─── Bookings Panel ───────────────────────────────────────────────────────────

interface BookingsPanelProps {
  bookedList: ClassBookingItem[];
  waitlistedList: ClassBookingItem[];
}

export function BookingsPanel({ bookedList, waitlistedList }: BookingsPanelProps) {
  const { isMobile } = useResponsiveLayout();

  const panels = (
    <>
      <AttendanceList bookings={bookedList} stacked={isMobile} />
      <Waitlist bookings={waitlistedList} stacked={isMobile} />
    </>
  );

  // Desktop: the two cards are direct children of `listsRow` (a flex row) and
  // sit beside Results, so the panel must stay a fragment there — wrapping it
  // would turn two flex siblings into one. Mobile: they own their own stack,
  // so wrap them to carry the column spacing.
  return isMobile ? <View style={styles.bookingsStackMobile}>{panels}</View> : panels;
}
