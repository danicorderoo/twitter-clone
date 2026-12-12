import request from 'supertest';
import { createSession, createUser } from './factories.js';
import { createTestApp, type TestApp } from './helpers/app.js';
import { resetDb, testPrisma } from './helpers/db.js';

const cookie = (token: string) => `sid=${encodeURIComponent(token)}`;

/** La cookie `sid` que la respuesta manda a borrar (vencida en el pasado). */
function expiredSid(
  setCookie: string | string[] | undefined,
): string | undefined {
  return [setCookie ?? []]
    .flat()
    .find((c) => c.startsWith('sid=;') && /Expires=Thu, 01 Jan 1970/.test(c));
}

describe('Sesión: guard global, /me y logout', () => {
  let app: TestApp;
  const prisma = testPrisma();
  const http = () => request(app.getHttpServer());

  beforeAll(async () => {
    app = await createTestApp();
  });
  beforeEach(resetDb);
  afterAll(async () => {
    await app.close();
  });

  describe('GET /api/auth/me', () => {
    it('con una sesión válida responde 200 con el usuario actual', async () => {
      const user = await createUser({
        username: 'ana',
        displayName: 'Ana Bello',
      });
      const { token } = await createSession(user);

      const res = await http()
        .get('/api/auth/me')
        .set('Cookie', cookie(token))
        .expect(200);

      expect(res.body).toMatchObject({
        id: user.id,
        username: 'ana',
        displayName: 'Ana Bello',
      });
      expect(JSON.stringify(res.body)).not.toMatch(/password/i);
    });

    it('sin cookie responde 401 y no toca cookies', async () => {
      const res = await http().get('/api/auth/me').expect(401);

      expect(res.body).toMatchObject({ statusCode: 401, code: 'UNAUTHORIZED' });
      expect(res.headers['set-cookie']).toBeUndefined();
    });

    it('con un token que no corresponde a ninguna sesión responde 401 y borra la cookie', async () => {
      const res = await http()
        .get('/api/auth/me')
        .set('Cookie', cookie('inventado'))
        .expect(401);

      expect(expiredSid(res.headers['set-cookie'])).toBeDefined();
    });

    it('con una sesión vencida responde 401', async () => {
      const user = await createUser();
      const { token } = await createSession(user, {
        expiresAt: new Date(Date.now() - 1000),
      });

      const res = await http()
        .get('/api/auth/me')
        .set('Cookie', cookie(token))
        .expect(401);

      expect(expiredSid(res.headers['set-cookie'])).toBeDefined();
    });
  });

  describe('endpoints públicos', () => {
    it('/health, /auth/register y /auth/login se atienden sin sesión', async () => {
      await http().get('/api/health').expect(200);
      await http().post('/api/auth/register').send({}).expect(400);
      await http()
        .post('/api/auth/login')
        .set('X-Forwarded-For', '198.51.100.1')
        .send({})
        .expect(400);
    });
  });

  describe('POST /api/auth/logout', () => {
    it('borra la sesión, expira la cookie y responde 204', async () => {
      const user = await createUser();
      const { token, session } = await createSession(user);
      const other = await createSession(user);

      const res = await http()
        .post('/api/auth/logout')
        .set('Cookie', cookie(token))
        .expect(204);

      expect(expiredSid(res.headers['set-cookie'])).toMatch(/HttpOnly/i);
      await expect(
        prisma.session.findUnique({ where: { id: session.id } }),
      ).resolves.toBeNull();
      await expect(
        prisma.session.findUnique({ where: { id: other.session.id } }),
      ).resolves.not.toBeNull();
    });

    it('el token de una sesión cerrada ya no sirve', async () => {
      const user = await createUser();
      const { token } = await createSession(user);

      await http()
        .post('/api/auth/logout')
        .set('Cookie', cookie(token))
        .expect(204);

      await http().get('/api/auth/me').set('Cookie', cookie(token)).expect(401);
      await http()
        .post('/api/auth/logout')
        .set('Cookie', cookie(token))
        .expect(401);
    });

    it('sin sesión responde 401', async () => {
      await http().post('/api/auth/logout').expect(401);
    });
  });

  it('flujo completo con cookies reales: registro → me → logout → me', async () => {
    const agent = request.agent(app.getHttpServer());

    const registered = await agent
      .post('/api/auth/register')
      .send({
        email: 'ana@pulse.test',
        username: 'ana',
        displayName: 'Ana',
        password: 'correct-horse-42',
      })
      .expect(201);
    const me = await agent.get('/api/auth/me').expect(200);
    expect(me.body.id).toBe(registered.body.id);

    await agent.post('/api/auth/logout').expect(204);
    await agent.get('/api/auth/me').expect(401);
  });
});
