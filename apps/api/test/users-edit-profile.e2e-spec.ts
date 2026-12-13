import request from 'supertest';
import type { User } from '../src/generated/prisma/client.js';
import { createSession, createUser } from './factories.js';
import { createTestApp, type TestApp } from './helpers/app.js';
import { resetDb, testPrisma } from './helpers/db.js';

const cookie = (token: string) => `sid=${encodeURIComponent(token)}`;

describe('PATCH /api/users/me', () => {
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

  async function setup(): Promise<{ ana: User; otro: User; sid: string }> {
    const ana = await createUser({
      username: 'ana',
      displayName: 'Ana Original',
      bio: 'bio vieja',
    });
    const otro = await createUser({
      username: 'otro',
      displayName: 'Otro',
    });
    const { token } = await createSession(ana);
    return { ana, otro, sid: cookie(token) };
  }

  const stored = (user: User) =>
    prisma.user.findUniqueOrThrow({
      where: { id: user.id },
      select: {
        username: true,
        email: true,
        displayName: true,
        bio: true,
        followerCount: true,
        followingCount: true,
        tweetCount: true,
      },
    });

  it('actualiza displayName y bio y responde 200 con el perfil propio', async () => {
    const { ana, sid } = await setup();

    const res = await http()
      .patch('/api/users/me')
      .set('Cookie', sid)
      .send({ displayName: 'Ana Editada', bio: 'nueva bio' });

    expect(res.status).toBe(200);
    expect(res.body).toEqual({
      id: ana.id,
      username: 'ana',
      displayName: 'Ana Editada',
      bio: 'nueva bio',
      createdAt: expect.any(String),
      followerCount: 0,
      followingCount: 0,
      tweetCount: 0,
      isMe: true,
      followedByMe: false,
      avatarUrl: null,
    });
    expect(await stored(ana)).toMatchObject({
      displayName: 'Ana Editada',
      bio: 'nueva bio',
    });
  });

  it('un campo solo no pisa el otro: manda bio y conserva displayName', async () => {
    const { ana, sid } = await setup();

    const res = await http()
      .patch('/api/users/me')
      .set('Cookie', sid)
      .send({ bio: 'solo bio' });

    expect(res.status).toBe(200);
    expect(res.body.displayName).toBe('Ana Original');
    expect(await stored(ana)).toMatchObject({
      displayName: 'Ana Original',
      bio: 'solo bio',
    });
  });

  it('cuerpo vacío responde 200 sin cambiar nada', async () => {
    const { ana, sid } = await setup();

    const res = await http().patch('/api/users/me').set('Cookie', sid).send({});

    expect(res.status).toBe(200);
    expect(res.body.displayName).toBe('Ana Original');
    expect(await stored(ana)).toMatchObject({
      displayName: 'Ana Original',
      bio: 'bio vieja',
    });
  });

  it('displayName vacío responde 400 VALIDATION_ERROR y no persiste', async () => {
    const { ana, sid } = await setup();

    const res = await http()
      .patch('/api/users/me')
      .set('Cookie', sid)
      .send({ displayName: '   ' });

    expect(res.status).toBe(400);
    expect(res.body).toMatchObject({
      statusCode: 400,
      code: 'VALIDATION_ERROR',
    });
    expect(await stored(ana)).toMatchObject({ displayName: 'Ana Original' });
  });

  it('displayName de más de 50 caracteres y bio de más de 160 responden 400', async () => {
    const { ana, sid } = await setup();

    const largo = await http()
      .patch('/api/users/me')
      .set('Cookie', sid)
      .send({ displayName: 'a'.repeat(51) });
    const bioLarga = await http()
      .patch('/api/users/me')
      .set('Cookie', sid)
      .send({ bio: 'b'.repeat(161) });

    expect(largo.status).toBe(400);
    expect(largo.body.code).toBe('VALIDATION_ERROR');
    expect(bioLarga.status).toBe(400);
    expect(bioLarga.body.code).toBe('VALIDATION_ERROR');
    expect(await stored(ana)).toMatchObject({
      displayName: 'Ana Original',
      bio: 'bio vieja',
    });
  });

  it('rechaza con 400 propiedades no editables (username, email, followerCount)', async () => {
    const { ana, sid } = await setup();

    const results = await Promise.all(
      [
        { username: 'impostor' },
        { email: 'impostor@pulse.test' },
        { followerCount: 99 },
      ].map((body) =>
        http().patch('/api/users/me').set('Cookie', sid).send(body),
      ),
    );

    for (const res of results) {
      expect(res.status).toBe(400);
      expect(res.body).toMatchObject({
        statusCode: 400,
        code: 'VALIDATION_ERROR',
      });
    }
    expect(await stored(ana)).toEqual({
      username: 'ana',
      email: 'ana@pulse.test',
      displayName: 'Ana Original',
      bio: 'bio vieja',
      followerCount: 0,
      followingCount: 0,
      tweetCount: 0,
    });
  });

  it('edita solo a quien tiene la sesión: el resto de los usuarios queda igual', async () => {
    const { ana, otro, sid } = await setup();

    await http()
      .patch('/api/users/me')
      .set('Cookie', sid)
      .send({ displayName: 'Ana Editada', bio: 'mia' });

    expect(await stored(otro)).toMatchObject({
      username: 'otro',
      displayName: 'Otro',
      bio: '',
    });
    expect(await stored(ana)).toMatchObject({ displayName: 'Ana Editada' });
  });

  it('sin sesión responde 401', async () => {
    await setup();

    const res = await http()
      .patch('/api/users/me')
      .send({ displayName: 'Nadie' });

    expect(res.status).toBe(401);
  });
});
