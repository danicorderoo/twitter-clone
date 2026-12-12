import type { INestApplication } from '@nestjs/common';
import {
  DocumentBuilder,
  type OpenAPIObject,
  SwaggerModule,
} from '@nestjs/swagger';
import { ErrorResponse } from './common/dto/error.response.js';

/** Documento OpenAPI de la app. Lo usan Swagger UI y `scripts/export-openapi.ts`. */
export function buildOpenApiDocument(app: INestApplication): OpenAPIObject {
  const config = new DocumentBuilder()
    .setTitle('Twitter clone API')
    .setDescription(
      'API REST del clon de Twitter. La sesión viaja en la cookie httpOnly `sid`. ' +
        'Todos los errores responden `{ statusCode, code, message }`.',
    )
    .setVersion('1.0.0')
    .addCookieAuth('sid', { type: 'apiKey', in: 'cookie', name: 'sid' }, 'sid')
    .build();
  return SwaggerModule.createDocument(app, config, {
    extraModels: [ErrorResponse],
  });
}

/** Swagger UI en `/api/docs` y el JSON en `/api/docs-json`. */
export function setupSwagger(app: INestApplication): void {
  SwaggerModule.setup('docs', app, () => buildOpenApiDocument(app), {
    useGlobalPrefix: true,
    jsonDocumentUrl: 'docs-json',
  });
}
