import { ApiProperty } from '@nestjs/swagger';
import type { User } from '../../generated/prisma/client.js';
import { mediaUrl } from '../../media/media-url.js';

/** La cuenta de quien tiene la sesión. Nunca incluye el hash de la contraseña. */
export class CurrentUserResponse {
  @ApiProperty({ format: 'uuid' })
  id!: string;

  @ApiProperty({ example: 'ana@pulse.test' })
  email!: string;

  @ApiProperty({ example: 'ana_b' })
  username!: string;

  @ApiProperty({ example: 'Ana Bello' })
  displayName!: string;

  @ApiProperty({ example: '' })
  bio!: string;

  @ApiProperty({
    type: String,
    nullable: true,
    example: '/api/media/0b8f2a52-6f1e-4c3a-9b1d-2f6e8a1c4d5e.png',
    description: 'URL del avatar subido, o null si usa el de iniciales',
  })
  avatarUrl!: string | null;

  @ApiProperty()
  followerCount!: number;

  @ApiProperty()
  followingCount!: number;

  @ApiProperty()
  tweetCount!: number;

  @ApiProperty({ format: 'date-time' })
  createdAt!: string;
}

export function toCurrentUserResponse(user: User): CurrentUserResponse {
  return {
    id: user.id,
    email: user.email,
    username: user.username,
    displayName: user.displayName,
    bio: user.bio,
    avatarUrl: mediaUrl(user.avatarPath),
    followerCount: user.followerCount,
    followingCount: user.followingCount,
    tweetCount: user.tweetCount,
    createdAt: user.createdAt.toISOString(),
  };
}
