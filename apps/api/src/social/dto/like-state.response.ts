import { ApiProperty } from '@nestjs/swagger';

/** Estado resultante de dar o quitar like. */
export class LikeStateResponse {
  @ApiProperty({ description: 'Si quien pide le da like al tweet' })
  liked!: boolean;

  @ApiProperty({ description: 'Likes del tweet después de la operación' })
  likeCount!: number;
}
