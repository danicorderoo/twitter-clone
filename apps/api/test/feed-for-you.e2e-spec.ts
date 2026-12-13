import { LIMITS } from '@tc/shared';
import request from 'supertest';
import type { User } from '../src/generated/prisma/client.js';
import {
  createLike,
  createSession,
  createTweet,
  createUser,
} from './factories.js';
import { createTestApp, type TestApp } from './helpers/app.js';
import { resetDb } from './helpers/db.js';

const cookie = (token: string) => `sid=${encodeURIComponent(token)}`;
const HOUR = 60 * 60 * 1000;
/** Hace `hours` horas (respecto de ahora: el feed calcula la antigüedad contra el momento del pedido). */
const ago = (hours: number) => new Date(Date.now() - hours * HOUR);

interface TweetJson {
  id: string;
  content: string;
  likedByMe: boolean;
  isMine: boolean;
  likeCount: number;
  author: { username: string };
}
interface PageJson {
  items: TweetJson[];
  nextCursor: string | null;
}

describe('GET /api/feed/for-you', () => {
  let app: TestApp;
  const http = () => request(app.getHttpServer());
  let me: User;
  let sid: string;

  beforeAll(async () => {
    app = await createTestApp();
  });
  beforeEach(async () => {
    await resetDb();
    me = await createUser({ username: 'me_user' });
    sid = cookie((await createSession(me)).token);
  });
  afterAll(async () => {
    await app.close();
  });

  const page = (cursor?: string) =>
    http()
      .get('/api/feed/for-you')
      .query(cursor ? { cursor } : {})
      .set('Cookie', sid);

  it('ordena por (likes + 1) / (horas + 2)^1.5, de cualquier cuenta, solo de los últimos 7 días', async () => {
    const stranger = await createUser({ username: 'stranger' });
    // Puntajes: C 4/4^1.5 = 0.5 · B 11/12^1.5 ≈ 0.265 · E 1/2.5^1.5 ≈ 0.253 · A 1/3^1.5 ≈ 0.192
    await createTweet(stranger, {
      content: 'A',
      likeCount: 0,
      createdAt: ago(1),
    });
    await createTweet(stranger, {
      content: 'B',
      likeCount: 10,
      createdAt: ago(10),
    });
    await createTweet(stranger, {
      content: 'C',
      likeCount: 3,
      createdAt: ago(2),
    });
    await createTweet(me, { content: 'E', likeCount: 0, createdAt: ago(0.5) });
    // Muchos likes, pero de hace 8 días: fuera de la ventana.
    await createTweet(stranger, {
      content: 'D',
      likeCount: 50,
      createdAt: ago(8 * 24),
    });

    const res = await page().expect(200);

    expect((res.body as PageJson).items.map((t) => t.content)).toEqual([
      'C',
      'B',
      'E',
      'A',
    ]);
    expect((res.body as PageJson).nextCursor).toBeNull();
  });

  it('cada post viene con el formato del timeline (likedByMe, isMine, autor)', async () => {
    const stranger = await createUser({ username: 'stranger' });
    const liked = await createTweet(stranger, {
      content: 'liked',
      createdAt: ago(1),
    });
    await createLike(me, liked);
    await createTweet(me, { content: 'mine', createdAt: ago(3) });

    const res = await page().expect(200);
    const items = (res.body as PageJson).items;

    expect(items.find((t) => t.content === 'liked')).toMatchObject({
      likedByMe: true,
      isMine: false,
      likeCount: 1,
      author: { username: 'stranger', avatarUrl: null },
    });
    expect(items.find((t) => t.content === 'mine')).toMatchObject({
      likedByMe: false,
      isMine: true,
    });
    expect(Object.keys(items[0]!).sort()).toEqual(
      [
        'author',
        'content',
        'createdAt',
        'id',
        'imageUrl',
        'isMine',
        'likeCount',
        'likedByMe',
        'replyCount',
        'replyTo',
      ].sort(),
    );
  });

  it('pagina por cursor sin repetir ni saltear, y lo publicado después no se mete en la recorrida', async () => {
    const author = await createUser({ username: 'author' });
    const total = LIMITS.pageSize + 5;
    for (let i = 0; i < total; i += 1) {
      await createTweet(author, {
        content: `p${i}`,
        likeCount: i % 4,
        createdAt: ago(1 + i * 0.5),
      });
    }

    const first = (await page().expect(200)).body as PageJson;
    expect(first.items).toHaveLength(LIMITS.pageSize);
    expect(first.nextCursor).toEqual(expect.any(String));

    // Un post publicado después de la página 1 tendría el puntaje más alto, pero la recorrida
    // usa el instante de esa página.
    await new Promise((resolve) => setTimeout(resolve, 5));
    await createTweet(author, {
      content: 'late',
      likeCount: 100,
      createdAt: new Date(),
    });
    const second = (await page(first.nextCursor!).expect(200)).body as PageJson;

    const contents = [...first.items, ...second.items].map((t) => t.content);
    expect(second.items).toHaveLength(5);
    expect(second.nextCursor).toBeNull();
    expect(new Set(contents).size).toBe(total);
    expect(contents).not.toContain('late');

    // Una recorrida nueva sí lo ve, primero.
    const fresh = (await page().expect(200)).body as PageJson;
    expect(fresh.items[0]!.content).toBe('late');
  });

  it('con el mismo puntaje desempata por id, de mayor a menor', async () => {
    const author = await createUser({ username: 'author' });
    const createdAt = ago(5);
    const tweets = await Promise.all(
      [1, 2, 3].map((n) =>
        createTweet(author, { content: `t${n}`, createdAt }),
      ),
    );

    const res = await page().expect(200);

    expect((res.body as PageJson).items.map((t) => t.id)).toEqual(
      tweets
        .map((t) => t.id)
        .sort()
        .reverse(),
    );
  });

  it('sin posts recientes devuelve una página vacía', async () => {
    await createTweet(me, { content: 'old', createdAt: ago(10 * 24) });

    const res = await page().expect(200);

    expect(res.body).toEqual({ items: [], nextCursor: null });
  });

  it.each([
    ['no es base64 de JSON', 'nope'],
    [
      'un cursor del timeline',
      Buffer.from(
        JSON.stringify([
          '2026-12-01T00:00:00.000Z',
          '00000000-0000-4000-8000-000000000001',
        ]),
      ).toString('base64url'),
    ],
    [
      'puntaje que no es número',
      Buffer.from(
        JSON.stringify([
          '2026-12-01T00:00:00.000Z',
          'x',
          '00000000-0000-4000-8000-000000000001',
        ]),
      ).toString('base64url'),
    ],
  ])('cursor inválido (%s) → 400 INVALID_CURSOR', async (_case, cursor) => {
    const res = await page(cursor).expect(400);

    expect(res.body).toMatchObject({ statusCode: 400, code: 'INVALID_CURSOR' });
  });

  it('sin sesión → 401', async () => {
    await http().get('/api/feed/for-you').expect(401);
  });
});
