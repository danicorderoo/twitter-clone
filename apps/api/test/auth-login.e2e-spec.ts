import request from 'supertest';
import { hashToken } from '../src/auth/sessions.service.js';
import { createUser, TEST_PASSWORD } from './factories.js';
import { createTestApp, type TestApp } from './helpers/app.js';
import { resetDb, testPrisma } from './helpers/db.js';

let ipSequence = 0;
/** IP de cliente distinta por test: el límite es por IP y no debe contaminar otros casos. */
const nextIp = () => `203.0.113.${++ipSequence}`;

function sidFrom(setCookie: string | string[] | undefined): string | undefined {
  const header = [setCookie ?? []].flat().find((c) => c.startsWith('sid='));
  return (
    header && decodeURIComponent(header.split(';')[0]!.slice('sid='.length))
  );
}

describe('POST /api/auth/login', () => {
  let app: TestApp;
  const prisma = testPrisma();
  const login = (body: object, ip = nextIp()) =>
    request(app.getHttpServer())
      .post('/api/auth/login')
      .set('X-Forwarded-For', ip)
      .send(body);

  beforeAll(async () => {
    app = await createTestApp();
  });
  beforeEach(resetDb);
  afterAll(async () => {
    await app.close();
  });

  it('con credenciales correctas abre una sesión nueva y responde 200 con el usuario y la cookie', async () => {
    const user = await createUser({ username: 'ana', email: 'ana@pulse.test' });

    const res = await login({
      email: 'ANA@pulse.test',
      password: TEST_PASSWORD,
    }).expect(200);

    expect(res.body).toMatchObject({
      id: user.id,
      username: 'ana',
      email: 'ana@pulse.test',
    });
    expect(JSON.stringify(res.body)).not.toMatch(/password/i);
    const token = sidFrom(res.headers['set-cookie']);
    expect(token).toBeDefined();
    const session = await prisma.session.findUnique({
      where: { tokenHash: hashToken(token!) },
    });
    expect(session?.userId).toBe(user.id);
  });

  it('cada login abre una sesión distinta (varios dispositivos)', async () => {
    const user = await createUser({ email: 'ana@pulse.test' });
    const ip = nextIp();

    const first = await login(
      { email: 'ana@pulse.test', password: TEST_PASSWORD },
      ip,
    ).expect(200);
    const second = await login(
      { email: 'ana@pulse.test', password: TEST_PASSWORD },
      ip,
    ).expect(200);

    expect(sidFrom(first.headers['set-cookie'])).not.toBe(
      sidFrom(second.headers['set-cookie']),
    );
    await expect(
      prisma.session.count({ where: { userId: user.id } }),
    ).resolves.toBe(2);
  });

  it('responde 401 INVALID_CREDENTIALS idéntico para email inexistente y contraseña incorrecta', async () => {
    await createUser({ email: 'ana@pulse.test' });

    const unknown = await login({
      email: 'nadie@pulse.test',
      password: TEST_PASSWORD,
    }).expect(401);
    const wrong = await login({
      email: 'ana@pulse.test',
      password: 'wrong-password',
    }).expect(401);

    expect(unknown.body).toEqual({
      statusCode: 401,
      code: 'INVALID_CREDENTIALS',
      message: expect.any(String),
    });
    expect(wrong.body).toEqual(unknown.body);
    expect(unknown.headers['set-cookie']).toBeUndefined();
    await expect(prisma.session.count()).resolves.toBe(0);
  });

  it('responde 400 con datos mal formados', async () => {
    const res = await login({ email: 'no-es-email', password: '' }).expect(400);
    expect(Object.keys(res.body.fields).sort()).toEqual(['email', 'password']);
  });

  it('responde 429 cuando una IP supera 5 intentos por minuto, sin afectar a otras IPs', async () => {
    const ip = nextIp();
    const attempt = () =>
      login({ email: 'nadie@pulse.test', password: 'wrong-password' }, ip);

    for (let i = 0; i < 5; i++) await attempt().expect(401);
    const blocked = await attempt().expect(429);

    expect(blocked.body).toMatchObject({
      statusCode: 429,
      code: 'TOO_MANY_REQUESTS',
    });
    await login({
      email: 'nadie@pulse.test',
      password: 'wrong-password',
    }).expect(401);
  });
});
