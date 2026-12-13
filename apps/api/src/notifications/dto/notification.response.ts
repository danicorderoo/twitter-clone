import { ApiProperty } from '@nestjs/swagger';
import { TweetAuthorResponse } from '../../tweets/dto/tweet.response.js';

export const NOTIFICATION_TYPES = ['like', 'reply', 'follow'] as const;
export type NotificationTypeName = (typeof NOTIFICATION_TYPES)[number];

/** Post al que se refiere una notificación: el que recibió el like, o la respuesta. */
export class NotificationTweetResponse {
  @ApiProperty({ format: 'uuid' })
  id!: string;

  @ApiProperty({ example: 'Shipping the timeline today.' })
  content!: string;
}

export class NotificationResponse {
  @ApiProperty({ format: 'uuid' })
  id!: string;

  @ApiProperty({ enum: NOTIFICATION_TYPES, enumName: 'NotificationType' })
  type!: NotificationTypeName;

  @ApiProperty({
    type: TweetAuthorResponse,
    description: 'Quién dio el like, respondió o siguió',
  })
  actor!: TweetAuthorResponse;

  @ApiProperty({
    type: NotificationTweetResponse,
    nullable: true,
    description:
      '`like`: el post que recibió el like; `reply`: la respuesta; `follow`: null',
  })
  tweet!: NotificationTweetResponse | null;

  @ApiProperty({ format: 'date-time' })
  createdAt!: string;

  @ApiProperty({
    description:
      'false si llegó después de la última vez que se marcaron leídas',
  })
  read!: boolean;
}

export class NotificationPageResponse {
  @ApiProperty({ type: [NotificationResponse] })
  items!: NotificationResponse[];

  @ApiProperty({
    type: String,
    nullable: true,
    description: 'Cursor opaco para la página siguiente; `null` si no hay más',
  })
  nextCursor!: string | null;
}

export class UnreadCountResponse {
  @ApiProperty({ example: 3 })
  count!: number;
}
