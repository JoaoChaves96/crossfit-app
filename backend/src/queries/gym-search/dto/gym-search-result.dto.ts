import { ApiProperty } from '@nestjs/swagger';

/**
 * The public projection of a listed gym: the only gym data a non-member may
 * see. Nothing about members, staff or the owner belongs here.
 */
export class GymSearchResultDto {
  @ApiProperty({
    example: 'b6f1c9a0-1234-4cde-9f00-0a1b2c3d4e5f',
    description: 'Gym id',
  })
  id: string;

  @ApiProperty({ example: 'CrossFit Downtown', description: 'Name of the gym' })
  name: string;

  @ApiProperty({
    type: String,
    nullable: true,
    example: 'A community-driven box focused on functional fitness.',
    description: 'Optional description of the gym',
  })
  description: string | null;

  @ApiProperty({
    example: '123 Main St, Lisbon',
    description: 'Physical location of the gym',
  })
  location: string;

  @ApiProperty({
    type: String,
    nullable: true,
    example: 'https://cdn.example.com/logo.png',
    description: 'Optional logo URL',
  })
  logoUrl: string | null;
}
