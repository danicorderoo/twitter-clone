import request from 'supertest';
import type { Tweet, User } from '../src/generated/prisma/client.js';
import {
  createLike,
  createSession,
  createTweet,
  createUser,
} from './factories.js';
import { createTestApp, type TestApp } from './helpers/app.js';
import { resetDb, testPrisma } from './helpers/db.js';

const cookie = (token: string) => `sid=${encodeURIComponent(token)}`;
const HOUR = 60 * 60 * 1000;
const ago = (hours: number) => new Date(Date.now() - hours * HOUR);

interface TrendingJson {
  id: string;
  content: string;
  likeCount: number;
  likedByMe: boolean;
  isMine: boolean;
  recentLikes: number;
}

describe('GET /api/tweets/trending', () => {
  let app: TestApp;
  const http = () => request(app.getHttpServer());
  let me: User;
  let sid: string;
  let author: User;
  let fans: User[];

  beforeAll(async () => {
    app = await createTestApp();
  });
  beforeEach(async () => {
    await resetDb();
    me = await createUser({ username: 'me_user' });
    sid = cookie((await createSession(me)).token);
    author = await createUser({ username: 'author' });
    fans = [];
    for (let i = 0; i < 12; i += 1)
      fans.push(await createUser({ username: `fan${i}` }));
  });
  afterAll(async () => {
    await app.close();
  });

  /** `count` likes de fans distintos, todos de hace `hoursAgo` horas. */
  async function likes(
    tweet: Tweet,
    count: number,
    hoursAgo: number,
    from = 0,
  ) {
    for (const fan of fans.slice(from, from + count)) {
      await createLike(fan, tweet);
      await testPrisma().like.update({
        where: { userId_tweetId: { userId: fan.id, tweetId: tweet.id } },
        data: { createdAt: ago(hoursAgo) },
      });
    }
  }

  const trending = (query: Record<string, string> = {}) =>
    http().get('/api/tweets/trending').query(query).set('Cookie', sid);

  it('ordena por likes de las últimas 24 horas; los likes viejos no cuentan', async () => {
    const three = await createTweet(author, {
      content: 'three',
      createdAt: ago(40),
    });
    const five = await createTweet(author, {
      content: 'five',
      createdAt: ago(40),
    });
    const oneRecent = await createTweet(author, {
      content: 'one',
      createdAt: ago(60),
    });
    const oldOnly = await createTweet(author, {
      content: 'old',
      createdAt: ago(60),
    });
    await likes(three, 3, 2);
    await likes(five, 5, 23);
    await likes(oneRecent, 1, 1);
    await likes(oneRecent, 8, 30, 1); // muchos, pero viejos
    await likes(oldOnly, 10, 25);

    const res = await trending({ limit: '10' }).expect(200);
    const items = res.body.items as TrendingJson[];

    expect(items.map((t) => t.content)).toEqual(['five', 'three', 'one']);
    expect(items.map((t) => t.recentLikes)).toEqual([5, 3, 1]);
    expect(items[2]).toMatchObject({ likeCount: 9 });
  });

  it('desempata por likes totales y después por el más nuevo', async () => {
    const older = await createTweet(author, {
      content: 'older',
      createdAt: ago(10),
    });
    const newer = await createTweet(author, {
      content: 'newer',
      createdAt: ago(5),
    });
    const popular = await createTweet(author, {
      content: 'popular',
      createdAt: ago(48),
    });
    await likes(older, 2, 1);
    await likes(newer, 2, 1);
    await likes(popular, 2, 1);
    await likes(popular, 4, 30, 2);

    const res = await trending().expect(200);

    expect((res.body.items as TrendingJson[]).map((t) => t.content)).toEqual([
      'popular',
      'newer',
      'older',
    ]);
  });

  it('por defecto trae 3, con el formato del timeline más recentLikes', async () => {
    for (let i = 0; i < 5; i += 1) {
      const tweet = await createTweet(i === 0 ? me : author, {
        content: `t${i}`,
        createdAt: ago(3),
      });
      // t0: 6 likes · t1: 4 + el mío = 5 · t2: 3 · t3: 2 · t4: 1
      await likes(tweet, i === 0 ? 6 : 5 - i, 1);
    }
    const top = await testPrisma().tweet.findFirstOrThrow({
      where: { content: 't0' },
    });
    await createLike(
      me,
      await testPrisma().tweet.findFirstOrThrow({ where: { content: 't1' } }),
    );

    const res = await trending().expect(200);
    const items = res.body.items as TrendingJson[];

    expect(items).toHaveLength(3);
    expect(items[0]).toMatchObject({
      id: top.id,
      isMine: true,
      likedByMe: false,
      recentLikes: 6,
    });
    expect(items[1]).toMatchObject({
      content: 't1',
      likedByMe: true,
      recentLikes: 5,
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
        'recentLikes',
      ].sort(),
    );
  });

  it('sin likes en las últimas 24 horas devuelve una lista vacía', async () => {
    const tweet = await createTweet(author, { createdAt: ago(50) });
    await likes(tweet, 3, 30);

    const res = await trending().expect(200);

    expect(res.body).toEqual({ items: [] });
  });

  it.each(['0', '11', 'abc', '2.5', ''])(
    'limit=%j → 400 VALIDATION_ERROR',
    async (limit) => {
      const res = await trending({ limit }).expect(400);

      expect(res.body).toMatchObject({
        statusCode: 400,
        code: 'VALIDATION_ERROR',
      });
      expect(Object.keys(res.body.fields as object)).toEqual(['limit']);
    },
  );

  it('sin sesión → 401', async () => {
    await http().get('/api/tweets/trending').expect(401);
  });
});
