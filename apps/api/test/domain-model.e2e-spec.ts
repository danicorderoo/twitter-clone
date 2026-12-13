import {
  createFollow,
  createLike,
  createTweet,
  createUser,
} from './factories.js';
import { disconnectTestDb, resetDb, testPrisma } from './helpers/db.js';

describe('modelo de dominio (tweets, follows, likes)', () => {
  beforeEach(resetDb);
  afterAll(disconnectTestDb);

  it('un follow es único por par (clave compuesta en la base)', async () => {
    const [ana, beto] = [await createUser(), await createUser()];
    await createFollow(ana, beto);

    await expect(
      testPrisma().follow.create({
        data: { followerId: ana.id, followingId: beto.id },
      }),
    ).rejects.toMatchObject({ code: 'P2002' });
  });

  it('un like es único por par usuario–tweet', async () => {
    const ana = await createUser();
    const tweet = await createTweet(ana);
    await createLike(ana, tweet);

    await expect(
      testPrisma().like.create({ data: { userId: ana.id, tweetId: tweet.id } }),
    ).rejects.toMatchObject({ code: 'P2002' });
  });

  it('borrar un tweet borra sus likes; borrar un usuario borra sus tweets y follows', async () => {
    const [ana, beto] = [await createUser(), await createUser()];
    const tweet = await createTweet(ana);
    await createLike(beto, tweet);
    await createFollow(beto, ana);

    await testPrisma().tweet.delete({ where: { id: tweet.id } });
    expect(await testPrisma().like.count()).toBe(0);

    await createTweet(ana);
    await testPrisma().user.delete({ where: { id: ana.id } });
    expect(await testPrisma().tweet.count()).toBe(0);
    expect(await testPrisma().follow.count()).toBe(0);
  });

  it('las factories mantienen los contadores desnormalizados', async () => {
    const [ana, beto] = [await createUser(), await createUser()];
    const tweet = await createTweet(ana);
    await createFollow(beto, ana);
    await createLike(beto, tweet);

    const [anaDb, betoDb, tweetDb] = await Promise.all([
      testPrisma().user.findUniqueOrThrow({ where: { id: ana.id } }),
      testPrisma().user.findUniqueOrThrow({ where: { id: beto.id } }),
      testPrisma().tweet.findUniqueOrThrow({ where: { id: tweet.id } }),
    ]);
    expect(anaDb).toMatchObject({
      tweetCount: 1,
      followerCount: 1,
      followingCount: 0,
    });
    expect(betoDb).toMatchObject({ followingCount: 1 });
    expect(tweetDb.likeCount).toBe(1);
  });
});
