import { ApiProperty } from '@nestjs/swagger';
import { LIMITS } from '@tc/shared';
import { Transform } from 'class-transformer';
import { IsEmail, IsString, Length } from 'class-validator';

export class LoginDto {
  @ApiProperty({ example: 'ana@pulse.test' })
  @Transform(({ value }: { value: unknown }) =>
    typeof value === 'string' ? value.trim() : value,
  )
  @IsEmail()
  email!: string;

  /** Sin mínimo propio: una contraseña corta simplemente no coincide (401), no revela la regla. */
  @ApiProperty({
    format: 'password',
    minLength: 1,
    maxLength: LIMITS.passwordMax,
  })
  @IsString()
  @Length(1, LIMITS.passwordMax)
  password!: string;
}
