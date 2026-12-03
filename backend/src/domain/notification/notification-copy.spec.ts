import { renderNotification } from './notification-copy';
import { NotificationEntity } from './entities/notification.entity';

type N = Parameters<typeof renderNotification>[0];
const row = (type: N['type'], data: Record<string, string>): N => ({
  type,
  title: 'STORED TITLE',
  body: 'STORED BODY',
  data,
});
const cls = {
  classTypeName: 'WOD',
  scheduledDate: '2026-06-01',
  scheduledTime: '18:30',
};

describe('renderNotification', () => {
  it('renders en copy per type', () => {
    expect(renderNotification(row('booking_confirmed', cls), 'en')).toEqual({
      title: 'Booking Confirmed',
      body: 'WOD at 18:30 on Jun 1, 2026',
    });
    expect(renderNotification(row('waitlist_promoted', cls), 'en').title).toBe(
      "You're In!",
    );
    expect(renderNotification(row('class_cancelled', cls), 'en')).toEqual({
      title: 'Class Cancelled',
      body: 'WOD at 18:30 on Jun 1, 2026',
    });
    expect(
      renderNotification(
        row('class_reminder', { classTypeName: 'WOD', minutes: '30' }),
        'en',
      ),
    ).toEqual({ title: 'Starting Soon', body: 'WOD in 30 minutes' });
  });

  it('renders pt-PT copy per type, with the date in the locale format', () => {
    const t = (type: N['type']) => renderNotification(row(type, cls), 'pt-PT');
    expect(t('booking_confirmed').title).toBe('Reserva confirmada');
    expect(t('booking_confirmed').body).toContain('WOD às 18:30 em ');
    expect(t('booking_confirmed').body).toContain('2026');
    expect(t('booking_confirmed').body).not.toContain('Jun');
    expect(t('waitlist_promoted').title).toBe('Já estás dentro!');
    expect(t('class_cancelled').title).toBe('Aula cancelada');
    expect(
      renderNotification(
        row('class_reminder', { classTypeName: 'WOD', minutes: '30' }),
        'pt-PT',
      ),
    ).toEqual({
      title: 'A começar em breve',
      body: 'WOD dentro de 30 minutos',
    });
  });

  it('does not shift the calendar day', () => {
    expect(
      renderNotification(
        row('class_cancelled', { ...cls, scheduledDate: '2026-01-01' }),
        'en',
      ).body,
    ).toContain('Jan 1, 2026');
  });

  it('class_changed joins the moved and relocated parts', () => {
    const moved = {
      classTypeName: 'WOD',
      movedToDate: '2026-06-08',
      movedToTime: '09:00',
    };
    expect(renderNotification(row('class_changed', moved), 'en')).toEqual({
      title: 'Class Updated',
      body: 'WOD — moved to Jun 8, 2026 at 09:00',
    });
    expect(
      renderNotification(
        row('class_changed', { classTypeName: 'WOD', relocated: 'true' }),
        'en',
      ).body,
    ).toBe('WOD — location changed');
    expect(
      renderNotification(
        row('class_changed', { ...moved, relocated: 'true' }),
        'en',
      ).body,
    ).toBe('WOD — moved to Jun 8, 2026 at 09:00, location changed');
    const pt = renderNotification(
      row('class_changed', { ...moved, relocated: 'true' }),
      'pt-PT',
    );
    expect(pt.title).toBe('Aula atualizada');
    expect(pt.body).toMatch(/^WOD — passou para .* às 09:00, local alterado$/);
  });

  it('falls back to en for a locale missing from the dictionary', () => {
    expect(
      renderNotification(row('class_cancelled', cls), 'fr' as never).title,
    ).toBe('Class Cancelled');
  });

  describe('legacy and announcement rows (Review Focus 1)', () => {
    const types: NotificationEntity['type'][] = [
      'booking_confirmed',
      'waitlist_promoted',
      'class_cancelled',
      'class_changed',
      'class_reminder',
      'announcement',
    ];
    it.each(types)('%s with only classId returns the stored text', (type) => {
      expect(renderNotification(row(type, { classId: 'c1' }), 'pt-PT')).toEqual(
        {
          title: 'STORED TITLE',
          body: 'STORED BODY',
        },
      );
    });
    it('announcement returns stored text even for pt-PT with full data', () => {
      expect(renderNotification(row('announcement', cls), 'pt-PT')).toEqual({
        title: 'STORED TITLE',
        body: 'STORED BODY',
      });
    });
    it('incomplete new-style data falls back to stored text, never undefined', () => {
      const r = renderNotification(
        row('booking_confirmed', { classTypeName: 'WOD' }),
        'pt-PT',
      );
      expect(r).toEqual({ title: 'STORED TITLE', body: 'STORED BODY' });
      const c = renderNotification(
        row('class_changed', { classTypeName: 'WOD' }),
        'en',
      );
      expect(c).toEqual({ title: 'STORED TITLE', body: 'STORED BODY' });
    });
  });
});
