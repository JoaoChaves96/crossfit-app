import { createHash } from 'crypto';
import { renderPasswordResetEmail } from './password-reset-email';

describe('renderPasswordResetEmail', () => {
  const baseInput = {
    locale: 'en' as const,
    recipientName: 'Jane Doe',
    resetLink: 'https://app.boxops.dev/reset-password/abc123',
    // 23:30 UTC deliberately: a host in UTC+2 would render this as the 2nd
    // unless the formatter pins timeZone: 'UTC'.
    expiresAt: new Date('2026-09-01T23:30:00.000Z'),
  };

  it('includes the reset link in both the html and the text part', () => {
    const { html, text } = renderPasswordResetEmail(baseInput);
    expect(html).toContain(baseInput.resetLink);
    expect(text).toContain(baseInput.resetLink);
  });

  it('formats the expiry in UTC regardless of the host clock zone', () => {
    const { html } = renderPasswordResetEmail(baseInput);
    expect(html).toContain('1 September 2026');
  });

  it('says the link expires in an hour', () => {
    const { html, text } = renderPasswordResetEmail(baseInput);
    expect(html).toContain('1 hour');
    expect(text).toContain('1 hour');
  });

  it('reassures the reader that ignoring it changes nothing', () => {
    const { text } = renderPasswordResetEmail(baseInput);
    expect(text).toContain('your password has not changed');
  });

  it('uses the accent colour exactly once — One Accent Rule', () => {
    const { html } = renderPasswordResetEmail(baseInput);
    expect(html.match(/#E23B4E/g)).toHaveLength(1);
  });

  it('escapes html in the recipient name', () => {
    const { html } = renderPasswordResetEmail({
      ...baseInput,
      recipientName: '<script>alert(1)</script>',
    });
    expect(html).not.toContain('<script>');
    expect(html).toContain('&lt;script&gt;');
  });

  it('greets without a name when there is none', () => {
    const { html } = renderPasswordResetEmail({
      ...baseInput,
      recipientName: null,
    });
    expect(html).toContain('Hi there');
  });
});

describe('renderPasswordResetEmail locales', () => {
  const sha = (r: unknown) =>
    createHash('sha256').update(JSON.stringify(r)).digest('hex');
  const I = {
    locale: 'en' as const,
    recipientName: 'Jane <b>' as string | null,
    resetLink: 'https://a.dev/i/t?a=1&b="2"',
    expiresAt: new Date('2026-08-28T23:30:00.000Z'),
  };

  it('en output is byte-identical to the pre-i18n output', () => {
    expect(sha(renderPasswordResetEmail(I))).toBe(
      'aa237bb422210dd95b9b73a7f4756755d339a803748f282c313bbd4fbdb23d07',
    );
    expect(sha(renderPasswordResetEmail({ ...I, recipientName: null }))).toBe(
      '580a2cf8d99fb8ed3ac85c7d21cf98df20a479bbf835b3b720b4781bf707a5c3',
    );
  });

  it('pt-PT renders European Portuguese', () => {
    const { subject, html, text } = renderPasswordResetEmail({
      ...I,
      locale: 'pt-PT',
    });
    expect(subject).toBe('Repõe a tua palavra-passe do BoxOps');
    expect(html).toContain('Definir nova palavra-passe');
    expect(text).toContain('Olá Jane <b>,');
    expect(html).toContain('Olá Jane &lt;b&gt;');
    expect(text).toContain('Alguém pediu para repor');
    expect(text).toContain('28 de agosto de 2026');
    expect(`${subject}${html}${text}`).not.toMatch(/senha/i);
    expect(html.match(/#E23B4E/g)).toHaveLength(1);
    expect(text).toContain(I.resetLink);
  });

  it.each([
    ['pt-BR', 'Redefina sua senha do BoxOps', 'Olá Jane', '28 de agosto de 2026'],
    ['de', 'Setze dein BoxOps-Passwort zurück', 'Hallo Jane', '28. August 2026'],
    ['es', 'Restablece tu contraseña de BoxOps', 'Hola Jane', '28 de agosto de 2026'],
    ['fr', 'Réinitialise ton mot de passe BoxOps', 'Bonjour Jane', '28 août 2026'],
    ['it', 'Reimposta la tua password di BoxOps', 'Ciao Jane', '28 agosto 2026'],
    ['nl', 'Stel je BoxOps-wachtwoord opnieuw in', 'Hoi Jane', '28 augustus 2026'],
  ] as const)('%s renders its own wording', (locale, subj, hello, date) => {
    const { subject, html, text } = renderPasswordResetEmail({
      ...I,
      locale,
    });
    expect(subject).toBe(subj);
    expect(text).toContain(`${hello} <b>,`);
    expect(html).toContain(`${hello} &lt;b&gt;`);
    expect(text).toContain(date);
    expect(text).toContain(I.resetLink);
    expect(html.match(/#E23B4E/g)).toHaveLength(1);
  });

  it('pt-PT greets without a name when there is none', () => {
    const { html } = renderPasswordResetEmail({
      ...I,
      locale: 'pt-PT',
      recipientName: null,
    });
    expect(html).toContain('Olá,');
  });

  it('falls back to en for an unknown locale', () => {
    expect(sha(renderPasswordResetEmail({ ...I, locale: 'xx' as never }))).toBe(
      'aa237bb422210dd95b9b73a7f4756755d339a803748f282c313bbd4fbdb23d07',
    );
  });
});
