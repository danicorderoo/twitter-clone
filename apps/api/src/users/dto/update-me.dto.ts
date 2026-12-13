import { ApiPropertyOptional } from '@nestjs/swagger';
import { countChars, LIMITS } from '@tc/shared';
import { Transform } from 'class-transformer';
import { IsNotEmpty, IsOptional, IsString, ValidateBy } from 'class-validator';

const trim = ({ value }: { value: unknown }) =>
  typeof value === 'string' ? value.trim() : value;

/** Largo máximo contado en grafemas (un emoji cuenta como uno), igual que en los tweets. */
function MaxChars(max: number) {
  return ValidateBy({
    name: 'maxChars',
    constraints: [max],
    validator: {
      validate: (value: unknown) =>
        typeof value === 'string' && countChars(value) <= max,
      defaultMessage: () => `value must be at most ${max} characters`,
    },
  });
}

/**
 * Campos editables del perfil propio. Todo lo demás (`username`, `email`, contadores) lo
 * rechaza el pipe global con 400 `VALIDATION_ERROR` (`forbidNonWhitelisted`) antes de Prisma.
 */
export class UpdateMeDto {
  @ApiPropertyOptional({
    example: 'Ana Bello',
    minLength: 1,
    maxLength: LIMITS.displayNameMaxLength,
    description: 'Se recortan los espacios; largo en caracteres visibles.',
  })
  @IsOptional()
  @Transform(trim)
  @IsString()
  @IsNotEmpty()
  @MaxChars(LIMITS.displayNameMaxLength)
  displayName?: string;

  @ApiPropertyOptional({
    example: 'Building Pulse.',
    maxLength: LIMITS.bioMaxLength,
    description: 'Se recortan los espacios; largo en caracteres visibles.',
  })
  @IsOptional()
  @Transform(trim)
  @IsString()
  @MaxChars(LIMITS.bioMaxLength)
  bio?: string;
}
