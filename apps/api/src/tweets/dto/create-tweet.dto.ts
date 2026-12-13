import { ApiProperty, ApiPropertyOptional } from '@nestjs/swagger';
import { countChars, LIMITS } from '@tc/shared';
import { Transform } from 'class-transformer';
import { IsOptional, IsString, IsUUID, ValidateBy } from 'class-validator';

const trim = ({ value }: { value: unknown }) =>
  typeof value === 'string' ? value.trim() : value;

/** Largo máximo contado en grafemas (un emoji cuenta como uno), igual que en la web. */
function MaxChars(max: number) {
  return ValidateBy({
    name: 'maxChars',
    constraints: [max],
    validator: {
      validate: (value: unknown) =>
        typeof value === 'string' && countChars(value) <= max,
      defaultMessage: () => `content must be at most ${max} characters`,
    },
  });
}

export class CreateTweetDto {
  @ApiPropertyOptional({
    example: 'Shipping the timeline today.',
    maxLength: LIMITS.tweetMaxLength,
    description:
      'Se recortan los espacios; el largo se cuenta en caracteres visibles (un emoji = 1). Obligatorio salvo que el post lleve imagen.',
  })
  @Transform(trim)
  @IsOptional()
  @IsString()
  @MaxChars(LIMITS.tweetMaxLength)
  content?: string;

  @ApiPropertyOptional({
    format: 'uuid',
    description:
      'Post al que responde. La respuesta no aparece en los feeds: se lee en su conversación.',
  })
  @IsOptional()
  @IsUUID()
  replyToId?: string;
}

/** Solo para Swagger: el cuerpo `multipart/form-data` con la imagen opcional. */
export class CreateTweetForm extends CreateTweetDto {
  @ApiProperty({
    type: 'string',
    format: 'binary',
    required: false,
    description:
      'JPEG, PNG, GIF o WebP de hasta 5 MB (se valida el tipo real del archivo). Solo en multipart.',
  })
  image?: unknown;
}
