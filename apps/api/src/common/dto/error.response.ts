import { ApiProperty, ApiPropertyOptional } from '@nestjs/swagger';

/** Formato único de error (lo produce `HttpExceptionFilter`). */
export class ErrorResponse {
  @ApiProperty({ example: 404 })
  statusCode!: number;

  @ApiProperty({
    example: 'NOT_FOUND',
    description: 'Código estable para el cliente',
  })
  code!: string;

  @ApiProperty({ example: 'El recurso no existe' })
  message!: string;

  @ApiPropertyOptional({
    description: 'Solo en VALIDATION_ERROR: mensajes por campo',
    type: 'object',
    additionalProperties: { type: 'array', items: { type: 'string' } },
    example: { email: ['email must be an email'] },
  })
  fields?: Record<string, string[]>;
}
