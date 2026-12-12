import { writeFileSync } from 'node:fs';
import { resolve } from 'node:path';
import { NestFactory } from '@nestjs/core';
import { AppModule } from '../app.module.js';
import { configureApp } from '../app.setup.js';
import { buildOpenApiDocument } from '../swagger.js';

/**
 * Escribe docs/openapi.json sin levantar el servidor ni conectarse a la base.
 * Se compila con `nest build` (no tsx): Nest necesita la metadata de decoradores.
 * Uso: `pnpm --filter api openapi:export` (cwd = apps/api).
 */
async function main(): Promise<void> {
  const app = configureApp(
    await NestFactory.create(AppModule, { logger: ['error'] }),
  );
  await app.init();
  const document = buildOpenApiDocument(app);
  await app.close();

  const target = resolve(process.cwd(), '../../docs/openapi.json');
  writeFileSync(target, `${JSON.stringify(document, null, 2)}\n`);
  console.log(`OpenAPI escrito en ${target}`);
}

await main();
