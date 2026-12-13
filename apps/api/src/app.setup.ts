import type { INestApplication } from '@nestjs/common';
import cookieParser from 'cookie-parser';
import type { Express } from 'express';
import { HttpExceptionFilter } from './common/http-exception.filter.js';
import { createValidationPipe } from './common/validation.js';
import { setupSwagger } from './swagger.js';

/** Configuración transversal compartida por `main.ts` y `createTestApp()`. Antes de `init()`. */
export function configureApp<T extends INestApplication>(app: T): T {
  // En desarrollo Next reenvía /api/* desde la misma máquina: confiar en su X-Forwarded-For
  // da la IP real del cliente (rate limit por IP). De otros orígenes se ignora el header.
  (app.getHttpAdapter().getInstance() as Express).set(
    'trust proxy',
    'loopback',
  );
  app.setGlobalPrefix('api');
  app.use(cookieParser());
  app.useGlobalPipes(createValidationPipe());
  app.useGlobalFilters(new HttpExceptionFilter());
  app.enableShutdownHooks();
  setupSwagger(app);
  return app;
}
