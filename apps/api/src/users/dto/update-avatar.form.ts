import { ApiProperty } from '@nestjs/swagger';

/** Cuerpo `multipart/form-data` de `PATCH /api/users/me/avatar` (solo para Swagger). */
export class UpdateAvatarForm {
  @ApiProperty({
    type: 'string',
    format: 'binary',
    description:
      'JPEG, PNG, GIF o WebP de hasta 5 MB (se valida el tipo real del archivo).',
  })
  avatar!: unknown;
}
