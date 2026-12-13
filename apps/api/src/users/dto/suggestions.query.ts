import { ApiPropertyOptional } from '@nestjs/swagger';
import { Type } from 'class-transformer';
import { IsInt, IsOptional, Max, Min } from 'class-validator';

export const SUGGESTIONS_DEFAULT = 3;
export const SUGGESTIONS_MAX = 10;

/** Query params validados para `GET /api/users/suggestions`. */
export class SuggestionsQuery {
  @ApiPropertyOptional({
    minimum: 1,
    maximum: SUGGESTIONS_MAX,
    default: SUGGESTIONS_DEFAULT,
    description: 'Cuántas cuentas sugerir',
  })
  @IsOptional()
  @Type(() => Number)
  @IsInt()
  @Min(1)
  @Max(SUGGESTIONS_MAX)
  limit: number = SUGGESTIONS_DEFAULT;
}
