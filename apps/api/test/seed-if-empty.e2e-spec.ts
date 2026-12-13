import { seedIfEmpty } from '../src/seed/seed-if-empty.js';
import { createUser } from './factories.js';
import { resetDb, testPrisma } from './helpers/db.js';

/**
 * Arranque en Render: el seed corre solo la primera vez. Con datos (de los evaluadores o de un
 * deploy anterior) no se toca nada, porque `seedDatabase` borra y recrea todo.
 */
describe('seedIfEmpty', () => {
  const prisma = testPrisma();

  beforeEach(resetDb);

  it('con la base vacía carga los datos de ejemplo', async () => {
    const result = await seedIfEmpty(prisma);

    if (!result.seeded) throw new Error('debía cargar el seed');
    expect(result.summary.users).toBeGreaterThanOrEqual(12);
    expect(await prisma.user.count()).toBe(result.summary.users);
    expect(await prisma.tweet.count({ where: { replyToId: null } })).toBe(
      result.summary.tweets,
    );
    expect(
      await prisma.tweet.count({ where: { replyToId: { not: null } } }),
    ).toBe(result.summary.replies);
    expect(await prisma.notification.count()).toBe(
      result.summary.notifications,
    );
    expect(result.summary.notifications).toBeGreaterThan(0);
  }, 60_000);

  it('con al menos un usuario no toca nada', async () => {
    const existing = await createUser({ username: 'evaluator' });

    const result = await seedIfEmpty(prisma);

    expect(result).toEqual({ seeded: false });
    expect(await prisma.user.findMany()).toEqual([
      expect.objectContaining({ id: existing.id, username: 'evaluator' }),
    ]);
    expect(await prisma.tweet.count()).toBe(0);
  });

  it('una segunda vuelta después del seed no lo repite', async () => {
    await seedIfEmpty(prisma);
    const users = await prisma.user.count();
    await prisma.user.updateMany({ data: { bio: 'edited after deploy' } });

    expect(await seedIfEmpty(prisma)).toEqual({ seeded: false });
    expect(await prisma.user.count()).toBe(users);
    expect(
      await prisma.user.count({ where: { bio: 'edited after deploy' } }),
    ).toBe(users);
  }, 60_000);
});
