import { ApiProperty, ApiPropertyOptional } from '@nestjs/swagger';
import { UserSummaryResponse } from '../../social/dto/user-summary.response.js';

/**
 * Respuesta paginada de búsqueda de usuarios. Cada resultado es el mismo `UserSummaryResponse`
 * de las listas de seguidores (con `bio`, `followedByMe` e `isMe`): una sola clase con ese nombre,
 * porque Swagger indexa los esquemas por nombre y dos clases homónimas se pisan en el contrato.
 */
export class UserSearchResponse {
  @ApiProperty({ type: [UserSummaryResponse] })
  users!: UserSummaryResponse[];

  @ApiPropertyOptional({
    description:
      'Cursor opaco para la siguiente página; ausente si no hay más resultados',
  })
  nextCursor?: string;
}

/** Cuentas sugeridas para seguir: una lista corta (top N), no paginada. */
export class UserSuggestionsResponse {
  @ApiProperty({ type: [UserSummaryResponse] })
  users!: UserSummaryResponse[];
}
