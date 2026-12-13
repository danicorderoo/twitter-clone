import { Injectable } from '@nestjs/common';
import { LIMITS } from '@tc/shared';
import { decodeCursor, encodeCursor, keysetBefore } from '../common/cursor.js';
import { userIdByUsername } from '../common/user-lookup.js';
import type { Prisma } from '../generated/prisma/client.js';
import { PrismaService } from '../prisma/prisma.service.js';
import type { TweetPageResponse } from './dto/tweet-page.response.js';
import { toTweetResponse, tweetInclude } from './dto/tweet.response.js';

@Injectable()
export class TimelineService {
  constructor(private readonly prisma: PrismaService) {}

  /** Fan-out on read: mis posts raíz y los de las cuentas que sigo (las respuestas, en su conversación). */
  timeline(viewerId: string, cursor?: string): Promise<TweetPageResponse> {
    return this.page(
      viewerId,
      {
        replyToId: null,
        OR: [
          { authorId: viewerId },
          { author: { followers: { some: { followerId: viewerId } } } },
        ],
      },
      cursor,
    );
  }

  /** Tweets de un usuario (perfil). `username` se resuelve sin distinguir mayúsculas. */
  async byUsername(
    viewerId: string,
    username: string,
    cursor?: string,
  ): Promise<TweetPageResponse> {
    const authorId = await userIdByUsername(this.prisma, username);
    return this.page(viewerId, { authorId, replyToId: null }, cursor);
  }

  /**
   * Keyset pagination por `(createdAt DESC, id DESC)`: pide una fila de más para saber si hay
   * página siguiente. El cursor es el último elemento devuelto, así lo que se publica después no
   * corre las páginas siguientes.
   */
  private async page(
    viewerId: string,
    where: Prisma.TweetWhereInput,
    cursor?: string,
  ): Promise<TweetPageResponse> {
    const after = cursor === undefined ? undefined : decodeCursor(cursor);
    const rows = await this.prisma.tweet.findMany({
      where: after ? { AND: [where, keysetBefore(after)] } : where,
      orderBy: [{ createdAt: 'desc' }, { id: 'desc' }],
      take: LIMITS.pageSize + 1,
      include: tweetInclude(viewerId),
    });
    const items = rows.slice(0, LIMITS.pageSize);
    const last = items.at(-1);
    return {
      items: items.map((tweet) => toTweetResponse(tweet, viewerId)),
      nextCursor:
        rows.length > LIMITS.pageSize && last ? encodeCursor(last) : null,
    };
  }
}
