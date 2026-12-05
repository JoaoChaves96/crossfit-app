import { BadRequestException, Injectable, Logger } from '@nestjs/common';
import { InjectRepository } from '@nestjs/typeorm';
import { DataSource, IsNull, MoreThan, Repository } from 'typeorm';
import { createHash, randomBytes } from 'crypto';
import { v4 as uuid } from 'uuid';
import { resolveLocale } from '../../infrastructure/i18n/locales';
import { EmailVerificationMailer } from '../../infrastructure/mail/email-verification-mailer';
import { UserEntity } from '../user/entities/user.entity';
import { AuthService } from './auth.service';
import { EmailVerificationTokenEntity } from './entities/email-verification-token.entity';

const TOKEN_BYTE_LENGTH = 32;
const TOKEN_TTL_HOURS = 24;
const RESEND_THROTTLE_MINUTES = 2;

/** One message for unknown, expired and used alike: telling them apart tells
 *  an attacker which tokens have existed. */
const INVALID_TOKEN_MESSAGE = 'This verification link is no longer valid.';

/**
 * Proves a user owns their email address. Mirrors PasswordResetService:
 * hashed single-use tokens, throttle counted from the rows already written
 * (staging runs two machines), nothing in the responses that distinguishes
 * known from unknown addresses.
 */
@Injectable()
export class EmailVerificationService {
  private readonly logger = new Logger(EmailVerificationService.name);

  constructor(
    @InjectRepository(EmailVerificationTokenEntity)
    private readonly tokenRepository: Repository<EmailVerificationTokenEntity>,
    @InjectRepository(UserEntity)
    private readonly userRepository: Repository<UserEntity>,
    private readonly mailer: EmailVerificationMailer,
    private readonly authService: AuthService,
    private readonly dataSource: DataSource,
  ) {}

  /** Mint a token and mail it. Never throws: the row is persisted and the
   *  caller (register) must not learn whether the send worked. */
  async sendFor(user: UserEntity): Promise<void> {
    const token = randomBytes(TOKEN_BYTE_LENGTH)
      .toString('base64url')
      .slice(0, 43);
    const expiresAt = new Date(Date.now() + TOKEN_TTL_HOURS * 3_600_000);

    const row = new EmailVerificationTokenEntity();
    row.id = uuid();
    row.userId = user.id;
    row.tokenHash = this.hashToken(token);
    row.expiresAt = expiresAt;
    row.usedAt = null;
    // App clock, never the column default: the throttle compares this against
    // a cutoff computed here (see PasswordResetService.requestReset).
    row.createdAt = new Date();
    await this.tokenRepository.save(row);

    try {
      await this.mailer.sendVerificationEmail({
        email: user.email,
        recipientName: user.name ?? null,
        locale: resolveLocale(user.locale),
        verifyLink: this.buildVerifyLink(token),
        expiresAt,
      });
    } catch (err) {
      // The address, never the token.
      this.logger.warn(
        `Verification for ${user.email} was NOT delivered: ` +
          `${err instanceof Error ? err.message : String(err)}`,
      );
    }
  }

  /** Void on every path: unknown, already verified, throttled, sent. */
  async resend(email: string): Promise<void> {
    const user = await this.userRepository.findOne({ where: { email } });
    if (!user || user.emailVerifiedAt) return;

    const recent = await this.tokenRepository.count({
      where: {
        userId: user.id,
        usedAt: IsNull(),
        createdAt: MoreThan(
          new Date(Date.now() - RESEND_THROTTLE_MINUTES * 60_000),
        ),
      },
    });
    if (recent > 0) return;

    await this.sendFor(user);
  }

  /** Consume a token, mark the user verified, and sign them in. */
  async verify(token: string): Promise<string> {
    const row = await this.tokenRepository.findOne({
      where: { tokenHash: this.hashToken(token) },
    });
    if (!row || row.usedAt !== null || new Date() > row.expiresAt) {
      throw new BadRequestException(INVALID_TOKEN_MESSAGE);
    }

    // One transaction: split, a failure between them leaves a verified user
    // with a replayable token.
    const now = new Date();
    await this.dataSource.transaction(async (manager) => {
      await manager.update(UserEntity, row.userId, { emailVerifiedAt: now });
      await manager.update(EmailVerificationTokenEntity, row.id, {
        usedAt: now,
      });
    });

    // Through AuthService so the claims match what login produces.
    return this.authService.issueTokenForUser(row.userId);
  }

  private hashToken(token: string): string {
    return createHash('sha256').update(token).digest('hex');
  }

  /** The single place a verification link is composed. Localhost fallback, as
   *  in PasswordResetService: every deployed environment sets FRONTEND_URL. */
  private buildVerifyLink(token: string): string {
    const frontendUrl = process.env.FRONTEND_URL || 'http://localhost:8081';
    return `${frontendUrl}/verify-email/${token}`;
  }
}
