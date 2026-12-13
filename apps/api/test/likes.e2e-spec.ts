import { randomUUID } from 'node:crypto';
import request from 'supertest';
import type { Tweet } from '../src/generated/prisma/client.js';
import {
  createLike,
  createSession,
  createTweet,
  createUser,
} from './factories.js';
import { createTestApp, type TestApp } from './helpers/app.js';
import { resetDb, testPrisma } from './helpers/db.js';

const cookie = (token: string) => `sid=${encodeURIComponent(token)}`;

describe('Like y unlike', () => {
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
    const tweet = await createTweet(beto);
    const { token } = await createSession(ana);
    return { ana, beto, tweet, sid: cookie(token) };
  }

  const likeCount = async (tweet: Tweet) =>
    (await prisma.tweet.findUniqueOrThrow({ where: { id: tweet.id } }))
      .likeCount;

  describe('PUT /api/tweets/:id/like', () => {
    it('registra el like, suma likeCount y responde 200 con el estado', async () => {
      const { ana, tweet, sid } = await setup();

      const res = await http()
        .put(`/api/tweets/${tweet.id}/like`)
        .set('Cookie', sid);

      expect(res.status).toBe(200);
      expect(res.body).toEqual({ liked: true, likeCount: 1 });
      expect(
        await prisma.like.count({
          where: { userId: ana.id, tweetId: tweet.id },
        }),
      ).toBe(1);
      expect(await likeCount(tweet)).toBe(1);
    });

    it('se puede dar like a un tweet propio', async () => {
      const { ana, sid } = await setup();
      const own = await createTweet(ana);

      const res = await http()
        .put(`/api/tweets/${own.id}/like`)
        .set('Cookie', sid);

      expect(res.body).toEqual({ liked: true, likeCount: 1 });
    });

    it('dar like dos veces deja un único like', async () => {
      const { tweet, sid } = await setup();

      await http().put(`/api/tweets/${tweet.id}/like`).set('Cookie', sid);
      const res = await http()
        .put(`/api/tweets/${tweet.id}/like`)
        .set('Cookie', sid);

      expect(res.body).toEqual({ liked: true, likeCount: 1 });
      expect(await prisma.like.count()).toBe(1);
    });

    it('5 likes al mismo tiempo dejan el contador en 1', async () => {
      const { tweet, sid } = await setup();

      const results = await Promise.all(
        Array.from({ length: 5 }, () =>
          http().put(`/api/tweets/${tweet.id}/like`).set('Cookie', sid),
        ),
      );

      expect(
        results.every((r) => r.status === 200 && r.body.liked === true),
      ).toBe(true);
      expect(await prisma.like.count()).toBe(1);
      expect(await likeCount(tweet)).toBe(1);
    });

    it('likes de distintos usuarios suman', async () => {
      const { tweet, sid } = await setup();
      const carla = await createUser({ username: 'carla' });
      await createLike(carla, tweet);

      const res = await http()
        .put(`/api/tweets/${tweet.id}/like`)
        .set('Cookie', sid);

      expect(res.body).toEqual({ liked: true, likeCount: 2 });
    });

    it.each([
      ['un id inexistente', randomUUID()],
      ['un id que no es uuid', 'nope'],
    ])('con %s responde 404 TWEET_NOT_FOUND', async (_caso, id) => {
      const { sid } = await setup();

      const res = await http().put(`/api/tweets/${id}/like`).set('Cookie', sid);

      expect(res.status).toBe(404);
      expect(res.body).toMatchObject({
        statusCode: 404,
        code: 'TWEET_NOT_FOUND',
      });
    });

    it('sin sesión responde 401', async () => {
      const { tweet } = await setup();

      const res = await http().put(`/api/tweets/${tweet.id}/like`);

      expect(res.status).toBe(401);
    });
  });

  describe('DELETE /api/tweets/:id/like', () => {
    it('quita el like, resta likeCount y responde 200 con el estado', async () => {
      const { ana, tweet, sid } = await setup();
      await createLike(ana, tweet);

      const res = await http()
        .delete(`/api/tweets/${tweet.id}/like`)
        .set('Cookie', sid);

      expect(res.status).toBe(200);
      expect(res.body).toEqual({ liked: false, likeCount: 0 });
      expect(await prisma.like.count()).toBe(0);
    });

    it('quitar un like que no di no toca el contador', async () => {
      const { tweet, sid } = await setup();
      const carla = await createUser({ username: 'carla' });
      await createLike(carla, tweet);

      const res = await http()
        .delete(`/api/tweets/${tweet.id}/like`)
        .set('Cookie', sid);

      expect(res.body).toEqual({ liked: false, likeCount: 1 });
      expect(await likeCount(tweet)).toBe(1);
    });

    it('5 unlikes al mismo tiempo restan una sola vez', async () => {
      const { ana, tweet, sid } = await setup();
      await createLike(ana, tweet);

      const results = await Promise.all(
        Array.from({ length: 5 }, () =>
          http().delete(`/api/tweets/${tweet.id}/like`).set('Cookie', sid),
        ),
      );

      expect(
        results.every((r) => r.status === 200 && r.body.liked === false),
      ).toBe(true);
      expect(await likeCount(tweet)).toBe(0);
    });

    it('con un tweet inexistente responde 404', async () => {
      const { sid } = await setup();

      const res = await http()
        .delete(`/api/tweets/${randomUUID()}/like`)
        .set('Cookie', sid);

      expect(res.status).toBe(404);
      expect(res.body.code).toBe('TWEET_NOT_FOUND');
    });
  });

  it('el timeline refleja likedByMe y likeCount después de dar like', async () => {
    const { ana, beto, tweet, sid } = await setup();
    await prisma.follow.create({
      data: { followerId: ana.id, followingId: beto.id },
    });

    await http().put(`/api/tweets/${tweet.id}/like`).set('Cookie', sid);
    const res = await http().get('/api/timeline').set('Cookie', sid);

    expect(res.body.items[0]).toMatchObject({
      id: tweet.id,
      likedByMe: true,
      likeCount: 1,
    });
  });

  it('like y unlike contra el borrado del mismo post nunca responden 500', async () => {
    for (let round = 0; round < 4; round += 1) {
      await resetDb();
      const ana = await createUser({ username: 'ana' });
      const beto = await createUser({ username: 'beto' });
      const tweet = await createTweet(beto);
      const anaSid = cookie((await createSession(ana)).token);
      const betoSid = cookie((await createSession(beto)).token);
      const method = round % 2 ? 'delete' : 'put';

      const [like, removal] = await Promise.all([
        http()[method](`/api/tweets/${tweet.id}/like`).set('Cookie', anaSid),
        http().delete(`/api/tweets/${tweet.id}`).set('Cookie', betoSid),
      ]);

      expect(removal.status).toBe(204);
      expect([200, 404]).toContain(like.status);
      if (like.status === 404) expect(like.body.code).toBe('TWEET_NOT_FOUND');
      expect(await prisma.like.count()).toBe(0);
    }
  });
});
