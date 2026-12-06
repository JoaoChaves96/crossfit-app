import { ApiProperty } from '@nestjs/swagger';
import type { InviteRole } from '../../../domain/invite/entities/invite.entity';
export class InviteListItemDto {
  @ApiProperty({
    description: 'Unique identifier of the invite',
    example: 'uuid-invite-id',
  })
  id!: string;

  @ApiProperty({
    description: 'Email address the invite was sent to',
    example: 'athlete@example.com',
  })
  inviteeEmail!: string;

  @ApiProperty({
    description: 'Unique invite token used in the invite link',
    example: 'abc123xyz...',
  })
  inviteToken!: string;

  @ApiProperty({
    description:
      'Full acceptance URL, built by the API from FRONTEND_URL. The only place an invite link ' +
      'is composed — clients must not rebuild it from their own origin, or the link in the ' +
      'invite email and the one behind Copy link could name different hosts.',
    example: 'https://app.boxops.dev/invite/abc123xyz',
  })
  inviteLink!: string;

  @ApiProperty({
    description: 'What accepting this invite makes the invitee',
    enum: ['athlete', 'coach'],
    example: 'coach',
  })
  role!: InviteRole;

  @ApiProperty({
    description: 'Current status of the invite',
    enum: ['pending', 'accepted', 'expired', 'revoked'],
    example: 'pending',
  })
  status!: string;

  @ApiProperty({
    description: 'ISO timestamp when the invite was created',
    example: '2026-05-01T10:00:00.000Z',
  })
  createdAt!: string;

  @ApiProperty({
    description: 'ISO timestamp when the invite expires',
    example: '2026-05-08T10:00:00.000Z',
  })
  expiresAt!: string;

  @ApiProperty({
    type: String,
    description:
      'ISO timestamp when the invite was accepted, or null if not accepted',
    example: '2026-05-03T14:00:00.000Z',
    nullable: true,
  })
  acceptedAt!: string | null;

  @ApiProperty({
    type: String,
    description:
      'Name of the membership plan the owner chose for this invite, or null when none was chosen or the plan no longer exists',
    example: 'Unlimited',
    nullable: true,
  })
  membershipPlanName!: string | null;
}
