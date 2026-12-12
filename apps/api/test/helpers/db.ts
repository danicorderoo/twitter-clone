import { PrismaPg } from '@prisma/adapter-pg';
import { PrismaClient } from '../../src/generated/prisma/client.js';
import { loadTestEnv } from './env.js';

let client: PrismaClient | undefined;

/** Cliente de Prisma contra la base de test, para preparar datos y verificar el estado. */
export function testPrisma(): PrismaClient {
  client ??= new PrismaClient({
    adapter: new PrismaPg({ connectionString: loadTestEnv() }),
  });
  return client;
}

/** Vacía todas las tablas de la base de test (salvo el historial de migraciones). */
export async function resetDb(): Promise<void> {
  const prisma = testPrisma();
  const tables = await prisma.$queryRaw<{ tablename: string }[]>`
    SELECT tablename FROM pg_tables
    WHERE schemaname = 'public' AND tablename <> '_prisma_migrations'`;
  if (tables.length === 0) return;

  // Los nombres vienen del catálogo de Postgres, no de una entrada externa.
  const list = tables
    .map(({ tablename }) => `"public"."${tablename.replaceAll('"', '""')}"`)
    .join(', ');
  await prisma.$executeRawUnsafe(
    `TRUNCATE TABLE ${list} RESTART IDENTITY CASCADE`,
  );
}

export async function disconnectTestDb(): Promise<void> {
  await client?.$disconnect();
  client = undefined;
}
