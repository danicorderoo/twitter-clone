import { ApiProperty } from '@nestjs/swagger';

/** Estado resultante de seguir o dejar de seguir. */
export class FollowStateResponse {
  @ApiProperty({ description: 'Si quien pide sigue ahora a la cuenta' })
  following!: boolean;

  @ApiProperty({
    description: 'Seguidores de la cuenta después de la operación',
  })
  followerCount!: number;
}
