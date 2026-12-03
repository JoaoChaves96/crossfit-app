import { createHash } from 'crypto';
import { renderPasswordChangedEmail } from './password-changed-email';

describe('renderPasswordChangedEmail', () => {
  const baseInput = { locale: 'en' as const, recipientName: 'Jane Doe' };

  it('states plainly what happened, in both parts', () => {
    const { subject, html, text } = renderPasswordChangedEmail(baseInput);
    expect(subject).toBe('Your BoxOps password was changed');
    expect(html).toContain('was just changed');
    expect(text).toContain('was just changed');
  });

  // The reason this template exists in the shape it does: a "secure your
  // account" link in a security email is indistinguishable from phishing, so
  // the reader is pointed at the sign-in screen they already know.
  it('contains no link, no url and no accent colour', () => {
    const { html, text } = renderPasswordChangedEmail(baseInput);
    expect(html).not.toContain('<a ');
    expect(html).not.toContain('href');
    expect(html).not.toContain('http');
    expect(html).not.toContain('#E23B4E');
    expect(text).not.toContain('http');
  });

  it('tells the reader that ignoring it is fine if it was them', () => {
    const { html, text } = renderPasswordChangedEmail(baseInput);
    expect(html).toContain('there is nothing to do');
    expect(text).toContain('there is nothing to do');
  });

  it('names the reset route without linking it, and repeats the no-revocation limit', () => {
    const { text } = renderPasswordChangedEmail(baseInput);
    expect(text).toContain('Forgot password?');
    expect(text).toContain('stays signed in');
  });

  it('escapes html in the recipient name', () => {
    const { html } = renderPasswordChangedEmail({
      locale: 'en',
      recipientName: '<script>alert(1)</script>',
    });
    expect(html).not.toContain('<script>');
    expect(html).toContain('&lt;script&gt;');
  });

  it('greets without a name when there is none', () => {
    const { html, text } = renderPasswordChangedEmail({
      locale: 'en',
      recipientName: null,
    });
    expect(html).toContain('Hi there');
    expect(text).toContain('Hi there');
  });
});

describe('renderPasswordChangedEmail locales', () => {
  const sha = (r: unknown) =>
    createHash('sha256').update(JSON.stringify(r)).digest('hex');

  it('en output is byte-identical to the pre-i18n output', () => {
    expect(
      sha(
        renderPasswordChangedEmail({ locale: 'en', recipientName: 'Jane <b>' }),
      ),
    ).toBe('7287277915b90bb3c5aeb19cc1460e43ef996a158f888c314e8574f78de4aaa5');
    expect(
      sha(renderPasswordChangedEmail({ locale: 'en', recipientName: null })),
    ).toBe('a0cad6041f2ea156b240fdc89a55ebc744b2f117df30f7f2be76994d48efd4cf');
  });

  it('pt-PT renders European Portuguese, escaped in html only', () => {
    const { subject, html, text } = renderPasswordChangedEmail({
      locale: 'pt-PT',
      recipientName: 'Jane <b>',
    });
    expect(subject).toBe('A tua palavra-passe do BoxOps foi alterada');
    expect(html).toContain('Olá Jane &lt;b&gt;');
    expect(text).toContain('Olá Jane <b>,');
    expect(text).toContain('Esqueceste-te da palavra-passe?');
    expect(`${subject}${html}${text}`).not.toMatch(/senha/i);
    expect(html).not.toContain('#E23B4E');
  });

  it.each([
    ['pt-BR', 'Sua senha do BoxOps foi alterada', 'Olá Jane'],
    ['de', 'Dein BoxOps-Passwort wurde geändert', 'Hallo Jane'],
    ['es', 'Tu contraseña de BoxOps ha cambiado', 'Hola Jane'],
    ['fr', 'Ton mot de passe BoxOps a été modifié', 'Bonjour Jane'],
    ['it', 'La tua password di BoxOps è stata modificata', 'Ciao Jane'],
    ['nl', 'Je BoxOps-wachtwoord is gewijzigd', 'Hoi Jane'],
  ] as const)('%s renders its own wording, escaped in html only', (locale, subj, hello) => {
    const { subject, html, text } = renderPasswordChangedEmail({
      locale,
      recipientName: 'Jane <b>',
    });
    expect(subject).toBe(subj);
    expect(html).toContain(`${hello} &lt;b&gt;`);
    expect(text).toContain(`${hello} <b>,`);
    expect(html).not.toContain('#E23B4E');
  });

  it('falls back to en for an unknown locale', () => {
    expect(
      sha(
        renderPasswordChangedEmail({
          locale: 'xx' as never,
          recipientName: 'Jane <b>',
        }),
      ),
    ).toBe('7287277915b90bb3c5aeb19cc1460e43ef996a158f888c314e8574f78de4aaa5');
  });
});
