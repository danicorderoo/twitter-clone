import { disconnectTestDb, resetDb, testPrisma } from './helpers/db.js';

describe('helpers de la base de test', () => {
  const prisma = testPrisma();

  afterAll(async () => {
    await prisma.$executeRawUnsafe('DROP TABLE IF EXISTS "helper_probe"');
    await disconnectTestDb();
  });

  it('el cliente de test apunta a una base *_test', async () => {
    const [row] = await prisma.$queryRaw<
      { db: string }[]
    >`SELECT current_database() AS db`;
    expect(row?.db).toMatch(/_test$/);
  });

  it('resetDb vacía las tablas y reinicia las secuencias, sin tocar las migraciones', async () => {
    await prisma.$executeRawUnsafe(
      'CREATE TABLE IF NOT EXISTS "helper_probe" (id SERIAL PRIMARY KEY, name TEXT NOT NULL)',
    );
    await prisma.$executeRawUnsafe(
      `INSERT INTO "helper_probe" (name) VALUES ('a'), ('b')`,
    );

    await resetDb();

    const [count] = await prisma.$queryRaw<
      { n: bigint }[]
    >`SELECT count(*) AS n FROM "helper_probe"`;
    expect(count?.n).toBe(0n);
    const [inserted] = await prisma.$queryRaw<{ id: number }[]>`
      INSERT INTO "helper_probe" (name) VALUES ('c') RETURNING id`;
    expect(inserted?.id).toBe(1);
    const [migrations] = await prisma.$queryRaw<{ n: bigint }[]>`
      SELECT count(*) AS n FROM "_prisma_migrations"`;
    expect(migrations?.n).toBeGreaterThan(0n);
  });
});
