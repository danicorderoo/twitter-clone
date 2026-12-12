import { ApiProperty } from '@nestjs/swagger';
import { LIMITS } from '@tc/shared';
import { Transform } from 'class-transformer';
import { IsEmail, IsString, Length, Matches } from 'class-validator';

const trim = ({ value }: { value: unknown }) =>
  typeof value === 'string' ? value.trim() : value;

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
  })
  @IsString()
  @Length(LIMITS.usernameMin, LIMITS.usernameMax)
  @Matches(/^[a-zA-Z0-9_]+$/, {
    message: 'username may only contain letters, numbers and underscores',
  })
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
