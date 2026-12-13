import { Injectable } from '@nestjs/common';
import { LIMITS } from '@tc/shared';
import { Prisma } from '../generated/prisma/client.js';
import { PrismaService } from '../prisma/prisma.service.js';
import type { TweetPageResponse } from '../tweets/dto/tweet-page.response.js';
import { toTweetResponse, tweetInclude } from '../tweets/dto/tweet.response.js';
import { decodeFeedCursor, encodeFeedCursor } from './feed-cursor.js';

/** Cuántos días hacia atrás entran en "For you". */
export const FOR_YOU_WINDOW_DAYS = 7;
/** Exponente de la caída por antigüedad: más alto, más pesa lo nuevo. */
const GRAVITY = 1.5;

interface RankedRow {
  id: string;
  score: number;
}

@Injectable()
export class FeedService {
  constructor(private readonly prisma: PrismaService) {}

  /**
   * "For you": posts de los últimos 7 días de cualquier cuenta, por `(likes + 1) / (horas + 2)^1.5`
   * descendente y luego por id. El puntaje se calcula contra `asOf`, el instante de la primera
   * página (viaja en el cursor): así el orden no se mueve entre páginas y lo publicado después no
   * se mete en la recorrida.
   */
  async forYou(viewerId: string, cursor?: string): Promise<TweetPageResponse> {
    const after = cursor === undefined ? undefined : decodeFeedCursor(cursor);
    const asOf = after?.asOf ?? new Date();
    // `created_at` es TIMESTAMP sin zona, guardado en UTC.
    const asOfSql = Prisma.sql`(${asOf.toISOString()}::timestamptz AT TIME ZONE 'UTC')`;
    const keyset = after
      ? Prisma.sql`WHERE (score, id) < (${after.score}::float8, ${after.id}::uuid)`
      : Prisma.empty;

    const rows = await this.prisma.$queryRaw<RankedRow[]>`
      WITH ranked AS (
        SELECT id,
               ((like_count + 1)::float8
                 / power(extract(epoch FROM (${asOfSql} - created_at))::float8 / 3600 + 2, ${GRAVITY}::float8)
               ) AS score
        FROM tweets
        WHERE reply_to_id IS NULL
          AND created_at > ${asOfSql} - make_interval(days => ${FOR_YOU_WINDOW_DAYS}::int)
          AND created_at <= ${asOfSql}
      )
      SELECT id, score FROM ranked
      ${keyset}
      ORDER BY score DESC, id DESC
      LIMIT ${LIMITS.pageSize + 1}`;

    const page = rows.slice(0, LIMITS.pageSize);
    const tweets = await this.prisma.tweet.findMany({
      where: { id: { in: page.map((row) => row.id) } },
      include: tweetInclude(viewerId),
    });
    const byId = new Map(tweets.map((tweet) => [tweet.id, tweet]));
    const last = page.at(-1);
    return {
      // Un post borrado entre las dos consultas simplemente no aparece.
      items: page.flatMap((row) => {
        const tweet = byId.get(row.id);
        return tweet ? [toTweetResponse(tweet, viewerId)] : [];
      }),
      nextCursor:
        rows.length > LIMITS.pageSize && last
          ? encodeFeedCursor({ asOf, score: last.score, id: last.id })
          : null,
    };
  }
}
