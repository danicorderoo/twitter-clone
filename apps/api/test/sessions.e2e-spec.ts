import { SessionsService } from '../src/auth/sessions.service.js';
import { createSession, createUser } from './factories.js';
import { createTestApp, type TestApp } from './helpers/app.js';
import { resetDb, testPrisma } from './helpers/db.js';

describe('SessionsService contra la base', () => {
  let app: TestApp;
  let sessions: SessionsService;
  const prisma = testPrisma();

  beforeAll(async () => {
    app = await createTestApp();
    sessions = app.get(SessionsService);
  });
  beforeEach(resetDb);
  afterAll(async () => {
    await app.close();
  });

  it('crea una sesión que después se encuentra por su token, con el usuario', async () => {
    const user = await createUser({ username: 'ana' });

    const { token } = await sessions.create(user.id);
    const found = await sessions.findValid(token);

    expect(found).toMatchObject({
      userId: user.id,
      user: { id: user.id, username: 'ana' },
    });
    await expect(
      prisma.session.count({ where: { userId: user.id } }),
    ).resolves.toBe(1);
  });

  it('no encuentra tokens desconocidos', async () => {
    await expect(sessions.findValid('no-existe')).resolves.toBeNull();
  });

  it('una sesión vencida no es válida y se borra', async () => {
    const user = await createUser();
    const { token, session } = await createSession(user, {
      expiresAt: new Date(Date.now() - 1000),
    });

    await expect(sessions.findValid(token)).resolves.toBeNull();
    await expect(
      prisma.session.findUnique({ where: { id: session.id } }),
    ).resolves.toBeNull();
  });

  it('revocar borra solo esa sesión y es idempotente', async () => {
    const user = await createUser();
    const first = await createSession(user);
    const second = await createSession(user);

    await sessions.revoke(first.token);
    await sessions.revoke(first.token);

    await expect(sessions.findValid(first.token)).resolves.toBeNull();
    await expect(sessions.findValid(second.token)).resolves.not.toBeNull();
  });
});
