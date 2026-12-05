import { Test } from '@nestjs/testing';
import { ForbiddenException, UnauthorizedException } from '@nestjs/common';
import { getRepositoryToken } from '@nestjs/typeorm';
import { JwtService } from '@nestjs/jwt';
import { AuthService } from './auth.service';
import { hashPassword } from './password-hashing';
import { UserEntity } from '../user/entities/user.entity';
import { GymStaffEntity } from '../gym-staff/entities/gym-staff.entity';
import { GymMembershipEntity } from '../gym-membership/entities/gym-membership.entity';

describe('AuthService register/login with email verification', () => {
  let service: AuthService;
  const users = {
    findOne: jest.fn(),
    create: jest.fn((v) => v),
    save: jest.fn((v) => Promise.resolve(v)),
  };
  const sign = jest.fn().mockReturnValue('signed.jwt');

  beforeEach(async () => {
    jest.clearAllMocks();
    const moduleRef = await Test.createTestingModule({
      providers: [
        AuthService,
        { provide: getRepositoryToken(UserEntity), useValue: users },
        {
          provide: getRepositoryToken(GymStaffEntity),
          useValue: { findOne: jest.fn().mockResolvedValue(null) },
        },
        {
          provide: getRepositoryToken(GymMembershipEntity),
          useValue: { findOne: jest.fn().mockResolvedValue(null) },
        },
        { provide: JwtService, useValue: { sign } },
      ],
    }).compile();
    service = moduleRef.get(AuthService);
  });

  it('register returns the unverified user and signs no token', async () => {
    users.findOne.mockResolvedValue(null);

    const user = await service.register('a@b.co', 'pw', 'Ana', 'pt-PT');

    expect(user.email).toBe('a@b.co');
    expect(user.emailVerifiedAt).toBeNull();
    expect(sign).not.toHaveBeenCalled();
  });

  describe('login', () => {
    const base = { id: 'u1', email: 'a@b.co' };

    it('refuses a correct password on an unverified account', async () => {
      users.findOne.mockResolvedValue({
        ...base,
        passwordHash: await hashPassword('pw'),
        emailVerifiedAt: null,
      });
      const err = await service.login('a@b.co', 'pw').catch((e) => e);
      expect(err).toBeInstanceOf(ForbiddenException);
      expect(err.getResponse()).toMatchObject({ code: 'EMAIL_NOT_VERIFIED' });
      expect(sign).not.toHaveBeenCalled();
    });

    it('answers a WRONG password on an unverified account with the plain 401', async () => {
      users.findOne.mockResolvedValue({
        ...base,
        passwordHash: await hashPassword('pw'),
        emailVerifiedAt: null,
      });
      await expect(service.login('a@b.co', 'nope')).rejects.toBeInstanceOf(
        UnauthorizedException,
      );
    });

    it('signs a token for a verified account', async () => {
      users.findOne.mockResolvedValue({
        ...base,
        passwordHash: await hashPassword('pw'),
        emailVerifiedAt: new Date(),
      });
      await expect(service.login('a@b.co', 'pw')).resolves.toBe('signed.jwt');
    });
  });
});
