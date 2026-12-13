import { Injectable } from '@nestjs/common';
import { LIMITS } from '@tc/shared';
import { decodeCursor, encodeCursor, keysetAfter } from '../common/cursor.js';
import { PrismaService } from '../prisma/prisma.service.js';
import type { TweetPageResponse } from './dto/tweet-page.response.js';
import type { TweetThreadResponse } from './dto/tweet-thread.response.js';
import { toTweetResponse, tweetInclude } from './dto/tweet.response.js';
import { tweetNotFound } from './tweet-id.js';

/** Ancestros que se muestran como mucho: los más cercanos. */
export const MAX_ANCESTORS = 20;

interface AncestorRow {
  id: string;
  depth: number;
}

/** Lectura de una conversación: un post con sus ancestros, y sus respuestas directas paginadas. */
@Injectable()
export class ThreadService {
  constructor(private readonly prisma: PrismaService) {}

  /**
   * El post y sus ancestros. Un CTE recursivo sube por `reply_to_id` hasta la raíz o hasta
   * `MAX_ANCESTORS` niveles, y después una sola consulta trae todos los posts con su formato.
   */
  async thread(viewerId: string, id: string): Promise<TweetThreadResponse> {
    const tweet = await this.prisma.tweet.findUnique({
      where: { id },
      include: tweetInclude(viewerId),
    });
    if (!tweet) throw tweetNotFound();
    if (!tweet.replyToId) {
      return { tweet: toTweetResponse(tweet, viewerId), ancestors: [] };
    }

    const chain = await this.prisma.$queryRaw<AncestorRow[]>`
      WITH RECURSIVE up AS (
        SELECT ${tweet.replyToId}::uuid AS id, 1 AS depth
        UNION ALL
        SELECT t.reply_to_id, up.depth + 1
        FROM up JOIN tweets t ON t.id = up.id
        WHERE t.reply_to_id IS NOT NULL AND up.depth < ${MAX_ANCESTORS}
      )
      SELECT id, depth FROM up`;
    const ancestors = await this.prisma.tweet.findMany({
      where: { id: { in: chain.map((row) => row.id) } },
      include: tweetInclude(viewerId),
    });
    const depthOf = new Map(chain.map((row) => [row.id, row.depth]));
    ancestors.sort((a, b) => depthOf.get(b.id)! - depthOf.get(a.id)!);

    return {
      tweet: toTweetResponse(tweet, viewerId),
      ancestors: ancestors.map((ancestor) =>
        toTweetResponse(ancestor, viewerId),
      ),
    };
  }

  /**
   * Respuestas directas de un post, de la más vieja a la más nueva (se leen como una
   * conversación), por keyset `(createdAt ASC, id ASC)` con una fila de más para saber si sigue.
   */
  async replies(
    viewerId: string,
    id: string,
    cursor?: string,
  ): Promise<TweetPageResponse> {
    const after = cursor === undefined ? undefined : decodeCursor(cursor);
    const parent = await this.prisma.tweet.findUnique({
      where: { id },
      select: { id: true },
    });
    if (!parent) throw tweetNotFound();

    const where = { replyToId: id };
    const rows = await this.prisma.tweet.findMany({
      where: after ? { AND: [where, keysetAfter(after)] } : where,
      orderBy: [{ createdAt: 'asc' }, { id: 'asc' }],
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
