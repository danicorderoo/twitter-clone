import { isReservedUsername } from '@tc/shared';
import request from 'supertest';
import {
  DEMO_ACCOUNTS,
  DEMO_UNREAD_NOTIFICATIONS,
  SEED_PASSWORD,
  type SeedSummary,
  seedDatabase,
} from '../src/seed/seed.js';
import { createTestApp, type TestApp } from './helpers/app.js';
import { testPrisma } from './helpers/db.js';

const DAY = 24 * 60 * 60 * 1000;
const NOW = new Date('2026-12-12T12:00:00.000Z');

describe('Seed de desarrollo', () => {
  let app: TestApp;
  const prisma = testPrisma();
  let summary: SeedSummary;

  beforeAll(async () => {
    app = await createTestApp();
    summary = await seedDatabase(prisma, { now: NOW });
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

  it('cada usuario tiene entre 5 y 25 posts raíz de los últimos 30 días', async () => {
    const perAuthor = await prisma.tweet.groupBy({
      by: ['authorId'],
      where: { replyToId: null },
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

  it('hay 60 respuestas, un tercio a otra respuesta, en conversaciones de hasta 3 niveles', async () => {
    const replies = await prisma.tweet.count({
      where: { replyToId: { not: null } },
    });
    const nested = await prisma.tweet.count({
      where: { replyTo: { replyToId: { not: null } } },
    });
    const [depth] = await prisma.$queryRaw<{ max: number }[]>`
      WITH RECURSIVE thread AS (
        SELECT id, 0 AS depth FROM tweets WHERE reply_to_id IS NULL
        UNION ALL
        SELECT t.id, thread.depth + 1 FROM tweets t JOIN thread ON t.reply_to_id = thread.id
      )
      SELECT max(depth)::int AS max FROM thread`;

    expect(replies).toBe(60);
    expect(nested).toBeGreaterThanOrEqual(15);
    expect(depth!.max).toBe(3);
  });

  it('cada respuesta es de otra cuenta, posterior a su padre y anterior al seed', async () => {
    const [row] = await prisma.$queryRaw<
      { own: bigint; early: bigint; late: bigint; empty: bigint }[]
    >`
      SELECT count(*) FILTER (WHERE r.author_id = p.author_id) AS own,
             count(*) FILTER (WHERE r.created_at <= p.created_at) AS early,
             count(*) FILTER (WHERE r.created_at > ${NOW}) AS late,
             count(*) FILTER (WHERE r.content = '' OR char_length(r.content) > 280) AS empty
      FROM tweets r JOIN tweets p ON p.id = r.reply_to_id`;

    expect(Number(row!.own)).toBe(0);
    expect(Number(row!.early)).toBe(0);
    expect(Number(row!.late)).toBe(0);
    expect(Number(row!.empty)).toBe(0);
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
      WHERE t.like_count <> (SELECT count(*) FROM likes l WHERE l.tweet_id = t.id)
         OR t.reply_count <> (SELECT count(*) FROM tweets r WHERE r.reply_to_id = t.id)`;

    expect(Number(wrongUsers[0]!.n)).toBe(0);
    expect(Number(wrongTweets[0]!.n)).toBe(0);
  });

  it('cada like, respuesta y follow de otra cuenta tiene su notificación, y no hay propias', async () => {
    const [expected] = await prisma.$queryRaw<{ n: bigint }[]>`
      SELECT
        (SELECT count(*) FROM likes l JOIN tweets t ON t.id = l.tweet_id WHERE t.author_id <> l.user_id)
        + (SELECT count(*) FROM tweets r JOIN tweets p ON p.id = r.reply_to_id WHERE p.author_id <> r.author_id)
        + (SELECT count(*) FROM follows) AS n`;
    // Cada notificación corresponde a su fila de origen: misma actora, destinataria, post y fecha.
    const [orphans] = await prisma.$queryRaw<{ n: bigint }[]>`
      SELECT count(*) AS n FROM notifications n WHERE NOT (
        (n.type = 'like' AND EXISTS (SELECT 1 FROM likes l JOIN tweets t ON t.id = l.tweet_id
          WHERE l.user_id = n.actor_id AND l.tweet_id = n.tweet_id AND t.author_id = n.recipient_id
            AND l.created_at = n.created_at))
        OR (n.type = 'reply' AND EXISTS (SELECT 1 FROM tweets r JOIN tweets p ON p.id = r.reply_to_id
          WHERE r.id = n.tweet_id AND r.author_id = n.actor_id AND p.author_id = n.recipient_id
            AND r.created_at = n.created_at))
        OR (n.type = 'follow' AND n.tweet_id IS NULL AND EXISTS (SELECT 1 FROM follows f
          WHERE f.follower_id = n.actor_id AND f.following_id = n.recipient_id
            AND f.created_at = n.created_at)))`;
    const types = await prisma.notification.groupBy({
      by: ['type'],
      _count: true,
    });

    expect(await prisma.notification.count()).toBe(Number(expected!.n));
    expect(summary.notifications).toBe(Number(expected!.n));
    expect(Number(orphans!.n)).toBe(0);
    expect(
      await prisma.notification.count({
        where: { actorId: { equals: prisma.notification.fields.recipientId } },
      }),
    ).toBe(0);
    expect(types.map((t) => t.type).sort()).toEqual([
      'follow',
      'like',
      'reply',
    ]);
  });

  it(`la demo arranca con ${DEMO_UNREAD_NOTIFICATIONS} notificaciones no leídas y el resto con todo leído`, async () => {
    const unread = await prisma.$queryRaw<{ username: string; n: bigint }[]>`
      SELECT u.username, count(n.id) AS n FROM users u
      LEFT JOIN notifications n ON n.recipient_id = u.id AND n.created_at > u.notifications_read_at
      GROUP BY u.username`;
    const byUser = new Map(unread.map((row) => [row.username, Number(row.n)]));

    expect(byUser.get('demo')).toBe(DEMO_UNREAD_NOTIFICATIONS);
    expect(
      [...byUser].filter(([username, n]) => username !== 'demo' && n > 0),
    ).toEqual([]);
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
      // Sin `id` (aleatorio): lo que cuenta es a quién, de quién, sobre qué y cuándo.
      notifications: await prisma.notification.findMany({
        omit: { id: true },
        orderBy: [
          { createdAt: 'asc' },
          { type: 'asc' },
          { actorId: 'asc' },
          { recipientId: 'asc' },
        ],
      }),
    });
    const first = await snapshot();

    await seedDatabase(prisma, { now: NOW });

    expect(await snapshot()).toEqual(first);
  }, 60_000);
});
