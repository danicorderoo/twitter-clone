import request from 'supertest';
import type { User } from '../src/generated/prisma/client.js';
import { createSession, createUser } from './factories.js';
import { createTestApp, type TestApp } from './helpers/app.js';
import { resetDb, testPrisma } from './helpers/db.js';

const cookie = (token: string) => `sid=${encodeURIComponent(token)}`;
const at = (seconds: number) => new Date(Date.UTC(2026, 11, 1, 12, 0, seconds));

interface UserRow {
  id: string;
  username: string;
  displayName: string;
  bio: string;
  followedByMe: boolean;
  isMe: boolean;
}

interface PageJson {
  items: UserRow[];
  nextCursor: string | null;
}

describe('Listas de seguidores y seguidos', () => {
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

  /** Follow con fecha controlada (las factories usan `now()`). */
  const follow = (follower: User, following: User, createdAt: Date) =>
    prisma.follow.create({
      data: { followerId: follower.id, followingId: following.id, createdAt },
    });

  async function walk(path: string, sid: string) {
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
    } while (cursor);
    return pages;
  }

  it('GET followers: del follow más reciente al más antiguo, con followedByMe e isMe', async () => {
    const [me, beto, carla, dani] = [
      await createUser({ username: 'me' }),
      await createUser({ username: 'beto', displayName: 'Beto', bio: 'hola' }),
      await createUser({ username: 'carla' }),
      await createUser({ username: 'dani' }),
    ];
    // Seguidores de beto: carla (1), me (2), dani (3). Yo sigo a dani.
    await follow(carla, beto, at(1));
    await follow(me, beto, at(2));
    await follow(dani, beto, at(3));
    await follow(me, dani, at(4));
    const { token } = await createSession(me);

    const res = await http()
      .get('/api/users/beto/followers')
      .set('Cookie', cookie(token));

    expect(res.status).toBe(200);
    expect(
      (res.body as PageJson).items.map((u) => [
        u.username,
        u.followedByMe,
        u.isMe,
      ]),
    ).toEqual([
      ['dani', true, false],
      ['me', false, true],
      ['carla', false, false],
    ]);
    expect(res.body.nextCursor).toBeNull();
    expect(Object.keys(res.body.items[0]).sort()).toEqual(
      [
        'avatarUrl',
        'bio',
        'displayName',
        'followedByMe',
        'id',
        'isMe',
        'username',
      ].sort(),
    ); // nada de email ni hash
  });

  it('GET following: las cuentas que sigue, con el mismo formato', async () => {
    const [me, beto, carla, dani] = [
      await createUser({ username: 'me' }),
      await createUser({ username: 'beto' }),
      await createUser({ username: 'carla' }),
      await createUser({ username: 'dani' }),
    ];
    await follow(beto, carla, at(1));
    await follow(beto, dani, at(2));
    await follow(me, carla, at(3));
    const { token } = await createSession(me);

    const res = await http()
      .get('/api/users/BETO/following')
      .set('Cookie', cookie(token));

    expect(
      (res.body as PageJson).items.map((u) => [u.username, u.followedByMe]),
    ).toEqual([
      ['dani', false],
      ['carla', true],
    ]);
  });

  it('pagina de a 20 sin repetir ni saltear, aunque varios follows compartan createdAt', async () => {
    const beto = await createUser({ username: 'beto' });
    for (let i = 0; i < 43; i += 1) {
      const fan = await createUser({ username: `fan${i}` });
      await follow(fan, beto, at(Math.floor(i / 4)));
    }
    const { token } = await createSession(beto);

    const pages = await walk('/api/users/beto/followers', cookie(token));

    expect(pages.map((p) => p.items.length)).toEqual([20, 20, 3]);
    expect(new Set(pages.flatMap((p) => p.items.map((u) => u.id))).size).toBe(
      43,
    );
  });

  it('sin seguidores responde una página vacía', async () => {
    const me = await createUser({ username: 'me' });
    const { token } = await createSession(me);

    const res = await http()
      .get('/api/users/me/followers')
      .set('Cookie', cookie(token));

    expect(res.body).toEqual({ items: [], nextCursor: null });
  });

  it.each(['followers', 'following'])(
    '%s de un usuario inexistente responde 404 USER_NOT_FOUND',
    async (list) => {
      const me = await createUser();
      const { token } = await createSession(me);

      const res = await http()
        .get(`/api/users/nadie/${list}`)
        .set('Cookie', cookie(token));

      expect(res.status).toBe(404);
      expect(res.body.code).toBe('USER_NOT_FOUND');
    },
  );

  it('con un cursor inválido responde 400 INVALID_CURSOR', async () => {
    const me = await createUser({ username: 'me' });
    const { token } = await createSession(me);

    const res = await http()
      .get('/api/users/me/following?cursor=x')
      .set('Cookie', cookie(token));

    expect(res.status).toBe(400);
    expect(res.body.code).toBe('INVALID_CURSOR');
  });

  it('sin sesión responde 401', async () => {
    await createUser({ username: 'beto' });

    const res = await http().get('/api/users/beto/followers');

    expect(res.status).toBe(401);
  });
});
