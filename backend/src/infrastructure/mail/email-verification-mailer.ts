import { Inject, Injectable } from '@nestjs/common';
import type { Locale } from '../i18n/locales';
import { MAIL_DRIVER_TOKEN } from './mail.types';
// `import type`: MailDriver is an interface and appears in a decorated
// constructor signature, which emitDecoratorMetadata + isolatedModules would
// otherwise try to emit a runtime reference for (TS1272).
import type { MailDriver } from './mail.types';
import { renderEmailVerificationEmail } from './templates/email-verification-email';

export interface SendVerificationEmailInput {
  email: string;
  recipientName: string | null;
  verifyLink: string;
  expiresAt: Date;
  locale: Locale;
}

/**
 * The only mail-aware thing the email-verification domain sees. It throws on
 * failure — EmailVerificationService is what swallows that, so the failure path
 * stays in one place. Mirrors InviteMailer.
 *
 * No replyTo, unlike an invite: there is no inviting human to reply to.
 */
@Injectable()
export class EmailVerificationMailer {
  constructor(@Inject(MAIL_DRIVER_TOKEN) private readonly driver: MailDriver) {}

  async sendVerificationEmail(
    input: SendVerificationEmailInput,
  ): Promise<void> {
    const { subject, html, text } = renderEmailVerificationEmail({
      locale: input.locale,
      recipientName: input.recipientName,
      verifyLink: input.verifyLink,
      expiresAt: input.expiresAt,
    });

    await this.driver.send({
      to: input.email,
      subject,
      html,
      text,
    });
  }
}
