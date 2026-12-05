import { Test } from '@nestjs/testing';
import { getRepositoryToken } from '@nestjs/typeorm';
import { ConflictException, UnauthorizedException } from '@nestjs/common';
import { SocialLoginService } from './social-login.service';
import { GoogleTokenVerifier } from './google-token-verifier';
import { AuthService } from './auth.service';
import { UserEntity } from '../user/entities/user.entity';

describe('SocialLoginService', () => {
  let service: SocialLoginService;

  const verifier = { verify: jest.fn() };
  const auth = { issueTokenForUser: jest.fn() };
  const emailQuery = { getOne: jest.fn() };
  const qb = {
    where: jest.fn().mockReturnThis(),
    getOne: emailQuery.getOne,
  };
  const users = {
    findOne: jest.fn(),
    save: jest.fn(),
    create: jest.fn((v) => v),
    createQueryBuilder: jest.fn(() => qb),
  };

  const identity = {
    sub: 'g-1',
    email: 'Ana@Example.com',
    emailVerified: true,
    name: 'Ana Silva',
  };

  beforeEach(async () => {
    jest.clearAllMocks();
    verifier.verify.mockResolvedValue(identity);
    auth.issueTokenForUser.mockResolvedValue('jwt');
    users.findOne.mockResolvedValue(null);
    emailQuery.getOne.mockResolvedValue(null);
    users.save.mockImplementation((u) => Promise.resolve(u));

    const moduleRef = await Test.createTestingModule({
      providers: [
        SocialLoginService,
        { provide: GoogleTokenVerifier, useValue: verifier },
        { provide: AuthService, useValue: auth },
        { provide: getRepositoryToken(UserEntity), useValue: users },
      ],
    }).compile();
    service = moduleRef.get(SocialLoginService);
  });

  it('refuses an unverified Google email with the one 401 and touches nothing', async () => {
    verifier.verify.mockResolvedValue({ ...identity, emailVerified: false });
    await expect(service.signIn('google', 'tok')).rejects.toBeInstanceOf(
      UnauthorizedException,
    );
    expect(users.save).not.toHaveBeenCalled();
    expect(auth.issueTokenForUser).not.toHaveBeenCalled();
  });

  it('signs in by Google id without looking at the email', async () => {
    users.findOne.mockResolvedValue({ id: 'u1', socialLoginId: 'google:g-1' });
    await expect(service.signIn('google', 'tok')).resolves.toBe('jwt');
    expect(users.findOne).toHaveBeenCalledWith({
      where: { socialLoginId: 'google:g-1' },
    });
    expect(users.createQueryBuilder).not.toHaveBeenCalled();
    expect(auth.issueTokenForUser).toHaveBeenCalledWith('u1');
  });

  it('matches the email case-insensitively', async () => {
    await service.signIn('google', 'tok');
    expect(qb.where).toHaveBeenCalledWith('lower(u.email) = lower(:email)', {
      email: 'Ana@Example.com',
    });
  });

  it('links a verified account and keeps its password', async () => {
    const existing = {
      id: 'u2',
      email: 'ana@example.com',
      passwordHash: 'hash',
      socialLoginId: null,
      emailVerifiedAt: new Date('2026-01-01'),
    };
    emailQuery.getOne.mockResolvedValue(existing);

    await expect(service.signIn('google', 'tok')).resolves.toBe('jwt');

    const saved = users.save.mock.calls[0][0];
    expect(saved.socialLoginId).toBe('google:g-1');
    expect(saved.passwordHash).toBe('hash');
    expect(saved.emailVerifiedAt).toEqual(new Date('2026-01-01'));
  });

  it('links an UNVERIFIED account, verifies it and clears its password', async () => {
    emailQuery.getOne.mockResolvedValue({
      id: 'u3',
      email: 'ana@example.com',
      passwordHash: 'squatter-hash',
      socialLoginId: null,
      emailVerifiedAt: null,
    });

    await service.signIn('google', 'tok');

    const saved = users.save.mock.calls[0][0];
    expect(saved.socialLoginId).toBe('google:g-1');
    expect(saved.emailVerifiedAt).toBeInstanceOf(Date);
    expect(saved.passwordHash).toBeNull();
  });

  it('refuses to overwrite a different Google id with a 409', async () => {
    emailQuery.getOne.mockResolvedValue({
      id: 'u4',
      socialLoginId: 'google:someone-else',
      emailVerifiedAt: new Date(),
    });
    await expect(service.signIn('google', 'tok')).rejects.toBeInstanceOf(
      ConflictException,
    );
    expect(users.save).not.toHaveBeenCalled();
  });

  it('creates a passwordless, verified user from Google details', async () => {
    await service.signIn('google', 'tok', 'pt-PT');

    const created = users.create.mock.calls[0][0];
    expect(created).toMatchObject({
      email: 'Ana@Example.com',
      name: 'Ana Silva',
      locale: 'pt-PT',
      status: 'active',
      passwordHash: null,
      socialLoginId: 'google:g-1',
    });
    expect(created.emailVerifiedAt).toBeInstanceOf(Date);
    expect(typeof created.id).toBe('string');
  });

  it("falls back to the email's local part when Google gives no name", async () => {
    verifier.verify.mockResolvedValue({ ...identity, name: null });
    await service.signIn('google', 'tok');
    expect(users.create.mock.calls[0][0].name).toBe('Ana');
  });

  it('re-reads once after a unique violation and signs in', async () => {
    users.save.mockRejectedValueOnce(
      Object.assign(new Error('dup'), { code: '23505' }),
    );
    // second pass: the racing request has already created the user
    users.findOne
      .mockResolvedValueOnce(null)
      .mockResolvedValueOnce({ id: 'winner', socialLoginId: 'google:g-1' });

    await expect(service.signIn('google', 'tok')).resolves.toBe('jwt');
    expect(auth.issueTokenForUser).toHaveBeenCalledWith('winner');
  });

  it('does not swallow other database errors', async () => {
    users.save.mockRejectedValueOnce(new Error('connection lost'));
    await expect(service.signIn('google', 'tok')).rejects.toThrow(
      'connection lost',
    );
  });
});
