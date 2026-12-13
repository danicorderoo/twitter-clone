import { isReservedUsername } from '@tc/shared';
import request from 'supertest';
import {
  DEMO_ACCOUNTS,
  SEED_PASSWORD,
  seedDatabase,
} from '../src/seed/seed.js';
import { createTestApp, type TestApp } from './helpers/app.js';
import { testPrisma } from './helpers/db.js';

const DAY = 24 * 60 * 60 * 1000;
const NOW = new Date('2026-12-12T12:00:00.000Z');

describe('Seed de desarrollo', () => {
  let app: TestApp;
  const prisma = testPrisma();

  beforeAll(async () => {
    app = await createTestApp();
    await seedDatabase(prisma, { now: NOW });
  }, 60_000);
  afterAll(async () => {
    await app.close();
  });

  it('crea al menos 12 usuarios con nombre, username y bio, y siempre las cuentas demo', async () => {
    const users = await prisma.user.findMany();

    expect(users.length).toBeGreaterThanOrEqual(12);
    for (const user of users) {
      expect(user.displayName.length).toBeGreaterThan(0);
      expect(user.username).toMatch(/^[a-z0-9_]{3,15}$/);
      // Un perfil con nombre de ruta ("/search") quedaría tapado por esa página.
      expect(isReservedUsername(user.username)).toBe(false);
      expect(user.bio.length).toBeGreaterThan(0);
      expect(user.bio.length).toBeLessThanOrEqual(160);
    }
    expect(users.map((u) => u.email)).toEqual(
      expect.arrayContaining(DEMO_ACCOUNTS.map((a) => a.email)),
    );
  });

  it('cada usuario tiene entre 5 y 25 posts de los últimos 30 días', async () => {
    const perAuthor = await prisma.tweet.groupBy({
      by: ['authorId'],
      _count: true,
    });
    const users = await prisma.user.count();
    const { _min, _max } = await prisma.tweet.aggregate({
      _min: { createdAt: true },
      _max: { createdAt: true },
    });
    const tooLong = await prisma.$queryRaw<{ n: bigint }[]>`
      SELECT count(*) AS n FROM tweets WHERE char_length(content) > 280 OR content = ''`;

    expect(perAuthor).toHaveLength(users);
    for (const { _count } of perAuthor) {
      expect(_count).toBeGreaterThanOrEqual(5);
      expect(_count).toBeLessThanOrEqual(25);
    }
    expect(_min.createdAt!.getTime()).toBeGreaterThanOrEqual(
      NOW.getTime() - 30 * DAY,
    );
    expect(_max.createdAt!.getTime()).toBeLessThanOrEqual(NOW.getTime());
    expect(Number(tooLong[0]!.n)).toBe(0);
  });

  it('cada usuario sigue entre 3 y 8 cuentas, nunca a sí mismo', async () => {
    const perFollower = await prisma.follow.groupBy({
      by: ['followerId'],
      _count: true,
    });
    const selfFollows = await prisma.$queryRaw<{ n: bigint }[]>`
      SELECT count(*) AS n FROM follows WHERE follower_id = following_id`;

    expect(perFollower).toHaveLength(await prisma.user.count());
    for (const { _count } of perFollower) {
      expect(_count).toBeGreaterThanOrEqual(3);
      expect(_count).toBeLessThanOrEqual(8);
    }
    expect(Number(selfFollows[0]!.n)).toBe(0);
  });

  it('cada post tiene entre 0 y 10 likes y hay likes en el conjunto', async () => {
    const tweets = await prisma.tweet.findMany({
      select: { _count: { select: { likes: true } } },
    });

    expect(tweets.every((t) => t._count.likes <= 10)).toBe(true);
    expect(tweets.some((t) => t._count.likes > 0)).toBe(true);
  });

  it('los likes llegan después del post y se reparten hasta el seed', async () => {
    const [row] = await prisma.$queryRaw<
      { early: bigint; late: bigint; delayed: bigint; total: bigint }[]
    >`
      SELECT count(*) FILTER (WHERE l.created_at < t.created_at) AS early,
             count(*) FILTER (WHERE l.created_at > ${NOW}) AS late,
             count(*) FILTER (WHERE l.created_at > t.created_at) AS delayed,
             count(*) AS total
      FROM likes l JOIN tweets t ON t.id = l.tweet_id`;

    expect(Number(row!.early)).toBe(0);
    expect(Number(row!.late)).toBe(0);
    // No todos en el instante del post: si no, nada tendría likes recientes.
    expect(Number(row!.delayed)).toBeGreaterThan(Number(row!.total) / 2);
  });

  it('hay posts con likes de las últimas 24 horas (para "Trending on Pulse")', async () => {
    const recent = await prisma.like.groupBy({
      by: ['tweetId'],
      where: { createdAt: { gt: new Date(NOW.getTime() - DAY) } },
    });

    expect(recent.length).toBeGreaterThanOrEqual(3);
  });

  it('todos los contadores coinciden con las filas reales', async () => {
    const wrongUsers = await prisma.$queryRaw<{ n: bigint }[]>`
      SELECT count(*) AS n FROM users u WHERE
        u.tweet_count <> (SELECT count(*) FROM tweets t WHERE t.author_id = u.id) OR
        u.follower_count <> (SELECT count(*) FROM follows f WHERE f.following_id = u.id) OR
        u.following_count <> (SELECT count(*) FROM follows f WHERE f.follower_id = u.id)`;
    const wrongTweets = await prisma.$queryRaw<{ n: bigint }[]>`
      SELECT count(*) AS n FROM tweets t
      WHERE t.like_count <> (SELECT count(*) FROM likes l WHERE l.tweet_id = t.id)`;

    expect(Number(wrongUsers[0]!.n)).toBe(0);
    expect(Number(wrongTweets[0]!.n)).toBe(0);
  });

  it.each(DEMO_ACCOUNTS)(
    '$email inicia sesión con su contraseña y ve un timeline con contenido',
    async ({ email, password }) => {
      const agent = request.agent(app.getHttpServer());

      const login = await agent
        .post('/api/auth/login')
        .send({ email, password });
      const timeline = await agent.get('/api/timeline');

      expect(login.status).toBe(200);
      expect(timeline.status).toBe(200);
      expect(timeline.body.items.length).toBeGreaterThan(0);
      // Contenido de otras cuentas, no solo el propio.
      expect(
        timeline.body.items.some((t: { isMine: boolean }) => !t.isMine),
      ).toBe(true);
    },
  );

  it('el resto de las cuentas usa la contraseña común documentada', async () => {
    const other = await prisma.user.findFirstOrThrow({
      where: { email: { notIn: DEMO_ACCOUNTS.map((a) => a.email) } },
    });

    const login = await request(app.getHttpServer())
      .post('/api/auth/login')
      .send({ email: other.email, password: SEED_PASSWORD });

    expect(login.status).toBe(200);
  });

  it('correrlo de nuevo deja exactamente el mismo estado', async () => {
    const snapshot = async () => ({
      users: await prisma.user.findMany({
        orderBy: { id: 'asc' },
        omit: { passwordHash: true },
      }),
      tweets: await prisma.tweet.findMany({ orderBy: { id: 'asc' } }),
      follows: await prisma.follow.findMany({
        orderBy: [{ followerId: 'asc' }, { followingId: 'asc' }],
      }),
      likes: await prisma.like.findMany({
        orderBy: [{ userId: 'asc' }, { tweetId: 'asc' }],
      }),
    });
    const first = await snapshot();

    await seedDatabase(prisma, { now: NOW });

    expect(await snapshot()).toEqual(first);
  }, 60_000);
});
