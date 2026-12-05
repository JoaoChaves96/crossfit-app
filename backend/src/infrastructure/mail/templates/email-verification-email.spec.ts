import { renderEmailVerificationEmail } from './email-verification-email';
import { ENABLED_LOCALES } from '../../i18n/locales';

const base = {
  locale: 'en' as const,
  recipientName: 'Ana',
  verifyLink: 'https://app.boxops.dev/verify-email/tok_123',
  expiresAt: new Date('2026-12-06T10:00:00Z'),
};

describe('renderEmailVerificationEmail', () => {
  it('includes the verify link in both the html and the text part', () => {
    const { html, text } = renderEmailVerificationEmail(base);
    expect(html).toContain(base.verifyLink);
    expect(text).toContain(base.verifyLink);
  });

  it('says the link works for 24 hours and formats the expiry in UTC', () => {
    const { html, text } = renderEmailVerificationEmail(base);
    expect(text).toContain('24 hours');
    expect(html).toContain('24 hours');
    expect(text).toContain('6 December 2026');
  });

  it('reassures the reader that ignoring it changes nothing', () => {
    const { text } = renderEmailVerificationEmail(base);
    expect(text).toMatch(/ignore this email/i);
  });

  it('uses the accent colour exactly once — One Accent Rule', () => {
    const { html } = renderEmailVerificationEmail(base);
    expect(html.match(/#E23B4E/g)).toHaveLength(1);
  });

  it('escapes html in the recipient name', () => {
    const { html } = renderEmailVerificationEmail({
      ...base,
      recipientName: '<script>x</script>',
    });
    expect(html).not.toContain('<script>x</script>');
    expect(html).toContain('&lt;script&gt;');
  });

  it('greets without a name when there is none', () => {
    const { text } = renderEmailVerificationEmail({
      ...base,
      recipientName: null,
    });
    expect(text.startsWith('Hi there,')).toBe(true);
  });

  it.each(ENABLED_LOCALES)(
    'renders a subject and the link for %s',
    (locale) => {
      const { subject, html, text } = renderEmailVerificationEmail({
        ...base,
        locale,
      });
      expect(subject.length).toBeGreaterThan(0);
      expect(html).toContain(base.verifyLink);
      expect(text).toContain(base.verifyLink);
    },
  );

  it('pt-PT renders European Portuguese', () => {
    const { subject, text } = renderEmailVerificationEmail({
      ...base,
      locale: 'pt-PT',
    });
    expect(subject).toBe('Confirma o teu email do BoxOps');
    expect(text).toContain('24 horas');
  });
});
