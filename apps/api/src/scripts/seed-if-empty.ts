import { PrismaPg } from '@prisma/adapter-pg';
import { PrismaClient } from '../generated/prisma/client.js';
import { seedIfEmpty } from '../seed/seed-if-empty.js';

/**
 * Seed del arranque del contenedor (Render): carga los datos de ejemplo solo si la base de
 * `DATABASE_URL` no tiene usuarios. Corre compilado: `node dist/scripts/seed-if-empty.js`.
 */
const url = process.env['DATABASE_URL'];
if (!url) {
  console.error('Falta DATABASE_URL.');
  process.exit(1);
}

const prisma = new PrismaClient({
  adapter: new PrismaPg({ connectionString: url }),
});
try {
  const result = await seedIfEmpty(prisma);
  console.log(
    result.seeded
      ? `Seed inicial: ${result.summary.users} usuarios, ${result.summary.tweets} posts, ${result.summary.replies} respuestas, ${result.summary.follows} follows, ${result.summary.likes} likes, ${result.summary.notifications} notificaciones.`
      : 'Seed omitido: la base ya tiene usuarios.',
  );
} finally {
  await prisma.$disconnect();
}
