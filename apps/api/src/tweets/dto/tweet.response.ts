import { ApiProperty } from '@nestjs/swagger';
import type { Tweet, User } from '../../generated/prisma/client.js';

/** Resumen público del autor de un tweet. */
export class TweetAuthorResponse {
  @ApiProperty({ format: 'uuid' })
  id!: string;

  @ApiProperty({ example: 'ana_b' })
  username!: string;

  @ApiProperty({ example: 'Ana Bello' })
  displayName!: string;
}

export class TweetResponse {
  @ApiProperty({ format: 'uuid' })
  id!: string;

  @ApiProperty({ example: 'Shipping the timeline today.' })
  content!: string;

  @ApiProperty({ format: 'date-time' })
  createdAt!: string;

  @ApiProperty({ type: TweetAuthorResponse })
  author!: TweetAuthorResponse;

  @ApiProperty()
  likeCount!: number;

  @ApiProperty({ description: 'Si quien pide le dio like' })
  likedByMe!: boolean;

  @ApiProperty({ description: 'Si quien pide es el autor (puede borrarlo)' })
  isMine!: boolean;
}

/** Tweet con su autor y, como mucho, el like de quien pide (`likes` filtrado por su id). */
export type TweetWithRelations = Tweet & {
  author: Pick<User, 'id' | 'username' | 'displayName'>;
  likes: { userId: string }[];
};

/** `include` de Prisma que arma un `TweetWithRelations` para el usuario `viewerId`. */
export function tweetInclude(viewerId: string) {
  return {
    author: { select: { id: true, username: true, displayName: true } },
    likes: { where: { userId: viewerId }, select: { userId: true } },
  } as const;
}

export function toTweetResponse(
  tweet: TweetWithRelations,
  viewerId: string,
): TweetResponse {
  return {
    id: tweet.id,
    content: tweet.content,
    createdAt: tweet.createdAt.toISOString(),
    author: {
      id: tweet.author.id,
      username: tweet.author.username,
      displayName: tweet.author.displayName,
    },
    likeCount: tweet.likeCount,
    likedByMe: tweet.likes.length > 0,
    isMine: tweet.authorId === viewerId,
  };
}
