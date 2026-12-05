import { Test } from '@nestjs/testing';
import { EmailVerificationMailer } from './email-verification-mailer';
import { MAIL_DRIVER_TOKEN, MailDeliveryError } from './mail.types';

describe('EmailVerificationMailer', () => {
  const send = jest.fn();

  async function build(): Promise<EmailVerificationMailer> {
    const moduleRef = await Test.createTestingModule({
      providers: [
        EmailVerificationMailer,
        { provide: MAIL_DRIVER_TOKEN, useValue: { send } },
      ],
    }).compile();
    return moduleRef.get(EmailVerificationMailer);
  }

  const input = {
    email: 'jane@example.com',
    recipientName: 'Jane Doe',
    verifyLink: 'https://app.boxops.dev/verify-email/abc123',
    expiresAt: new Date('2026-09-01T12:00:00.000Z'),
    locale: 'en' as const,
  };

  beforeEach(() => send.mockReset());

  it('sends the rendered message to the requesting address', async () => {
    send.mockResolvedValue(undefined);
    const mailer = await build();

    await mailer.sendVerificationEmail(input);

    expect(send).toHaveBeenCalledTimes(1);
    const message = send.mock.calls[0][0];
    expect(message.to).toBe('jane@example.com');
    expect(message.subject).toBe('Confirm your BoxOps email');
    expect(message.html).toContain(input.verifyLink);
    expect(message.text).toContain(input.verifyLink);
  });

  it('renders Portuguese for pt-PT', async () => {
    send.mockResolvedValue(undefined);
    const mailer = await build();

    await mailer.sendVerificationEmail({ ...input, locale: 'pt-PT' });

    expect(send.mock.calls[0][0].subject).toBe(
      'Confirma o teu email do BoxOps',
    );
  });

  it('sets no replyTo — there is no human sender to reply to', async () => {
    send.mockResolvedValue(undefined);
    const mailer = await build();

    await mailer.sendVerificationEmail(input);

    expect(send.mock.calls[0][0].replyTo).toBeUndefined();
  });

  it('lets a delivery failure through — the caller turns it into a status', async () => {
    send.mockRejectedValue(new MailDeliveryError('401 unauthorized'));
    const mailer = await build();

    await expect(mailer.sendVerificationEmail(input)).rejects.toThrow(
      MailDeliveryError,
    );
  });
});
