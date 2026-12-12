import { Injectable } from '@nestjs/common';
import { PrismaService } from '../prisma/prisma.service.js';
import { tweetNotFound } from '../tweets/tweet-id.js';
import type { LikeStateResponse } from './dto/like-state.response.js';

@Injectable()
export class LikesService {
  constructor(private readonly prisma: PrismaService) {}

  /** Like idempotente: un único like por usuario y tweet; `likeCount` sube solo si se creó la fila. */
  async like(userId: string, tweetId: string): Promise<LikeStateResponse> {
    await this.ensureTweet(tweetId);
    return this.prisma.$transaction(async (tx) => {
      const { count } = await tx.like.createMany({
        data: [{ userId, tweetId }],
        skipDuplicates: true,
      });
      const { likeCount } =
        count === 1
          ? await tx.tweet.update({
              where: { id: tweetId },
              data: { likeCount: { increment: 1 } },
              select: { likeCount: true },
            })
          : await tx.tweet.findUniqueOrThrow({
              where: { id: tweetId },
              select: { likeCount: true },
            });
      return { liked: true, likeCount };
    });
  }

  /** Quitar like, idempotente: `likeCount` baja solo si se borró la fila. */
  async unlike(userId: string, tweetId: string): Promise<LikeStateResponse> {
    await this.ensureTweet(tweetId);
    return this.prisma.$transaction(async (tx) => {
      const { count } = await tx.like.deleteMany({
        where: { userId, tweetId },
      });
      const { likeCount } =
        count === 1
          ? await tx.tweet.update({
              where: { id: tweetId },
              data: { likeCount: { decrement: 1 } },
              select: { likeCount: true },
            })
          : await tx.tweet.findUniqueOrThrow({
              where: { id: tweetId },
              select: { likeCount: true },
            });
      return { liked: false, likeCount };
    });
  }

  private async ensureTweet(tweetId: string): Promise<void> {
    const exists = await this.prisma.tweet.count({ where: { id: tweetId } });
    if (exists === 0) throw tweetNotFound();
  }
}
