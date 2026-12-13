import type { INestApplication } from '@nestjs/common';
import { ConfigService } from '@nestjs/config';
import cookieParser from 'cookie-parser';
import type { Express } from 'express';
import { HttpExceptionFilter } from './common/http-exception.filter.js';
import { createValidationPipe } from './common/validation.js';
import type { Env } from './config/env.js';
import { setupSwagger } from './swagger.js';

/** Configuración transversal compartida por `main.ts` y `createTestApp()`. Antes de `init()`. */
export function configureApp<T extends INestApplication>(app: T): T {
  // Next reenvía /api/* agregando X-Forwarded-For: se confía en ese header solo si viene del
  // proxy (TRUST_PROXY; en desarrollo, la misma máquina) para tener la IP real del cliente en el
  // rate limit por IP. De otros orígenes se ignora.
  const config = app.get<ConfigService<Env, true>>(ConfigService);
  (app.getHttpAdapter().getInstance() as Express).set(
    'trust proxy',
    config.get('TRUST_PROXY', { infer: true }),
  );
  app.setGlobalPrefix('api');
  app.use(cookieParser());
  app.useGlobalPipes(createValidationPipe());
  app.useGlobalFilters(new HttpExceptionFilter());
  app.enableShutdownHooks();
  setupSwagger(app);
  return app;
}
