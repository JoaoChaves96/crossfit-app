import {
  Injectable,
  ServiceUnavailableException,
  UnauthorizedException,
} from '@nestjs/common';
import { OAuth2Client } from 'google-auth-library';

export interface GoogleIdentity {
  sub: string;
  email: string;
  emailVerified: boolean;
  name: string | null;
}

/**
 * Checks a Google ID token's signature, expiry and audience. Wrapped in its own
 * class so tests replace it: Google is never called from a test run.
 *
 * Every failure is the same 401 — telling a forged token from an expired one
 * helps nobody but an attacker. A missing GOOGLE_CLIENT_ID is a 503, never an
 * accept-all: an unset audience must not weaken verification.
 */
@Injectable()
export class GoogleTokenVerifier {
  private client: OAuth2Client | null = null;

  async verify(idToken: string): Promise<GoogleIdentity> {
    const audience = process.env.GOOGLE_CLIENT_ID;
    if (!audience) {
      throw new ServiceUnavailableException(
        'Google sign-in is not configured.',
      );
    }

    try {
      this.client ??= new OAuth2Client();
      const ticket = await this.client.verifyIdToken({ idToken, audience });
      const payload = ticket.getPayload();
      if (!payload?.sub || !payload.email) {
        throw new Error('token has no subject or email');
      }
      return {
        sub: payload.sub,
        email: payload.email,
        emailVerified: payload.email_verified === true,
        name: payload.name ?? null,
      };
    } catch {
      throw new UnauthorizedException('Sign-in failed.');
    }
  }
}
