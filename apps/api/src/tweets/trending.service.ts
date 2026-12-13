import { Injectable } from '@nestjs/common';
import { PrismaService } from '../prisma/prisma.service.js';
import type { TrendingResponse } from './dto/trending.response.js';
import { toTweetResponse, tweetInclude } from './dto/tweet.response.js';

/** Ventana de "Trending on Pulse", en horas. */
export const TRENDING_WINDOW_HOURS = 24;

interface TrendingRow {
  id: string;
  recent: number;
}

@Injectable()
export class TrendingService {
  constructor(private readonly prisma: PrismaService) {}

  /**
   * Posts virales: los que más likes recibieron en las últimas 24 horas (índice en
   * `likes.created_at`), luego los de más likes en total y luego los más nuevos. Es un top N corto,
   * sin cursor, como las sugerencias de cuentas.
   */
  async trending(viewerId: string, limit: number): Promise<TrendingResponse> {
    const rows = await this.prisma.$queryRaw<TrendingRow[]>`
      SELECT t.id, r.recent::int AS recent
      FROM (
        SELECT tweet_id, count(*) AS recent
        FROM likes
        WHERE created_at > (now() AT TIME ZONE 'UTC') - make_interval(hours => ${TRENDING_WINDOW_HOURS}::int)
        GROUP BY tweet_id
      ) r
      JOIN tweets t ON t.id = r.tweet_id AND t.reply_to_id IS NULL
      ORDER BY r.recent DESC, t.like_count DESC, t.created_at DESC, t.id DESC
      LIMIT ${limit}`;

    const tweets = await this.prisma.tweet.findMany({
      where: { id: { in: rows.map((row) => row.id) } },
      include: tweetInclude(viewerId),
    });
    const byId = new Map(tweets.map((tweet) => [tweet.id, tweet]));
    return {
      // Un post borrado entre las dos consultas simplemente no aparece.
      items: rows.flatMap((row) => {
        const tweet = byId.get(row.id);
        return tweet
          ? [
              Object.assign(toTweetResponse(tweet, viewerId), {
                recentLikes: row.recent,
              }),
            ]
          : [];
      }),
    };
  }
}
