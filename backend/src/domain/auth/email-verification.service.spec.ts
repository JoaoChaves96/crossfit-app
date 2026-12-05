import { Test } from '@nestjs/testing';
import { getRepositoryToken } from '@nestjs/typeorm';
import { DataSource, EntityManager } from 'typeorm';
import { BadRequestException } from '@nestjs/common';
import { createHash } from 'crypto';
import { EmailVerificationService } from './email-verification.service';
import { EmailVerificationTokenEntity } from './entities/email-verification-token.entity';
import { UserEntity } from '../user/entities/user.entity';
import { AuthService } from './auth.service';
import { EmailVerificationMailer } from '../../infrastructure/mail/email-verification-mailer';

const sha256 = (v: string) => createHash('sha256').update(v).digest('hex');

describe('EmailVerificationService', () => {
  let service: EmailVerificationService;

  const users = { findOne: jest.fn() };
  const tokens = { findOne: jest.fn(), save: jest.fn(), count: jest.fn() };
  const mailer = { sendVerificationEmail: jest.fn() };
  const auth = { issueTokenForUser: jest.fn() };
  const manager = { update: jest.fn() };
  const dataSource = {
    transaction: jest.fn(
      (run: (m: EntityManager) => Promise<unknown>) =>
        run(manager as unknown as EntityManager) as Promise<unknown>,
    ),
  };
  const updatedWith = (entity: unknown): Record<string, unknown> => {
    const call = manager.update.mock.calls.find(([t]) => t === entity);
    if (!call) throw new Error('no transactional update for that entity');
    return call[2] as Record<string, unknown>;
  };

  const user = {
    id: 'user-1',
    email: 'jane@example.com',
    name: 'Jane',
    locale: 'pt-PT',
    emailVerifiedAt: null,
  } as UserEntity;

  beforeEach(async () => {
    jest.clearAllMocks();
    tokens.count.mockResolvedValue(0);
    tokens.save.mockImplementation((row) => Promise.resolve(row));
    users.findOne.mockResolvedValue(user);
    mailer.sendVerificationEmail.mockResolvedValue(undefined);
    auth.issueTokenForUser.mockResolvedValue('signed.jwt.token');

    const moduleRef = await Test.createTestingModule({
      providers: [
        EmailVerificationService,
        {
          provide: getRepositoryToken(EmailVerificationTokenEntity),
          useValue: tokens,
        },
        { provide: getRepositoryToken(UserEntity), useValue: users },
        { provide: EmailVerificationMailer, useValue: mailer },
        { provide: AuthService, useValue: auth },
        { provide: DataSource, useValue: dataSource },
      ],
    }).compile();
    service = moduleRef.get(EmailVerificationService);
  });

  describe('sendFor', () => {
    it('stores only the sha256 of the token, expiring in about 24 hours', async () => {
      await service.sendFor(user);

      const row = tokens.save.mock.calls[0][0];
      const mailed = mailer.sendVerificationEmail.mock.calls[0][0];
      const token = mailed.verifyLink.split('/verify-email/')[1];
      expect(token).toHaveLength(43);
      expect(row.tokenHash).toBe(sha256(token));
      expect(JSON.stringify(row)).not.toContain(token);
      const hours = (row.expiresAt.getTime() - Date.now()) / 3_600_000;
      expect(hours).toBeGreaterThan(23.9);
      expect(hours).toBeLessThanOrEqual(24);
      expect(row.userId).toBe('user-1');
      expect(row.usedAt).toBeNull();
    });

    it("mails the user's locale", async () => {
      await service.sendFor(user);
      expect(mailer.sendVerificationEmail.mock.calls[0][0].locale).toBe(
        'pt-PT',
      );
    });

    it('still resolves when the mailer rejects', async () => {
      mailer.sendVerificationEmail.mockRejectedValue(new Error('boom'));
      await expect(service.sendFor(user)).resolves.toBeUndefined();
    });
  });

  describe('resend', () => {
    it('sends nothing for an unknown address', async () => {
      users.findOne.mockResolvedValue(null);
      await expect(service.resend('x@y.z')).resolves.toBeUndefined();
      expect(mailer.sendVerificationEmail).not.toHaveBeenCalled();
    });

    it('sends nothing for an already verified user', async () => {
      users.findOne.mockResolvedValue({ ...user, emailVerifiedAt: new Date() });
      await service.resend(user.email);
      expect(mailer.sendVerificationEmail).not.toHaveBeenCalled();
    });

    it('sends nothing inside the 2-minute throttle', async () => {
      tokens.count.mockResolvedValue(1);
      await service.resend(user.email);
      expect(mailer.sendVerificationEmail).not.toHaveBeenCalled();
      const where = tokens.count.mock.calls[0][0].where;
      const cutoffAgeMs = Date.now() - where.createdAt.value.getTime();
      expect(cutoffAgeMs).toBeGreaterThan(119_000);
      expect(cutoffAgeMs).toBeLessThan(121_000);
    });

    it('sends once otherwise', async () => {
      await service.resend(user.email);
      expect(mailer.sendVerificationEmail).toHaveBeenCalledTimes(1);
    });
  });

  describe('verify', () => {
    const validRow = () => ({
      id: 'row-1',
      userId: 'user-1',
      tokenHash: 'h',
      usedAt: null,
      expiresAt: new Date(Date.now() + 3_600_000),
    });

    it('marks user and token in one transaction and returns the JWT', async () => {
      tokens.findOne.mockResolvedValue(validRow());

      await expect(service.verify('tok')).resolves.toBe('signed.jwt.token');

      expect(tokens.findOne).toHaveBeenCalledWith({
        where: { tokenHash: sha256('tok') },
      });
      expect(dataSource.transaction).toHaveBeenCalledTimes(1);
      expect(updatedWith(UserEntity).emailVerifiedAt).toBeInstanceOf(Date);
      expect(updatedWith(EmailVerificationTokenEntity).usedAt).toBeInstanceOf(
        Date,
      );
      expect(auth.issueTokenForUser).toHaveBeenCalledWith('user-1');
    });

    it.each([
      ['unknown', null],
      ['used', { ...validRow(), usedAt: new Date() }],
      ['expired', { ...validRow(), expiresAt: new Date(Date.now() - 1000) }],
    ])('rejects a %s token with the same message', async (_n, row) => {
      tokens.findOne.mockResolvedValue(row);
      const err = await service.verify('tok').catch((e) => e);
      expect(err).toBeInstanceOf(BadRequestException);
      expect(err.message).toBe('This verification link is no longer valid.');
      expect(dataSource.transaction).not.toHaveBeenCalled();
      expect(auth.issueTokenForUser).not.toHaveBeenCalled();
    });
  });
});
