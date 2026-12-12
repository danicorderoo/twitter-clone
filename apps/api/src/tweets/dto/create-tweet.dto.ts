import { ApiProperty } from '@nestjs/swagger';
import { countChars, LIMITS } from '@tc/shared';
import { Transform } from 'class-transformer';
import { IsNotEmpty, IsString, ValidateBy } from 'class-validator';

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
  @ApiProperty({
    example: 'Shipping the timeline today.',
    minLength: 1,
    maxLength: LIMITS.tweetMaxLength,
    description:
      'Se recortan los espacios; el largo se cuenta en caracteres visibles (un emoji = 1).',
  })
  @Transform(trim)
  @IsString()
  @IsNotEmpty()
  @MaxChars(LIMITS.tweetMaxLength)
  content!: string;
}
