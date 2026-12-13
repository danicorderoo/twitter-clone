import { ApiPropertyOptional } from '@nestjs/swagger';
import { Type } from 'class-transformer';
import { IsInt, IsOptional, Max, Min } from 'class-validator';

export const TRENDING_DEFAULT = 3;
export const TRENDING_MAX = 10;

/** Query params validados para `GET /api/tweets/trending`. */
export class TrendingQuery {
  @ApiPropertyOptional({
    minimum: 1,
    maximum: TRENDING_MAX,
    default: TRENDING_DEFAULT,
    description: 'Cuántos posts virales traer',
  })
  @IsOptional()
  @Type(() => Number)
  @IsInt()
  @Min(1)
  @Max(TRENDING_MAX)
  limit: number = TRENDING_DEFAULT;
}
