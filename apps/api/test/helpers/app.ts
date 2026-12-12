import type { INestApplication } from '@nestjs/common';
import { Test, type TestingModuleBuilder } from '@nestjs/testing';
import type { App } from 'supertest/types.js';
import { AppModule } from '../../src/app.module.js';
import { configureApp } from '../../src/app.setup.js';

export type TestApp = INestApplication<App>;

/**
 * Arma la app completa con la misma configuración que `main.ts`, contra la base de test.
 * `customize` permite reemplazar providers puntuales (p. ej. simular la base caída).
 */
export async function createTestApp(
  customize: (builder: TestingModuleBuilder) => TestingModuleBuilder = (
    builder,
  ) => builder,
): Promise<TestApp> {
  const moduleRef = await customize(
    Test.createTestingModule({ imports: [AppModule] }),
  ).compile();
  const app = configureApp(
    moduleRef.createNestApplication<TestApp>({ logger: ['error', 'warn'] }),
  );
  await app.init();
  return app;
}
