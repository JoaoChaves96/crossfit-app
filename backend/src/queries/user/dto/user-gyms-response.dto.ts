import { ApiProperty } from '@nestjs/swagger';

export class UserGymDto {
  @ApiProperty({ description: 'Gym ID', example: 'uuid-gym-id' })
  gymId: string;

  @ApiProperty({ description: 'Gym name', example: 'CrossFit Downtown' })
  gymName: string;

  @ApiProperty({
    description: "The caller's role at this gym",
    enum: ['owner', 'coach', 'athlete'],
    example: 'coach',
  })
  role: 'owner' | 'coach' | 'athlete';

  @ApiProperty({
    description:
      'Lifecycle status of the gym. Anything but active is a read-only freeze (see Gym Suspension Is A Read-Only Freeze).',
    enum: ['active', 'pending_approval', 'suspended'],
    example: 'active',
  })
  status: 'active' | 'pending_approval' | 'suspended';

  @ApiProperty({
    type: String,
    nullable: true,
    description: "Public URL of the box's avatar, or null when it has none",
    example: 'https://files.example.com/gym-logos/uuid/uuid.jpg',
  })
  logoUrl: string | null;
}

export class GetUserGymsResponseDto {
  @ApiProperty({
    description:
      'Every gym the caller is actively attached to, staff first. More than one entry means the gym switcher applies.',
    type: [UserGymDto],
  })
  gyms: UserGymDto[];
}
