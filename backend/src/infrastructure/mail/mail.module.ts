import { Module } from '@nestjs/common';
import { createMailDriver } from './mail-driver.factory';
import { InviteMailer } from './invite-mailer';
import { PasswordResetMailer } from './password-reset-mailer';
import { EmailVerificationMailer } from './email-verification-mailer';
import { PasswordChangedMailer } from './password-changed-mailer';
import { MAIL_DRIVER_TOKEN } from './mail.types';

@Module({
  providers: [
    {
      provide: MAIL_DRIVER_TOKEN,
      useFactory: () => createMailDriver(process.env),
    },
    InviteMailer,
    PasswordResetMailer,
    EmailVerificationMailer,
    PasswordChangedMailer,
  ],
  exports: [
    InviteMailer,
    PasswordResetMailer,
    EmailVerificationMailer,
    PasswordChangedMailer,
  ],
})
export class MailModule {}
