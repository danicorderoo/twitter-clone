import request from 'supertest';
import type { Tweet, User } from '../src/generated/prisma/client.js';
import {
  createLike,
  createSession,
  createTweet,
  createUser,
} from './factories.js';
import { createTestApp, type TestApp } from './helpers/app.js';
import { resetDb } from './helpers/db.js';

const cookie = (token: string) => `sid=${encodeURIComponent(token)}`;
const MISSING = '00000000-0000-4000-8000-000000000000';
const MINUTE = 60_000;

interface TweetJson {
  id: string;
  content: string;
  replyTo: { id: string; username: string } | null;
}

describe('Leer una conversación', () => {
  let app: TestApp;
  let ana: User;
  let beto: User;
  let sid: string;
  const http = () => request(app.getHttpServer());
  const get = (path: string) => http().get(path).set('Cookie', sid);

  beforeAll(async () => {
    app = await createTestApp();
  });
  beforeEach(async () => {
    await resetDb();
    ana = await createUser({ username: 'ana' });
    beto = await createUser({ username: 'beto' });
    sid = cookie((await createSession(ana)).token);
  });
  afterAll(async () => {
    await app.close();
  });

  /** Cadena de `length` posts, cada uno respuesta del anterior (alternando autoras). */
  async function chain(length: number): Promise<Tweet[]> {
    const posts: Tweet[] = [];
    for (let i = 0; i < length; i += 1) {
      posts.push(
        await createTweet(i % 2 === 0 ? ana : beto, {
          content: `level ${i}`,
          replyTo: posts.at(-1),
        }),
      );
    }
    return posts;
  }

  describe('GET /api/tweets/:id', () => {
    it('un post raíz viene sin ancestros, con su formato completo', async () => {
      const post = await createTweet(beto, { content: 'Root' });
      await createLike(ana, post);
      await createTweet(ana, { replyTo: post });

      const res = await get(`/api/tweets/${post.id}`);

      expect(res.status).toBe(200);
      expect(res.body).toEqual({
        tweet: expect.objectContaining({
          id: post.id,
          content: 'Root',
          likedByMe: true,
          isMine: false,
          replyCount: 1,
          replyTo: null,
        }),
        ancestors: [],
      });
    });

    it('una respuesta trae sus ancestros del más lejano al más cercano', async () => {
      const [root, first, second] = await chain(3);

      const res = await get(`/api/tweets/${second!.id}`);

      expect(res.status).toBe(200);
      expect(res.body.tweet).toMatchObject({
        id: second!.id,
        replyTo: { id: first!.id, username: 'beto' },
      });
      expect(
        res.body.ancestors.map((t: TweetJson) => [t.id, t.replyTo?.id ?? null]),
      ).toEqual([
        [root!.id, null],
        [first!.id, root!.id],
      ]);
    });

    it('trae como mucho los 20 ancestros más cercanos', async () => {
      const posts = await chain(26);
      const last = posts.at(-1)!;

      const res = await get(`/api/tweets/${last.id}`);

      expect(res.body.ancestors).toHaveLength(20);
      expect(res.body.ancestors.map((t: TweetJson) => t.content)).toEqual(
        posts.slice(5, 25).map((post) => post.content),
      );
    });

    it('un post que no existe (o un id que no es uuid) responde 404 TWEET_NOT_FOUND', async () => {
      for (const id of [MISSING, 'nope']) {
        const res = await get(`/api/tweets/${id}`);
        expect(res.status).toBe(404);
        expect(res.body).toMatchObject({
          statusCode: 404,
          code: 'TWEET_NOT_FOUND',
        });
      }
    });

    it('sin sesión responde 401', async () => {
      const post = await createTweet(ana);

      const res = await http().get(`/api/tweets/${post.id}`);

      expect(res.status).toBe(401);
    });
  });

  describe('GET /api/tweets/:id/replies', () => {
    it('devuelve solo las respuestas directas, de la más vieja a la más nueva', async () => {
      const start = Date.now() - 60 * MINUTE;
      const post = await createTweet(ana, { createdAt: new Date(start) });
      const late = await createTweet(beto, {
        content: 'late',
        replyTo: post,
        createdAt: new Date(start + 3 * MINUTE),
      });
      const early = await createTweet(beto, {
        content: 'early',
        replyTo: post,
        createdAt: new Date(start + MINUTE),
      });
      await createTweet(ana, { content: 'nested', replyTo: early });
      await createTweet(ana, { content: 'elsewhere' });

      const res = await get(`/api/tweets/${post.id}/replies`);

      expect(res.status).toBe(200);
      expect(res.body.items.map((t: TweetJson) => t.content)).toEqual([
        'early',
        'late',
      ]);
      expect(res.body.items[0]).toMatchObject({
        id: early.id,
        replyCount: 1,
        replyTo: { id: post.id, username: 'ana' },
      });
      expect(res.body.items[1].id).toBe(late.id);
      expect(res.body.nextCursor).toBeNull();
    });

    it('pagina por cursor sin repetir ni saltear, aunque varias compartan fecha', async () => {
      const start = Date.now() - 60 * MINUTE;
      const post = await createTweet(ana, { createdAt: new Date(start) });
      const created: string[] = [];
      for (let i = 0; i < 25; i += 1) {
        // De a tres con la misma fecha: el desempate por id tiene que funcionar.
        const reply = await createTweet(beto, {
          replyTo: post,
          createdAt: new Date(start + Math.floor(i / 3) * MINUTE),
        });
        created.push(reply.id);
      }

      const first = await get(`/api/tweets/${post.id}/replies`);
      const second = await get(
        `/api/tweets/${post.id}/replies?cursor=${encodeURIComponent(first.body.nextCursor)}`,
      );

      expect(first.body.items).toHaveLength(20);
      expect(first.body.nextCursor).toEqual(expect.any(String));
      expect(second.body.items).toHaveLength(5);
      expect(second.body.nextCursor).toBeNull();
      const ids = [...first.body.items, ...second.body.items].map(
        (t: TweetJson) => t.id,
      );
      expect(new Set(ids).size).toBe(25);
      expect([...ids].sort()).toEqual([...created].sort());
    });

    it('un post sin respuestas devuelve una página vacía', async () => {
      const post = await createTweet(ana);

      const res = await get(`/api/tweets/${post.id}/replies`);

      expect(res.body).toEqual({ items: [], nextCursor: null });
    });

    it('un post que no existe responde 404 y un cursor inválido 400 INVALID_CURSOR', async () => {
      const post = await createTweet(ana);

      const missing = await get(`/api/tweets/${MISSING}/replies`);
      const badCursor = await get(`/api/tweets/${post.id}/replies?cursor=nope`);

      expect(missing.status).toBe(404);
      expect(missing.body.code).toBe('TWEET_NOT_FOUND');
      expect(badCursor.status).toBe(400);
      expect(badCursor.body.code).toBe('INVALID_CURSOR');
    });
  });
});
