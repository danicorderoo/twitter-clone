import { randomUUID } from 'node:crypto';
import { LIMITS } from '@tc/shared';
import request from 'supertest';
import {
  createLike,
  createSession,
  createTweet,
  createUser,
} from './factories.js';
import { createTestApp, type TestApp } from './helpers/app.js';
import { resetDb, testPrisma } from './helpers/db.js';

const cookie = (token: string) => `sid=${encodeURIComponent(token)}`;

describe('Tweets: crear y borrar', () => {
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

  async function loggedIn(username = 'ana') {
    const user = await createUser({ username, displayName: 'Ana Bello' });
    const { token } = await createSession(user);
    return { user, sid: cookie(token) };
  }

  describe('POST /api/tweets', () => {
    it('crea el tweet (recortado), suma tweetCount y responde 201 con el tweet', async () => {
      const { user, sid } = await loggedIn();

      const res = await http()
        .post('/api/tweets')
        .set('Cookie', sid)
        .send({ content: '  Hola Pulse  ' });

      expect(res.status).toBe(201);
      expect(res.body).toEqual({
        id: expect.any(String),
        content: 'Hola Pulse',
        imageUrl: null,
        createdAt: expect.any(String),
        author: {
          id: user.id,
          username: 'ana',
          displayName: 'Ana Bello',
          avatarUrl: null,
        },
        likeCount: 0,
        replyCount: 0,
        replyTo: null,
        likedByMe: false,
        isMine: true,
      });
      const db = await prisma.tweet.findUniqueOrThrow({
        where: { id: res.body.id },
      });
      expect(db).toMatchObject({ authorId: user.id, content: 'Hola Pulse' });
      expect(
        (await prisma.user.findUniqueOrThrow({ where: { id: user.id } }))
          .tweetCount,
      ).toBe(1);
    });

    it.each([
      ['1 carácter', 'a'],
      ['280 caracteres', 'a'.repeat(LIMITS.tweetMaxLength)],
      ['280 emojis (560 unidades UTF-16)', '😀'.repeat(LIMITS.tweetMaxLength)],
    ])('acepta %s', async (_caso, content) => {
      const { sid } = await loggedIn();

      const res = await http()
        .post('/api/tweets')
        .set('Cookie', sid)
        .send({ content });

      expect(res.status).toBe(201);
      expect(res.body.content).toBe(content);
    });

    it.each([
      ['vacío', ''],
      ['solo espacios', '    '],
      ['281 caracteres', 'a'.repeat(LIMITS.tweetMaxLength + 1)],
      ['281 emojis', '😀'.repeat(LIMITS.tweetMaxLength + 1)],
      ['no es texto', 42],
    ])(
      'rechaza contenido %s con 400 sin crear nada',
      async (_caso, content) => {
        const { user, sid } = await loggedIn();

        const res = await http()
          .post('/api/tweets')
          .set('Cookie', sid)
          .send({ content });

        expect(res.status).toBe(400);
        expect(res.body).toMatchObject({
          statusCode: 400,
          code: 'VALIDATION_ERROR',
        });
        expect(res.body.fields).toHaveProperty('content');
        expect(await prisma.tweet.count()).toBe(0);
        expect(
          (await prisma.user.findUniqueOrThrow({ where: { id: user.id } }))
            .tweetCount,
        ).toBe(0);
      },
    );

    it('rechaza campos extra con 400', async () => {
      const { sid } = await loggedIn();

      const res = await http()
        .post('/api/tweets')
        .set('Cookie', sid)
        .send({ content: 'hola', authorId: randomUUID() });

      expect(res.status).toBe(400);
    });

    it('sin sesión responde 401', async () => {
      const res = await http().post('/api/tweets').send({ content: 'hola' });

      expect(res.status).toBe(401);
      expect(res.body.code).toBe('UNAUTHORIZED');
    });
  });

  describe('DELETE /api/tweets/:id', () => {
    it('el autor lo borra junto con sus likes, resta tweetCount y responde 204', async () => {
      const { user, sid } = await loggedIn();
      const other = await createUser();
      const tweet = await createTweet(user);
      await createLike(other, tweet);

      const res = await http()
        .delete(`/api/tweets/${tweet.id}`)
        .set('Cookie', sid);

      expect(res.status).toBe(204);
      expect(
        await prisma.tweet.findUnique({ where: { id: tweet.id } }),
      ).toBeNull();
      expect(await prisma.like.count()).toBe(0);
      expect(
        (await prisma.user.findUniqueOrThrow({ where: { id: user.id } }))
          .tweetCount,
      ).toBe(0);
    });

    it('si el tweet es de otro usuario responde 403 NOT_TWEET_OWNER y no lo borra', async () => {
      const { sid } = await loggedIn();
      const owner = await createUser();
      const tweet = await createTweet(owner);

      const res = await http()
        .delete(`/api/tweets/${tweet.id}`)
        .set('Cookie', sid);

      expect(res.status).toBe(403);
      expect(res.body).toMatchObject({
        statusCode: 403,
        code: 'NOT_TWEET_OWNER',
      });
      expect(
        await prisma.tweet.findUnique({ where: { id: tweet.id } }),
      ).not.toBeNull();
      expect(
        (await prisma.user.findUniqueOrThrow({ where: { id: owner.id } }))
          .tweetCount,
      ).toBe(1);
    });

    it.each([
      ['un id inexistente', randomUUID()],
      ['un id que no es uuid', 'no-existe'],
    ])('con %s responde 404 TWEET_NOT_FOUND', async (_caso, id) => {
      const { sid } = await loggedIn();

      const res = await http().delete(`/api/tweets/${id}`).set('Cookie', sid);

      expect(res.status).toBe(404);
      expect(res.body).toMatchObject({
        statusCode: 404,
        code: 'TWEET_NOT_FOUND',
      });
    });

    it('dos borrados simultáneos restan tweetCount una sola vez', async () => {
      const { user, sid } = await loggedIn();
      const tweet = await createTweet(user);

      const results = await Promise.all([
        http().delete(`/api/tweets/${tweet.id}`).set('Cookie', sid),
        http().delete(`/api/tweets/${tweet.id}`).set('Cookie', sid),
      ]);

      expect(results.map((r) => r.status).sort((a, b) => a - b)).toEqual(
        results.some((r) => r.status === 404) ? [204, 404] : [204, 204],
      );
      expect(
        (await prisma.user.findUniqueOrThrow({ where: { id: user.id } }))
          .tweetCount,
      ).toBe(0);
    });

    it('sin sesión responde 401', async () => {
      const owner = await createUser();
      const tweet = await createTweet(owner);

      const res = await http().delete(`/api/tweets/${tweet.id}`);

      expect(res.status).toBe(401);
    });
  });
});
