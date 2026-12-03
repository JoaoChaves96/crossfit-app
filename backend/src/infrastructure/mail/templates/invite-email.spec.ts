import { createHash } from 'crypto';
import { renderInviteEmail } from './invite-email';

const BASE = {
  locale: 'en' as const,
  gymName: 'Box One',
  inviterName: 'Olive Owner',
  inviteLink: 'https://app.boxops.dev/invite/tok-abc',
  expiresAt: new Date('2026-08-28T10:00:00.000Z'),
};

describe('renderInviteEmail', () => {
  it('names the gym, the inviter, the link and the expiry in both parts, for an athlete', () => {
    const { subject, html, text } = renderInviteEmail({
      ...BASE,
      role: 'athlete',
    });

    expect(subject).toBe("You're invited to join Box One on BoxOps");
    for (const part of [html, text]) {
      expect(part).toContain('Box One');
      expect(part).toContain('Olive Owner');
      expect(part).toContain('https://app.boxops.dev/invite/tok-abc');
      expect(part).toContain('28 August 2026');
    }
    expect(text).toContain('book classes and log your results');
  });

  it('tells a coach they are being offered a job, not a membership', () => {
    const { subject, html, text } = renderInviteEmail({
      ...BASE,
      role: 'coach',
    });

    expect(subject).toBe('Box One invited you to coach on BoxOps');
    expect(text).toContain('coaching staff');
    expect(html).toContain('mark attendance');
    expect(text).not.toContain('book classes and log your results');
  });

  // The expiry date must not depend on the server's clock zone: an unpinned
  // format would say "27 August" on a US host for the same instant.
  it('formats the expiry date in UTC regardless of the process timezone', () => {
    const { text } = renderInviteEmail({
      ...BASE,
      role: 'athlete',
      expiresAt: new Date('2026-08-28T01:00:00.000Z'),
    });

    expect(text).toContain('28 August 2026');
  });

  it('falls back to the gym alone when the inviter cannot be resolved', () => {
    const { html, text } = renderInviteEmail({
      ...BASE,
      role: 'coach',
      inviterName: null,
    });

    expect(text).toContain("You've been invited to coach at Box One");
    expect(html).not.toContain('null');
    expect(html).not.toContain('undefined');
  });

  // The link opens the invite screen; accepting is a separate press there. A CTA
  // reading "Accept" would promise an action the click does not perform.
  it('offers to open the invite rather than claiming to accept it', () => {
    for (const role of ['athlete', 'coach'] as const) {
      const { html, text } = renderInviteEmail({ ...BASE, role });

      expect(html).toContain('View invite');
      expect(html).not.toContain('Accept invite');
      expect(text).toContain('View your invite:');
      expect(text).not.toContain('Accept your invite');
    }
  });

  // The One Accent Rule, enforced rather than trusted: the CTA button is
  // the single crimson element in the message.
  it('uses the accent exactly once and never the danger red', () => {
    const { html } = renderInviteEmail({ ...BASE, role: 'athlete' });

    expect(html.match(/#E23B4E/gi)).toHaveLength(1);
    expect(html).not.toContain('#B3261E');
  });

  it('escapes gym and inviter names so they cannot inject markup', () => {
    const { html } = renderInviteEmail({
      ...BASE,
      role: 'athlete',
      gymName: 'Box <script>alert(1)</script>',
      inviterName: 'A & B',
    });

    expect(html).not.toContain('<script>');
    expect(html).toContain('&lt;script&gt;');
    expect(html).toContain('A &amp; B');
  });

  it('repeats the link as plain text in the HTML, for clients that strip buttons', () => {
    const { html } = renderInviteEmail({ ...BASE, role: 'athlete' });

    expect(
      html.match(/https:\/\/app\.boxops\.dev\/invite\/tok-abc/g)!.length,
    ).toBeGreaterThanOrEqual(2);
  });
});

// Baselines captured from the pre-i18n templates: 'en' must stay byte-identical.
describe('renderInviteEmail locales', () => {
  const sha = (r: unknown) =>
    createHash('sha256').update(JSON.stringify(r)).digest('hex');
  const B = {
    locale: 'en' as const,
    gymName: 'Box <b>x</b> {{y}}',
    inviterName: 'Olive <i>O</i>',
    inviteLink: 'https://a.dev/i/t?a=1&b="2"',
    expiresAt: new Date('2026-08-28T23:30:00.000Z'),
  };

  it('en output is byte-identical to the pre-i18n output', () => {
    expect(sha(renderInviteEmail({ ...B, role: 'athlete' }))).toBe(
      'd6ca40978e195e03cbc238773ef129887b524da88b9e2cc4ae51238c50e6a89b',
    );
    expect(sha(renderInviteEmail({ ...B, role: 'coach' }))).toBe(
      'ce3fd915331db7cf413e71418fa82f19f4b14fe10a9c675ab45fc4af1d195ebf',
    );
    expect(
      sha(renderInviteEmail({ ...B, role: 'coach', inviterName: null })),
    ).toBe('b6c1adab2055a8b45409f0581047feeed1ddc27f166d2e7550325c4c9c729457');
    expect(
      sha(renderInviteEmail({ ...B, role: 'athlete', inviterName: null })),
    ).toBe('55255e5021cf5777b634118ed5bfebc47c817e95e2134cabc3cd2303b59b1548');
  });

  it('pt-PT renders European Portuguese for athlete and coach', () => {
    const a = renderInviteEmail({ ...B, locale: 'pt-PT', role: 'athlete' });
    const c = renderInviteEmail({ ...B, locale: 'pt-PT', role: 'coach' });
    expect(a.subject).toContain('Foste convidado');
    expect(c.subject).toContain('convidou-te para treinar');
    expect(a.html).toContain('<html lang="pt-PT">');
    expect(a.html).toContain('Ver convite');
    expect(a.html).not.toContain('Aceitar convite');
    expect(a.text).toContain('Ver o teu convite:');
    expect(c.text).toContain('equipa de treinadores');
    expect(a.text).toContain('28 de agosto de 2026');
    expect(a.html).not.toContain('View invite');
  });

  it.each([
    ['pt-BR', 'Ver convite', '28 de agosto de 2026'],
    ['de', 'Einladung ansehen', '28. August 2026'],
    ['es', 'Ver invitación', '28 de agosto de 2026'],
    ['fr', "Voir l'invitation", '28 août 2026'],
    ['it', 'Vedi invito', '28 agosto 2026'],
    ['nl', 'Uitnodiging bekijken', '28 augustus 2026'],
  ] as const)('renders %s for athlete and coach', (locale, cta, date) => {
    const a = renderInviteEmail({ ...B, locale, role: 'athlete' });
    const c = renderInviteEmail({ ...B, locale, role: 'coach' });
    expect(a.html).toContain(`<html lang="${locale}">`);
    expect(a.html).toContain(cta);
    expect(a.text).toContain(date);
    expect(a.subject).toContain(B.gymName);
    expect(c.subject).toContain(B.gymName);
    expect(a.text).not.toBe(c.text);
    expect(a.html).not.toContain('View invite');
    expect(a.html.match(/#E23B4E/gi)).toHaveLength(1);
  });

  it('uses the accent once and keeps the link identical in pt-PT', () => {
    const { html, text } = renderInviteEmail({
      ...B,
      locale: 'pt-PT',
      role: 'athlete',
    });
    expect(html.match(/#E23B4E/gi)).toHaveLength(1);
    expect(text).toContain(B.inviteLink);
    expect(html).toContain('https://a.dev/i/t?a=1&amp;b=&quot;2&quot;');
  });

  it.each(['en', 'pt-PT'] as const)(
    'escapes gym and inviter names in html, not in text (%s)',
    (locale) => {
      const { html, text } = renderInviteEmail({
        ...B,
        locale,
        role: 'athlete',
      });
      expect(html).not.toContain('<b>x</b>');
      expect(html).toContain('&lt;b&gt;x&lt;/b&gt; {{y}}');
      expect(html).toContain('Olive &lt;i&gt;O&lt;/i&gt;');
      expect(text).toContain('Box <b>x</b> {{y}}');
      expect(text).toContain('Olive <i>O</i>');
    },
  );

  it('falls back to en for an unknown locale', () => {
    const r = renderInviteEmail({
      ...B,
      locale: 'xx' as never,
      role: 'athlete',
    });
    expect(sha(r)).toBe(
      'd6ca40978e195e03cbc238773ef129887b524da88b9e2cc4ae51238c50e6a89b',
    );
  });
});
