import { ApiProperty } from '@nestjs/swagger';
import { TweetResponse } from './tweet.response.js';

/** Post viral: el formato del timeline más los likes de las últimas 24 horas. */
export class TrendingTweetResponse extends TweetResponse {
  @ApiProperty({
    example: 12,
    description: 'Likes recibidos en las últimas 24 horas',
  })
  recentLikes!: number;
}

/** "Trending on Pulse": un top N corto, no paginado. */
export class TrendingResponse {
  @ApiProperty({ type: [TrendingTweetResponse] })
  items!: TrendingTweetResponse[];
}
