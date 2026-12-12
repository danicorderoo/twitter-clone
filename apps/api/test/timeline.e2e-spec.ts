import { LIMITS } from '@tc/shared';
import request from 'supertest';
import type { User } from '../src/generated/prisma/client.js';
import {
  createFollow,
  createLike,
  createSession,
  createTweet,
  createUser,
} from './factories.js';
import { createTestApp, type TestApp } from './helpers/app.js';
import { resetDb } from './helpers/db.js';

const cookie = (token: string) => `sid=${encodeURIComponent(token)}`;

interface TweetJson {
  id: string;
  content: string;
  createdAt: string;
  author: { username: string };
  likeCount: number;
  likedByMe: boolean;
  isMine: boolean;
}

interface PageJson {
  items: TweetJson[];
  nextCursor: string | null;
}

/** Fecha fija + `seconds`, para controlar el orden y forzar empates de `createdAt`. */
const at = (seconds: number) => new Date(Date.UTC(2026, 11, 1, 12, 0, seconds));

describe('Timeline y tweets de un usuario', () => {
  let app: TestApp;
  const http = () => request(app.getHttpServer());

  beforeAll(async () => {
    app = await createTestApp();
  });
  beforeEach(resetDb);
  afterAll(async () => {
    await app.close();
  });

  async function sessionFor(user: User) {
    const { token } = await createSession(user);
    return cookie(token);
  }

  /** Recorre todas las páginas siguiendo `nextCursor`; `between` corre entre una página y la siguiente. */
  async function walk(
    path: string,
    sid: string,
    between?: () => Promise<void>,
  ) {
    const pages: PageJson[] = [];
    let cursor: string | null = null;
    do {
      const url: string = cursor
        ? `${path}?cursor=${encodeURIComponent(cursor)}`
        : path;
      const res = await http().get(url).set('Cookie', sid);
      expect(res.status).toBe(200);
      pages.push(res.body as PageJson);
      cursor = (res.body as PageJson).nextCursor;
      if (cursor && between) await between();
    } while (cursor);
    return pages;
  }

  describe('GET /api/timeline', () => {
    it('incluye mis tweets y los de quienes sigo, del más nuevo al más viejo; excluye al resto', async () => {
      const [me, beto, carla] = [
        await createUser({ username: 'me' }),
        await createUser({ username: 'beto' }),
        await createUser({ username: 'carla' }),
      ];
      await createFollow(me, beto);
      await createFollow(carla, me); // que carla me siga no la mete en mi timeline
      await createTweet(me, { content: 'mío viejo', createdAt: at(1) });
      await createTweet(beto, { content: 'de beto', createdAt: at(2) });
      await createTweet(carla, { content: 'de carla', createdAt: at(3) });
      await createTweet(me, { content: 'mío nuevo', createdAt: at(4) });

      const res = await http()
        .get('/api/timeline')
        .set('Cookie', await sessionFor(me));

      expect(res.status).toBe(200);
      expect((res.body as PageJson).items.map((t) => t.content)).toEqual([
        'mío nuevo',
        'de beto',
        'mío viejo',
      ]);
      expect(res.body.nextCursor).toBeNull();
    });

    it('cada tweet trae author, likeCount, likedByMe e isMine desde mi punto de vista', async () => {
      const [me, beto] = [
        await createUser({ username: 'me' }),
        await createUser({ username: 'beto' }),
      ];
      await createFollow(me, beto);
      const liked = await createTweet(beto, {
        content: 'le di like',
        createdAt: at(2),
      });
      await createTweet(me, { content: 'mío', createdAt: at(1) });
      await createLike(me, liked);
      await createLike(beto, liked);

      const res = await http()
        .get('/api/timeline')
        .set('Cookie', await sessionFor(me));

      const [first, second] = (res.body as PageJson).items;
      expect(first).toMatchObject({
        content: 'le di like',
        author: {
          username: 'beto',
          displayName: expect.any(String),
          id: beto.id,
        },
        likeCount: 2,
        likedByMe: true,
        isMine: false,
      });
      expect(second).toMatchObject({
        content: 'mío',
        likeCount: 0,
        likedByMe: false,
        isMine: true,
      });
    });

    it(`pagina de a ${LIMITS.pageSize} y recorre 45 tweets (con createdAt repetidos) sin repetir ni saltear`, async () => {
      const [me, beto] = [
        await createUser({ username: 'me' }),
        await createUser({ username: 'beto' }),
      ];
      await createFollow(me, beto);
      // De a tres por segundo: muchos empates de createdAt, justo en los bordes de página.
      for (let i = 0; i < 45; i += 1) {
        await createTweet(i % 2 ? beto : me, {
          content: `t${i}`,
          createdAt: at(Math.floor(i / 3)),
        });
      }

      const pages = await walk('/api/timeline', await sessionFor(me));

      expect(pages.map((p) => p.items.length)).toEqual([20, 20, 5]);
      const seen = pages.flatMap((p) => p.items);
      expect(new Set(seen.map((t) => t.id)).size).toBe(45);
      // Orden total (createdAt DESC, id DESC) a través de las páginas.
      const keys = seen.map((t) => [t.createdAt, t.id] as const);
      const sorted = [...keys].sort(([a, x], [b, y]) =>
        a === b ? y.localeCompare(x) : b.localeCompare(a),
      );
      expect(keys).toEqual(sorted);
    });

    it('los tweets nuevos publicados mientras pagino no alteran las páginas siguientes', async () => {
      const me = await createUser({ username: 'me' });
      for (let i = 0; i < 25; i += 1)
        await createTweet(me, { content: `t${i}`, createdAt: at(i) });

      let n = 0;
      const pages = await walk(
        '/api/timeline',
        await sessionFor(me),
        async () => {
          n += 1;
          await createTweet(me, {
            content: `nuevo${n}`,
            createdAt: new Date(),
          });
        },
      );

      const contents = pages.flatMap((p) => p.items.map((t) => t.content));
      expect(contents).toHaveLength(25);
      expect(contents.some((c) => c.startsWith('nuevo'))).toBe(false);
    });

    it('sin tweets responde una página vacía', async () => {
      const me = await createUser();

      const res = await http()
        .get('/api/timeline')
        .set('Cookie', await sessionFor(me));

      expect(res.body).toEqual({ items: [], nextCursor: null });
    });

    it('con un cursor inválido responde 400 INVALID_CURSOR', async () => {
      const me = await createUser();

      const res = await http()
        .get('/api/timeline?cursor=basura')
        .set('Cookie', await sessionFor(me));

      expect(res.status).toBe(400);
      expect(res.body).toMatchObject({
        statusCode: 400,
        code: 'INVALID_CURSOR',
      });
    });

    it('sin sesión responde 401', async () => {
      const res = await http().get('/api/timeline');

      expect(res.status).toBe(401);
    });
  });

  describe('GET /api/users/:username/tweets', () => {
    it('lista solo los tweets de ese usuario, del más nuevo al más viejo (username sin distinguir mayúsculas)', async () => {
      const [me, beto] = [
        await createUser({ username: 'me' }),
        await createUser({ username: 'beto' }),
      ];
      await createTweet(beto, { content: 'viejo', createdAt: at(1) });
      await createTweet(me, { content: 'mío', createdAt: at(2) });
      await createTweet(beto, { content: 'nuevo', createdAt: at(3) });

      const res = await http()
        .get('/api/users/BETO/tweets')
        .set('Cookie', await sessionFor(me));

      expect(res.status).toBe(200);
      expect((res.body as PageJson).items.map((t) => t.content)).toEqual([
        'nuevo',
        'viejo',
      ]);
      expect((res.body as PageJson).items.every((t) => !t.isMine)).toBe(true);
    });

    it('pagina por cursor sin repetir', async () => {
      const beto = await createUser({ username: 'beto' });
      for (let i = 0; i < 23; i += 1)
        await createTweet(beto, { createdAt: at(Math.floor(i / 2)) });

      const pages = await walk(
        '/api/users/beto/tweets',
        await sessionFor(beto),
      );

      expect(pages.map((p) => p.items.length)).toEqual([20, 3]);
      expect(new Set(pages.flatMap((p) => p.items.map((t) => t.id))).size).toBe(
        23,
      );
    });

    it('si el usuario no existe responde 404 USER_NOT_FOUND', async () => {
      const me = await createUser();

      const res = await http()
        .get('/api/users/nadie/tweets')
        .set('Cookie', await sessionFor(me));

      expect(res.status).toBe(404);
      expect(res.body).toMatchObject({
        statusCode: 404,
        code: 'USER_NOT_FOUND',
      });
    });

    it('con un cursor inválido responde 400', async () => {
      const me = await createUser({ username: 'me' });

      const res = await http()
        .get('/api/users/me/tweets?cursor=x')
        .set('Cookie', await sessionFor(me));

      expect(res.status).toBe(400);
      expect(res.body.code).toBe('INVALID_CURSOR');
    });
  });
});
