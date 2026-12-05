import {
  ConflictException,
  Injectable,
  UnauthorizedException,
} from '@nestjs/common';
import { InjectRepository } from '@nestjs/typeorm';
import { Repository } from 'typeorm';
import { v4 as uuidv4 } from 'uuid';
import { UserEntity } from '../user/entities/user.entity';
import { AuthService } from './auth.service';
import { GoogleIdentity, GoogleTokenVerifier } from './google-token-verifier';

const PG_UNIQUE_VIOLATION = '23505';

function isUniqueViolation(err: unknown): boolean {
  const e = err as { code?: string; driverError?: { code?: string } };
  return (e?.code ?? e?.driverError?.code) === PG_UNIQUE_VIOLATION;
}

/**
 * Sign in (or up) with a Google ID token. Resolution order is part of the
 * security model, not an implementation detail:
 *
 *  1. The Google account id wins, so an email changed at Google does not
 *     orphan the user.
 *  2. Otherwise the address merges into the existing account. Google proved the
 *     address (`email_verified` is required), so that is safe, with one catch:
 *     an account whose address was never verified may belong to a squatter who
 *     registered someone else's email with their own password. Linking such an
 *     account verifies it AND clears its password.
 *  3. Otherwise a new passwordless, already-verified user is created.
 *
 * A different Google id on the same email is refused, never overwritten.
 */
@Injectable()
export class SocialLoginService {
  constructor(
    @InjectRepository(UserEntity)
    private readonly userRepository: Repository<UserEntity>,
    private readonly verifier: GoogleTokenVerifier,
    private readonly authService: AuthService,
  ) {}

  async signIn(
    provider: 'google',
    idToken: string,
    locale?: string,
  ): Promise<string> {
    void provider; // only Google exists; the DTO already rejects anything else
    const identity = await this.verifier.verify(idToken);
    if (!identity.emailVerified) {
      throw new UnauthorizedException('Sign-in failed.');
    }

    let userId: string;
    try {
      userId = await this.resolve(identity, locale);
    } catch (err) {
      if (!isUniqueViolation(err)) throw err;
      // Two first sign-ins raced and the other one won; its row exists now.
      userId = await this.resolve(identity, locale);
    }
    return this.authService.issueTokenForUser(userId);
  }

  private async resolve(
    identity: GoogleIdentity,
    locale?: string,
  ): Promise<string> {
    const socialLoginId = `google:${identity.sub}`;

    const linked = await this.userRepository.findOne({
      where: { socialLoginId },
    });
    if (linked) return linked.id;

    const byEmail = await this.userRepository
      .createQueryBuilder('u')
      .where('lower(u.email) = lower(:email)', { email: identity.email })
      .getOne();

    if (byEmail) {
      if (byEmail.socialLoginId && byEmail.socialLoginId !== socialLoginId) {
        throw new ConflictException(
          'This email is linked to a different Google account.',
        );
      }
      byEmail.socialLoginId = socialLoginId;
      if (!byEmail.emailVerifiedAt) {
        byEmail.emailVerifiedAt = new Date();
        byEmail.passwordHash = null;
      }
      await this.userRepository.save(byEmail);
      return byEmail.id;
    }

    const user = this.userRepository.create({
      id: uuidv4(),
      email: identity.email,
      name: identity.name ?? identity.email.split('@')[0],
      passwordHash: null,
      socialLoginId,
      locale: locale ?? null,
      status: 'active',
      emailVerifiedAt: new Date(),
    });
    await this.userRepository.save(user);
    return user.id;
  }
}
