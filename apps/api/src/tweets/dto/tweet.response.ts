import { ApiProperty } from '@nestjs/swagger';
import type { Tweet, User } from '../../generated/prisma/client.js';
import { mediaUrl } from '../../media/media-url.js';

/** Resumen público del autor de un tweet. */
export class TweetAuthorResponse {
  @ApiProperty({ format: 'uuid' })
  id!: string;

  @ApiProperty({ example: 'ana_b' })
  username!: string;

  @ApiProperty({ example: 'Ana Bello' })
  displayName!: string;

  @ApiProperty({
    type: String,
    nullable: true,
    example: '/api/media/0b8f2a52-6f1e-4c3a-9b1d-2f6e8a1c4d5e.png',
    description: 'URL del avatar subido, o null si usa el de iniciales',
  })
  avatarUrl!: string | null;
}

/** Post al que responde una respuesta: su id y el username de su autor. */
export class TweetReplyToResponse {
  @ApiProperty({ format: 'uuid' })
  id!: string;

  @ApiProperty({ example: 'beto' })
  username!: string;
}

export class TweetResponse {
  @ApiProperty({ format: 'uuid' })
  id!: string;

  @ApiProperty({ example: 'Shipping the timeline today.' })
  content!: string;

  @ApiProperty({ format: 'date-time' })
  createdAt!: string;

  @ApiProperty({
    type: String,
    nullable: true,
    example: '/api/media/0b8f2a52-6f1e-4c3a-9b1d-2f6e8a1c4d5e.webp',
    description: 'URL de la imagen adjunta, o null si no tiene',
  })
  imageUrl!: string | null;

  @ApiProperty({ type: TweetAuthorResponse })
  author!: TweetAuthorResponse;

  @ApiProperty()
  likeCount!: number;

  @ApiProperty({ description: 'Respuestas directas' })
  replyCount!: number;

  @ApiProperty({
    type: TweetReplyToResponse,
    nullable: true,
    description: 'Post al que responde, o null si es un post raíz',
  })
  replyTo!: TweetReplyToResponse | null;

  @ApiProperty({ description: 'Si quien pide le dio like' })
  likedByMe!: boolean;

  @ApiProperty({ description: 'Si quien pide es el autor (puede borrarlo)' })
  isMine!: boolean;
}

/** Tweet con su autor y, como mucho, el like de quien pide (`likes` filtrado por su id). */
export type TweetWithRelations = Tweet & {
  author: Pick<User, 'id' | 'username' | 'displayName' | 'avatarPath'>;
  likes: { userId: string }[];
  replyTo: { id: string; author: Pick<User, 'username'> } | null;
};

/** `include` de Prisma que arma un `TweetWithRelations` para el usuario `viewerId`. */
export function tweetInclude(viewerId: string) {
  return {
    author: {
      select: { id: true, username: true, displayName: true, avatarPath: true },
    },
    likes: { where: { userId: viewerId }, select: { userId: true } },
    replyTo: { select: { id: true, author: { select: { username: true } } } },
  } as const;
}

export function toTweetResponse(
  tweet: TweetWithRelations,
  viewerId: string,
): TweetResponse {
  return {
    id: tweet.id,
    content: tweet.content,
    imageUrl: mediaUrl(tweet.imagePath),
    createdAt: tweet.createdAt.toISOString(),
    author: {
      id: tweet.author.id,
      username: tweet.author.username,
      displayName: tweet.author.displayName,
      avatarUrl: mediaUrl(tweet.author.avatarPath),
    },
    likeCount: tweet.likeCount,
    replyCount: tweet.replyCount,
    replyTo: tweet.replyTo
      ? { id: tweet.replyTo.id, username: tweet.replyTo.author.username }
      : null,
    likedByMe: tweet.likes.length > 0,
    isMine: tweet.authorId === viewerId,
  };
}
