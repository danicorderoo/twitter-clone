import type { PrismaClient } from '../generated/prisma/client.js';
import { type SeedSummary, seedDatabase } from './seed.js';

export type SeedIfEmptyResult =
  { seeded: true; summary: SeedSummary } | { seeded: false };

/**
 * Carga los datos de ejemplo solo si la base no tiene usuarios. Es el seed del arranque en Render:
 * `seedDatabase` borra y recrea todo, así que nunca debe correr sobre una base en uso.
 */
export async function seedIfEmpty(
  prisma: PrismaClient,
): Promise<SeedIfEmptyResult> {
  if ((await prisma.user.count()) > 0) return { seeded: false };
  return { seeded: true, summary: await seedDatabase(prisma) };
}
