import { ApiProperty } from '@nestjs/swagger';
import { isReservedUsername, LIMITS } from '@tc/shared';
import { Transform } from 'class-transformer';
import {
  IsEmail,
  IsString,
  Length,
  Matches,
  ValidateBy,
} from 'class-validator';

const trim = ({ value }: { value: unknown }) =>
  typeof value === 'string' ? value.trim() : value;

/** Rechaza los usernames que coinciden con una ruta de la app (lista de `@tc/shared`). */
function NotReservedUsername() {
  return ValidateBy({
    name: 'notReservedUsername',
    validator: {
      validate: (value: unknown) =>
        typeof value !== 'string' || !isReservedUsername(value),
      defaultMessage: () => 'username is reserved',
    },
  });
}

export class RegisterDto {
  @ApiProperty({ example: 'ana@pulse.test' })
  @Transform(trim)
  @IsEmail()
  email!: string;

  @ApiProperty({
    example: 'ana_b',
    minLength: LIMITS.usernameMin,
    maxLength: LIMITS.usernameMax,
    pattern: '^[a-zA-Z0-9_]+$',
    description:
      'Letras, números y guion bajo. No puede ser un nombre reservado (rutas como `home` o `search`).',
  })
  @IsString()
  @Length(LIMITS.usernameMin, LIMITS.usernameMax)
  @Matches(/^[a-zA-Z0-9_]+$/, {
    message: 'username may only contain letters, numbers and underscores',
  })
  @NotReservedUsername()
  username!: string;

  @ApiProperty({
    example: 'Ana Bello',
    minLength: 1,
    maxLength: LIMITS.displayNameMaxLength,
  })
  @Transform(trim)
  @IsString()
  @Length(1, LIMITS.displayNameMaxLength)
  displayName!: string;

  @ApiProperty({
    minLength: LIMITS.passwordMin,
    maxLength: LIMITS.passwordMax,
    format: 'password',
  })
  @IsString()
  @Length(LIMITS.passwordMin, LIMITS.passwordMax)
  password!: string;
}
