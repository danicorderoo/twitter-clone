import request from 'supertest';
import type { User } from '../src/generated/prisma/client.js';
import { createFollow, createSession, createUser } from './factories.js';
import { createTestApp, type TestApp } from './helpers/app.js';
import { resetDb, testPrisma } from './helpers/db.js';

const cookie = (token: string) => `sid=${encodeURIComponent(token)}`;

describe('Follow y unfollow', () => {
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

  async function setup() {
    const ana = await createUser({ username: 'ana' });
    const beto = await createUser({ username: 'beto' });
    const { token } = await createSession(ana);
    return { ana, beto, sid: cookie(token) };
  }

  const counts = async (user: User) =>
    prisma.user.findUniqueOrThrow({
      where: { id: user.id },
      select: { followerCount: true, followingCount: true },
    });

  describe('PUT /api/users/:username/follow', () => {
    it('crea el follow, actualiza ambos contadores y responde 200 con el estado', async () => {
      const { ana, beto, sid } = await setup();

      const res = await http().put('/api/users/beto/follow').set('Cookie', sid);

      expect(res.status).toBe(200);
      expect(res.body).toEqual({ following: true, followerCount: 1 });
      expect(
        await prisma.follow.count({
          where: { followerId: ana.id, followingId: beto.id },
        }),
      ).toBe(1);
      expect(await counts(ana)).toEqual({
        followerCount: 0,
        followingCount: 1,
      });
      expect(await counts(beto)).toEqual({
        followerCount: 1,
        followingCount: 0,
      });
    });

    it('resuelve el username sin distinguir mayúsculas', async () => {
      const { sid } = await setup();

      const res = await http().put('/api/users/BeTo/follow').set('Cookie', sid);

      expect(res.status).toBe(200);
      expect(res.body.following).toBe(true);
    });

    it('seguir dos veces deja un único follow y los contadores en 1', async () => {
      const { ana, beto, sid } = await setup();

      await http().put('/api/users/beto/follow').set('Cookie', sid);
      const res = await http().put('/api/users/beto/follow').set('Cookie', sid);

      expect(res.status).toBe(200);
      expect(res.body).toEqual({ following: true, followerCount: 1 });
      expect(await prisma.follow.count()).toBe(1);
      expect(await counts(ana)).toMatchObject({ followingCount: 1 });
    });

    it('5 follows en paralelo dejan un único follow y los contadores sin desfasar', async () => {
      const { ana, beto, sid } = await setup();

      const results = await Promise.all(
        Array.from({ length: 5 }, () =>
          http().put('/api/users/beto/follow').set('Cookie', sid),
        ),
      );

      expect(results.map((r) => r.status)).toEqual([200, 200, 200, 200, 200]);
      expect(
        results.every(
          (r) => r.body.following === true && r.body.followerCount === 1,
        ),
      ).toBe(true);
      expect(await prisma.follow.count()).toBe(1);
      expect(await counts(ana)).toEqual({
        followerCount: 0,
        followingCount: 1,
      });
      expect(await counts(beto)).toEqual({
        followerCount: 1,
        followingCount: 0,
      });
    });

    it('seguirse a sí mismo responde 400 CANNOT_FOLLOW_SELF', async () => {
      const { ana, sid } = await setup();

      const res = await http().put('/api/users/ana/follow').set('Cookie', sid);

      expect(res.status).toBe(400);
      expect(res.body).toMatchObject({
        statusCode: 400,
        code: 'CANNOT_FOLLOW_SELF',
      });
      expect(await prisma.follow.count()).toBe(0);
      expect(await counts(ana)).toEqual({
        followerCount: 0,
        followingCount: 0,
      });
    });

    it('si el usuario no existe responde 404 USER_NOT_FOUND', async () => {
      const { sid } = await setup();

      const res = await http()
        .put('/api/users/nadie/follow')
        .set('Cookie', sid);

      expect(res.status).toBe(404);
      expect(res.body).toMatchObject({
        statusCode: 404,
        code: 'USER_NOT_FOUND',
      });
    });

    it('sin sesión responde 401', async () => {
      await setup();

      const res = await http().put('/api/users/beto/follow');

      expect(res.status).toBe(401);
    });
  });

  describe('DELETE /api/users/:username/follow', () => {
    it('borra el follow, actualiza ambos contadores y responde 200 con el estado', async () => {
      const { ana, beto, sid } = await setup();
      await createFollow(ana, beto);

      const res = await http()
        .delete('/api/users/beto/follow')
        .set('Cookie', sid);

      expect(res.status).toBe(200);
      expect(res.body).toEqual({ following: false, followerCount: 0 });
      expect(await prisma.follow.count()).toBe(0);
      expect(await counts(ana)).toEqual({
        followerCount: 0,
        followingCount: 0,
      });
      expect(await counts(beto)).toEqual({
        followerCount: 0,
        followingCount: 0,
      });
    });

    it('dejar de seguir a quien no sigo no toca los contadores', async () => {
      const { beto, sid } = await setup();
      const carla = await createUser({ username: 'carla' });
      await createFollow(carla, beto);

      const res = await http()
        .delete('/api/users/beto/follow')
        .set('Cookie', sid);

      expect(res.status).toBe(200);
      expect(res.body).toEqual({ following: false, followerCount: 1 });
      expect(await counts(beto)).toMatchObject({ followerCount: 1 });
    });

    it('5 unfollows en paralelo restan una sola vez', async () => {
      const { ana, beto, sid } = await setup();
      await createFollow(ana, beto);

      const results = await Promise.all(
        Array.from({ length: 5 }, () =>
          http().delete('/api/users/beto/follow').set('Cookie', sid),
        ),
      );

      expect(
        results.every((r) => r.status === 200 && r.body.following === false),
      ).toBe(true);
      expect(await counts(ana)).toEqual({
        followerCount: 0,
        followingCount: 0,
      });
      expect(await counts(beto)).toEqual({
        followerCount: 0,
        followingCount: 0,
      });
    });

    it('a sí mismo responde 400 CANNOT_FOLLOW_SELF; a alguien inexistente, 404', async () => {
      const { sid } = await setup();

      const self = await http()
        .delete('/api/users/ana/follow')
        .set('Cookie', sid);
      const missing = await http()
        .delete('/api/users/nadie/follow')
        .set('Cookie', sid);

      expect(self.status).toBe(400);
      expect(self.body.code).toBe('CANNOT_FOLLOW_SELF');
      expect(missing.status).toBe(404);
      expect(missing.body.code).toBe('USER_NOT_FOUND');
    });
  });

  it('después de seguir a alguien, sus tweets aparecen en mi timeline', async () => {
    const { beto, sid } = await setup();
    await prisma.tweet.create({
      data: { authorId: beto.id, content: 'hola desde beto' },
    });

    const before = await http().get('/api/timeline').set('Cookie', sid);
    await http().put('/api/users/beto/follow').set('Cookie', sid);
    const after = await http().get('/api/timeline').set('Cookie', sid);

    expect(before.body.items).toHaveLength(0);
    expect(after.body.items.map((t: { content: string }) => t.content)).toEqual(
      ['hola desde beto'],
    );
  });
});
