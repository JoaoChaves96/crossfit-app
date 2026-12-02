import { Test } from '@nestjs/testing';
import { getRepositoryToken } from '@nestjs/typeorm';
import { ForbiddenException, NotFoundException } from '@nestjs/common';
import { PostAnnouncementHandler } from './post-announcement.handler';
import { PostAnnouncementCommand } from '../post-announcement.command';
import { GymStaffService } from '../../../domain/gym-staff/gym-staff.service';
import { GymMembershipEntity } from '../../../domain/gym-membership/entities/gym-membership.entity';
import { GymStaffEntity } from '../../../domain/gym-staff/entities/gym-staff.entity';
import { GymEntity } from '../../../domain/gym/entities/gym.entity';
import { NotificationService } from '../../../domain/notification/notification.service';
import { PushService } from '../../../domain/notification/push.service';

describe('PostAnnouncementHandler', () => {
  let handler: PostAnnouncementHandler;
  const isGymOwner = jest.fn();
  const findMembers = jest.fn();
  const findCoaches = jest.fn();
  const findGym = jest.fn();
  const createNotifications = jest.fn();
  const sendPushToUser = jest.fn();

  const command = new PostAnnouncementCommand(
    'owner-1',
    'gym-1',
    'No benches on Friday at noon',
  );

  beforeEach(async () => {
    [
      isGymOwner,
      findMembers,
      findCoaches,
      findGym,
      createNotifications,
      sendPushToUser,
    ].forEach((m) => m.mockReset());
    isGymOwner.mockResolvedValue(true);
    findGym.mockResolvedValue({ id: 'gym-1', name: 'Iron Box' });
    findMembers.mockResolvedValue([]);
    findCoaches.mockResolvedValue([]);
    createNotifications.mockImplementation((rows) => Promise.resolve(rows));
    sendPushToUser.mockResolvedValue(undefined);

    const moduleRef = await Test.createTestingModule({
      providers: [
        PostAnnouncementHandler,
        { provide: GymStaffService, useValue: { isGymOwner } },
        {
          provide: getRepositoryToken(GymMembershipEntity),
          useValue: { find: findMembers },
        },
        {
          provide: getRepositoryToken(GymStaffEntity),
          useValue: { find: findCoaches },
        },
        { provide: getRepositoryToken(GymEntity), useValue: { findOne: findGym } },
        { provide: NotificationService, useValue: { createNotifications } },
        { provide: PushService, useValue: { sendPushToUser } },
      ],
    }).compile();

    handler = moduleRef.get(PostAnnouncementHandler);
  });

  it('rejects a non-owner and never reads recipients', async () => {
    isGymOwner.mockResolvedValue(false);

    await expect(handler.execute(command)).rejects.toBeInstanceOf(
      ForbiddenException,
    );
    expect(findMembers).not.toHaveBeenCalled();
    expect(findCoaches).not.toHaveBeenCalled();
    expect(createNotifications).not.toHaveBeenCalled();
  });

  it('throws NotFoundException when the gym does not exist', async () => {
    findGym.mockResolvedValue(null);

    await expect(handler.execute(command)).rejects.toBeInstanceOf(
      NotFoundException,
    );
    expect(createNotifications).not.toHaveBeenCalled();
  });

  it('asks only for ACTIVE members and ACTIVE coaches of THIS gym', async () => {
    await handler.execute(command);

    expect(findMembers).toHaveBeenCalledWith({
      where: { gymId: 'gym-1', status: 'active' },
    });
    expect(findCoaches).toHaveBeenCalledWith({
      where: { gymId: 'gym-1', role: 'coach', status: 'active' },
    });
  });

  it('creates one announcement notification per recipient, titled with the gym name', async () => {
    findMembers.mockResolvedValue([{ userId: 'athlete-1' }]);
    findCoaches.mockResolvedValue([{ userId: 'coach-1' }]);

    const result = await handler.execute(command);

    expect(result).toEqual({ recipientCount: 2 });
    expect(createNotifications).toHaveBeenCalledTimes(1);
    const rows = createNotifications.mock.calls[0][0];
    expect(rows).toEqual([
      {
        userId: 'athlete-1',
        gymId: 'gym-1',
        type: 'announcement',
        title: 'Iron Box',
        body: 'No benches on Friday at noon',
        data: {},
      },
      {
        userId: 'coach-1',
        gymId: 'gym-1',
        type: 'announcement',
        title: 'Iron Box',
        body: 'No benches on Friday at noon',
        data: {},
      },
    ]);
  });

  it('excludes the author', async () => {
    findMembers.mockResolvedValue([{ userId: 'owner-1' }, { userId: 'athlete-1' }]);

    const result = await handler.execute(command);

    expect(result.recipientCount).toBe(1);
    const rows = createNotifications.mock.calls[0][0];
    expect(rows.map((r: { userId: string }) => r.userId)).toEqual(['athlete-1']);
  });

  it('notifies a user who is both a member and a coach only once', async () => {
    findMembers.mockResolvedValue([{ userId: 'both-1' }]);
    findCoaches.mockResolvedValue([{ userId: 'both-1' }]);

    const result = await handler.execute(command);

    expect(result.recipientCount).toBe(1);
    expect(createNotifications.mock.calls[0][0]).toHaveLength(1);
  });

  it('returns recipientCount 0 and writes nothing when nobody else is in the gym', async () => {
    const result = await handler.execute(command);

    expect(result).toEqual({ recipientCount: 0 });
    expect(createNotifications).not.toHaveBeenCalled();
    expect(sendPushToUser).not.toHaveBeenCalled();
  });

  it('returns without waiting for pushes to finish', async () => {
    findMembers.mockResolvedValue([{ userId: 'athlete-1' }]);
    sendPushToUser.mockReturnValue(new Promise(() => {})); // never settles

    const result = await handler.execute(command);

    expect(result.recipientCount).toBe(1);
    expect(sendPushToUser).toHaveBeenCalledTimes(1);
  });

  it('does not fail the post when a push to one recipient fails', async () => {
    findMembers.mockResolvedValue([
      { userId: 'athlete-1' },
      { userId: 'athlete-2' },
    ]);
    sendPushToUser.mockRejectedValueOnce(new Error('bad token'));

    const result = await handler.execute(command);

    expect(result.recipientCount).toBe(2);
    expect(sendPushToUser).toHaveBeenCalledTimes(2);
  });
});
