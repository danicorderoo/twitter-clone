import { resolve } from 'node:path';
import { PrismaPg } from '@prisma/adapter-pg';
import { config } from 'dotenv';
import { PrismaClient } from '../src/generated/prisma/client.js';
import { seedDatabase } from '../src/seed/seed.js';

// Mismo archivo de entorno de la raíz que usa prisma.config.ts; una DATABASE_URL ya definida
// en el entorno tiene prioridad.
config({ path: resolve(import.meta.dirname, '../../../.env'), quiet: true });

const url = process.env['DATABASE_URL'];
if (!url) {
  console.error(
    'Falta DATABASE_URL: copiá .env.example a .env en la raíz del repo.',
  );
  process.exit(1);
}

const prisma = new PrismaClient({
  adapter: new PrismaPg({ connectionString: url }),
});
try {
  const summary = await seedDatabase(prisma);
  console.log(
    `Seed listo: ${summary.users} usuarios, ${summary.tweets} posts, ${summary.follows} follows, ${summary.likes} likes.`,
  );
} finally {
  await prisma.$disconnect();
}
