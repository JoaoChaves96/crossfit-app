import { ApiProperty } from '@nestjs/swagger';

export class GymProfileDto {
  @ApiProperty({
    example: 'uuid-gym-id',
    description: 'Unique identifier for the gym',
  })
  id: string;

  @ApiProperty({
    example: 'CrossFit Downtown',
    description: 'Name of the gym',
  })
  name: string;

  @ApiProperty({
    type: String,
    example: 'A community-driven CrossFit box focused on functional fitness.',
    description: 'Optional description of the gym',
    nullable: true,
  })
  description: string | null;

  @ApiProperty({
    example: '123 Main St, New York, NY',
    description: 'Physical location of the gym',
  })
  location: string;

  @ApiProperty({
    example: 'Europe/Lisbon',
    description: 'IANA time zone the gym schedules in',
  })
  timezone: string;

  @ApiProperty({
    example: false,
    description:
      'Whether the gym appears in find-a-box search (off by default)',
  })
  listed: boolean;

  @ApiProperty({
    type: Number,
    nullable: true,
    example: 38.7223,
    description:
      'Latitude of the pin on the find-a-box map; null while unlisted or when the address could not be placed',
  })
  latitude: number | null;

  @ApiProperty({
    type: Number,
    nullable: true,
    example: -9.1393,
    description:
      'Longitude of the pin on the find-a-box map; null while unlisted or when the address could not be placed',
  })
  longitude: number | null;

  @ApiProperty({
    type: String,
    nullable: true,
    example: 'https://files.example.com/gym-logos/uuid/uuid.jpg',
    description: "Public URL of the box's avatar, or null when it has none",
  })
  logoUrl: string | null;

  @ApiProperty({
    example: 'active',
    enum: ['active', 'pending_approval', 'suspended'],
    description: 'Current lifecycle status of the gym',
  })
  status: 'active' | 'pending_approval' | 'suspended';

  @ApiProperty({
    example: '2024-01-15T10:00:00.000Z',
    description: 'Timestamp when the gym was created',
  })
  createdAt: Date;
}
