import { ApiProperty } from '@nestjs/swagger';
import { TweetResponse } from './tweet.response.js';

/** Un post con la cadena de posts a los que responde. */
export class TweetThreadResponse {
  @ApiProperty({ type: TweetResponse })
  tweet!: TweetResponse;

  @ApiProperty({
    type: [TweetResponse],
    description:
      'Posts a los que responde, del más lejano al más cercano (hasta los 20 más cercanos); vacío si es un post raíz',
  })
  ancestors!: TweetResponse[];
}
