import { verify } from '@node-rs/argon2';
import request from 'supertest';
import { hashToken } from '../src/auth/sessions.service.js';
import { createUser } from './factories.js';
import { createTestApp, type TestApp } from './helpers/app.js';
import { resetDb, testPrisma } from './helpers/db.js';

const valid = {
  email: 'Ana@Pulse.Test',
  username: 'Ana_B',
  displayName: '  Ana Bello  ',
  password: 'correct-horse-42',
};

/** Token de la cookie `sid` y sus atributos, a partir de los headers de la respuesta. */
function sessionCookie(setCookie: string | string[] | undefined) {
  const header = [setCookie ?? []].flat().find((c) => c.startsWith('sid='));
  if (!header) throw new Error('No se emitió la cookie sid');
  return {
    header,
    token: decodeURIComponent(header.split(';')[0]!.slice('sid='.length)),
  };
}

describe('POST /api/auth/register', () => {
  let app: TestApp;
  const prisma = testPrisma();
  const register = (body: object) =>
    request(app.getHttpServer()).post('/api/auth/register').send(body);

  beforeAll(async () => {
    app = await createTestApp();
  });
  beforeEach(resetDb);
  afterAll(async () => {
    await app.close();
  });

  it('crea el usuario, abre una sesión y responde 201 con el usuario y la cookie', async () => {
    const res = await register(valid).expect(201);

    expect(res.body).toEqual({
      id: expect.any(String),
      email: 'ana@pulse.test',
      username: 'ana_b',
      displayName: 'Ana Bello',
      bio: '',
      avatarUrl: null,
      followerCount: 0,
      followingCount: 0,
      tweetCount: 0,
      createdAt: expect.any(String),
    });
    expect(JSON.stringify(res.body)).not.toMatch(/password/i);

    const { header, token } = sessionCookie(res.headers['set-cookie']);
    expect(header).toMatch(/HttpOnly/i);
    expect(header).toMatch(/SameSite=Lax/i);
    expect(header).toMatch(/Max-Age=604800/);
    expect(header).toMatch(/Path=\//);

    const session = await prisma.session.findUnique({
      where: { tokenHash: hashToken(token) },
    });
    expect(session?.userId).toBe(res.body.id);
  });

  it('guarda email y username en minúsculas y la contraseña solo como hash argon2id', async () => {
    await register(valid).expect(201);

    const user = await prisma.user.findUniqueOrThrow({
      where: { username: 'ana_b' },
    });
    expect(user.email).toBe('ana@pulse.test');
    expect(user.passwordHash).toMatch(/^\$argon2id\$/);
    await expect(verify(user.passwordHash, valid.password)).resolves.toBe(true);
  });

  it('responde 409 EMAIL_TAKEN si el email ya existe (sin distinguir mayúsculas)', async () => {
    await createUser({ username: 'ana', email: 'ana@pulse.test' });

    const res = await register({
      ...valid,
      email: 'ANA@pulse.test',
      username: 'otra',
    }).expect(409);

    expect(res.body).toMatchObject({ statusCode: 409, code: 'EMAIL_TAKEN' });
    await expect(prisma.user.count()).resolves.toBe(1);
  });

  it('responde 409 USERNAME_TAKEN si el username ya existe (sin distinguir mayúsculas)', async () => {
    await createUser({ username: 'ana_b', email: 'otra@pulse.test' });

    const res = await register({ ...valid, username: 'ANA_B' }).expect(409);

    expect(res.body).toMatchObject({ statusCode: 409, code: 'USERNAME_TAKEN' });
  });

  it('responde 400 VALIDATION_ERROR en username con un nombre reservado (sin distinguir mayúsculas)', async () => {
    const res = await register({ ...valid, username: 'Search' }).expect(400);

    expect(res.body).toMatchObject({
      statusCode: 400,
      code: 'VALIDATION_ERROR',
    });
    expect(Object.keys(res.body.fields)).toEqual(['username']);
    await expect(prisma.user.count()).resolves.toBe(0);
  });

  it('un username que solo empieza como uno reservado se registra', async () => {
    await register({ ...valid, username: 'homer' }).expect(201);
  });

  it('con dos registros simultáneos del mismo username, uno solo gana', async () => {
    const results = await Promise.all([
      register({ ...valid, email: 'a@pulse.test' }),
      register({ ...valid, email: 'b@pulse.test' }),
    ]);

    expect(results.map((r) => r.status).sort((a, b) => a - b)).toEqual([
      201, 409,
    ]);
    await expect(
      prisma.user.count({ where: { username: 'ana_b' } }),
    ).resolves.toBe(1);
  });

  it.each([
    ['email mal formado', { email: 'no-es-email' }, 'email'],
    ['username corto', { username: 'ab' }, 'username'],
    ['username largo', { username: 'a'.repeat(16) }, 'username'],
    ['username con caracteres inválidos', { username: 'ana-b' }, 'username'],
    ['contraseña corta', { password: '1234567' }, 'password'],
    ['nombre vacío', { displayName: '   ' }, 'displayName'],
    ['nombre de más de 50', { displayName: 'a'.repeat(51) }, 'displayName'],
  ])('responde 400 con %s', async (_caso, override, field) => {
    const res = await register({ ...valid, ...override }).expect(400);

    expect(res.body.code).toBe('VALIDATION_ERROR');
    expect(Object.keys(res.body.fields)).toEqual([field]);
    await expect(prisma.user.count()).resolves.toBe(0);
  });

  it('responde 400 indicando todos los campos faltantes o no declarados', async () => {
    const res = await register({ role: 'admin' }).expect(400);

    expect(Object.keys(res.body.fields).sort()).toEqual([
      'displayName',
      'email',
      'password',
      'role',
      'username',
    ]);
  });
});
