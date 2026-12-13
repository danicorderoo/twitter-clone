import { PrismaPg } from '@prisma/adapter-pg';
import { PrismaClient } from '../generated/prisma/client.js';
import { seedDatabase } from '../seed/seed.js';

/**
 * Carga los datos de ejemplo en la base de `DATABASE_URL`.
 * Desarrollo: `pnpm db:seed` (tsx, con el archivo de entorno de la raíz). Docker: compilado,
 * con las variables del compose (`docker compose run --rm api pnpm db:seed`).
 */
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
    `Seed listo: ${summary.users} usuarios, ${summary.tweets} posts, ${summary.replies} respuestas, ${summary.follows} follows, ${summary.likes} likes, ${summary.notifications} notificaciones.`,
  );
} finally {
  await prisma.$disconnect();
}
