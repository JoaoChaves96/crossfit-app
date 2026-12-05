import {
  ServiceUnavailableException,
  UnauthorizedException,
} from '@nestjs/common';

const verifyIdToken = jest.fn();
jest.mock('google-auth-library', () => ({
  OAuth2Client: jest.fn().mockImplementation(() => ({ verifyIdToken })),
}));

import { GoogleTokenVerifier } from './google-token-verifier';

describe('GoogleTokenVerifier', () => {
  const verifier = new GoogleTokenVerifier();
  const original = process.env.GOOGLE_CLIENT_ID;

  beforeEach(() => {
    jest.clearAllMocks();
    process.env.GOOGLE_CLIENT_ID = 'client-123.apps.googleusercontent.com';
  });
  afterAll(() => {
    process.env.GOOGLE_CLIENT_ID = original;
  });

  const ticket = (payload: object | undefined) => ({
    getPayload: () => payload,
  });

  it('maps the payload and checks the audience against our client id', async () => {
    verifyIdToken.mockResolvedValue(
      ticket({
        sub: 'g-1',
        email: 'ana@example.com',
        email_verified: true,
        name: 'Ana',
      }),
    );

    await expect(verifier.verify('tok')).resolves.toEqual({
      sub: 'g-1',
      email: 'ana@example.com',
      emailVerified: true,
      name: 'Ana',
    });
    expect(verifyIdToken).toHaveBeenCalledWith({
      idToken: 'tok',
      audience: 'client-123.apps.googleusercontent.com',
    });
  });

  it('reports a missing name as null and an absent email_verified as false', async () => {
    verifyIdToken.mockResolvedValue(
      ticket({ sub: 'g-1', email: 'ana@example.com' }),
    );
    await expect(verifier.verify('tok')).resolves.toMatchObject({
      name: null,
      emailVerified: false,
    });
  });

  it.each([
    [
      'verification rejects',
      () => verifyIdToken.mockRejectedValue(new Error('bad')),
    ],
    ['no payload', () => verifyIdToken.mockResolvedValue(ticket(undefined))],
    [
      'no sub',
      () => verifyIdToken.mockResolvedValue(ticket({ email: 'a@b.c' })),
    ],
    ['no email', () => verifyIdToken.mockResolvedValue(ticket({ sub: 'g' }))],
  ])('answers %s with the one 401', async (_n, arrange) => {
    arrange();
    const err = await verifier.verify('tok').catch((e) => e);
    expect(err).toBeInstanceOf(UnauthorizedException);
    expect(err.message).toBe('Sign-in failed.');
  });

  it('answers 503 when GOOGLE_CLIENT_ID is not configured', async () => {
    delete process.env.GOOGLE_CLIENT_ID;
    await expect(verifier.verify('tok')).rejects.toBeInstanceOf(
      ServiceUnavailableException,
    );
    expect(verifyIdToken).not.toHaveBeenCalled();
  });
});
