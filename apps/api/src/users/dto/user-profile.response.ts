import { ApiProperty } from '@nestjs/swagger';
import type { User } from '../../generated/prisma/client.js';
import { mediaUrl } from '../../media/media-url.js';

/** Campos del perfil que la API lee de la base (nunca email ni hash). */
export type ProfileRecord = Pick<
  User,
  | 'id'
  | 'username'
  | 'displayName'
  | 'bio'
  | 'createdAt'
  | 'followerCount'
  | 'followingCount'
  | 'tweetCount'
  | 'avatarPath'
>;

/** Cabecera de perfil de una cuenta, desde el punto de vista de quien pide. */
export class UserProfileResponse {
  @ApiProperty({ format: 'uuid' })
  id!: string;

  @ApiProperty({ example: 'ana_b' })
  username!: string;

  @ApiProperty({ example: 'Ana Bello' })
  displayName!: string;

  @ApiProperty({ example: 'Construyendo Pulse.' })
  bio!: string;

  @ApiProperty({ format: 'date-time' })
  createdAt!: string;

  @ApiProperty()
  followerCount!: number;

  @ApiProperty()
  followingCount!: number;

  @ApiProperty()
  tweetCount!: number;

  @ApiProperty({ description: 'Si la cuenta es la de quien pide' })
  isMe!: boolean;

  @ApiProperty({ description: 'Si quien pide sigue a esta cuenta' })
  followedByMe!: boolean;

  @ApiProperty({
    type: String,
    nullable: true,
    example: '/api/media/0b8f2a52-6f1e-4c3a-9b1d-2f6e8a1c4d5e.png',
    description: 'URL del avatar subido, o null si usa el de iniciales',
  })
  avatarUrl!: string | null;
}

export function toUserProfileResponse(
  user: ProfileRecord,
  viewerId: string,
  followedByMe: boolean,
): UserProfileResponse {
  return {
    id: user.id,
    username: user.username,
    displayName: user.displayName,
    bio: user.bio,
    createdAt: user.createdAt.toISOString(),
    followerCount: user.followerCount,
    followingCount: user.followingCount,
    tweetCount: user.tweetCount,
    isMe: user.id === viewerId,
    followedByMe,
    avatarUrl: mediaUrl(user.avatarPath),
  };
}
