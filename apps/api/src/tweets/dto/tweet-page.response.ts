import { ApiProperty } from '@nestjs/swagger';
import { TweetResponse } from './tweet.response.js';

/** Página de tweets por cursor (`Page<TweetResponse>` de @tc/shared). */
export class TweetPageResponse {
  @ApiProperty({ type: [TweetResponse] })
  items!: TweetResponse[];

  @ApiProperty({
    type: String,
    nullable: true,
    description: 'Cursor opaco para la página siguiente; `null` si no hay más',
  })
  nextCursor!: string | null;
}
