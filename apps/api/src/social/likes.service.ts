import { Injectable } from '@nestjs/common';
import { prismaErrorCode } from '../common/prisma-error.js';
import { NotificationsService } from '../notifications/notifications.service.js';
import { PrismaService } from '../prisma/prisma.service.js';
import { tweetNotFound } from '../tweets/tweet-id.js';
import type { LikeStateResponse } from './dto/like-state.response.js';

@Injectable()
export class LikesService {
  constructor(
    private readonly prisma: PrismaService,
    private readonly notifications: NotificationsService,
  ) {}

  /**
   * Like idempotente: un único like por usuario y tweet; `likeCount` sube y la autora recibe una
   * notificación solo si se creó la fila.
   */
  async like(userId: string, tweetId: string): Promise<LikeStateResponse> {
    await this.ensureTweet(tweetId);
    let recipient: string | null = null;
    const state = await this.tweetMayVanish(() =>
      this.prisma.$transaction(async (tx) => {
        const { count } = await tx.like.createMany({
          data: [{ userId, tweetId }],
          skipDuplicates: true,
        });
        if (count === 1) {
          recipient = await this.notifications.liked(tx, userId, tweetId);
        }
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
      }),
    );
    this.notifications.notify(recipient);
    return state;
  }

  /** Quitar like, idempotente: `likeCount` baja y su notificación se borra solo si se borró la fila. */
  async unlike(userId: string, tweetId: string): Promise<LikeStateResponse> {
    await this.ensureTweet(tweetId);
    return this.tweetMayVanish(() =>
      this.prisma.$transaction(async (tx) => {
        const { count } = await tx.like.deleteMany({
          where: { userId, tweetId },
        });
        if (count === 1) await this.notifications.unliked(tx, userId, tweetId);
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
      }),
    );
  }

  /**
   * Corre la transacción del like traduciendo la carrera con un borrado del post: si se borra
   * entre `ensureTweet` y la transacción, el insert choca con la FK (`P2003`) o la lectura del
   * contador no lo encuentra (`P2025`). Para quien pide es lo mismo que un post inexistente.
   */
  private async tweetMayVanish<T>(run: () => Promise<T>): Promise<T> {
    try {
      return await run();
    } catch (error) {
      const code = prismaErrorCode(error);
      if (code === 'P2003' || code === 'P2025') throw tweetNotFound();
      throw error;
    }
  }

  private async ensureTweet(tweetId: string): Promise<void> {
    const exists = await this.prisma.tweet.count({ where: { id: tweetId } });
    if (exists === 0) throw tweetNotFound();
  }
}
