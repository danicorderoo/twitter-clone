import { verify } from '@node-rs/argon2';
import { createSession, createUser, TEST_PASSWORD } from './factories.js';
import { disconnectTestDb, resetDb, testPrisma } from './helpers/db.js';

/** Invariantes que garantiza la base (no la aplicación): unicidad y borrado en cascada. */
describe('Esquema: usuarios y sesiones', () => {
  const prisma = testPrisma();

  beforeEach(resetDb);
  afterAll(disconnectTestDb);

  it('la factory crea usuarios con email y username en minúsculas y contraseña hasheada', async () => {
    const user = await createUser({
      username: 'Ana_B',
      email: 'Ana@Pulse.TEST',
    });

    expect(user).toMatchObject({
      username: 'ana_b',
      email: 'ana@pulse.test',
      bio: '',
      followerCount: 0,
    });
    expect(user.passwordHash).toMatch(/^\$argon2id\$/);
    await expect(verify(user.passwordHash, TEST_PASSWORD)).resolves.toBe(true);
  });

  it('rechaza un email repetido', async () => {
    await createUser({ username: 'ana', email: 'ana@pulse.test' });
    await expect(
      createUser({ username: 'otra', email: 'ana@pulse.test' }),
    ).rejects.toMatchObject({
      code: 'P2002',
    });
  });

  it('rechaza un username repetido', async () => {
    await createUser({ username: 'ana' });
    await expect(
      createUser({ username: 'ana', email: 'otra@pulse.test' }),
    ).rejects.toMatchObject({
      code: 'P2002',
    });
  });

  it('rechaza dos sesiones con el mismo hash de token', async () => {
    const user = await createUser();
    const { session } = await createSession(user);
    await expect(
      prisma.session.create({
        data: {
          userId: user.id,
          tokenHash: session.tokenHash,
          expiresAt: new Date(),
        },
      }),
    ).rejects.toMatchObject({ code: 'P2002' });
  });

  it('borra las sesiones al borrar el usuario', async () => {
    const user = await createUser();
    await createSession(user);
    await createSession(user);

    await prisma.user.delete({ where: { id: user.id } });

    await expect(
      prisma.session.count({ where: { userId: user.id } }),
    ).resolves.toBe(0);
  });
});
