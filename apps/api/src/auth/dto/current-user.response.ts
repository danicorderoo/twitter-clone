import { ApiProperty } from '@nestjs/swagger';
import type { User } from '../../generated/prisma/client.js';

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
    followerCount: user.followerCount,
    followingCount: user.followingCount,
    tweetCount: user.tweetCount,
    createdAt: user.createdAt.toISOString(),
  };
}
