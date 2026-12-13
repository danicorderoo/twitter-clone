import { createHash, randomBytes } from 'node:crypto';
import { hash } from '@node-rs/argon2';
import type {
  Follow,
  Like,
  Session,
  Tweet,
  User,
} from '../src/generated/prisma/client.js';
import { testPrisma } from './helpers/db.js';

/** Contraseña de todos los usuarios de test (cumple los límites de `@tc/shared`). */
export const TEST_PASSWORD = 'correct-horse-42';

let sequence = 0;
let passwordHash: string | undefined;

interface UserOverrides {
  email?: string;
  username?: string;
  displayName?: string;
  bio?: string;
}

/** Crea un usuario con datos únicos; email y username en minúsculas, como los guarda la API. */
export async function createUser(overrides: UserOverrides = {}): Promise<User> {
  sequence += 1;
  const username = (overrides.username ?? `user${sequence}`).toLowerCase();
  // El hash es caro: se calcula una vez y se reutiliza (misma contraseña para todos).
  passwordHash ??= await hash(TEST_PASSWORD);
  return testPrisma().user.create({
    data: {
      email: (overrides.email ?? `${username}@pulse.test`).toLowerCase(),
      username,
      displayName: overrides.displayName ?? `User ${sequence}`,
      bio: overrides.bio ?? '',
      passwordHash,
    },
  });
}

/** Crea una sesión para el usuario y devuelve el token en claro (lo que viaja en la cookie `sid`). */
export async function createSession(
  user: User,
  {
    expiresAt = new Date(Date.now() + 7 * 24 * 60 * 60 * 1000),
  }: { expiresAt?: Date } = {},
): Promise<{ token: string; session: Session }> {
  const token = randomBytes(32).toString('base64url');
  const session = await testPrisma().session.create({
    data: {
      userId: user.id,
      tokenHash: createHash('sha256').update(token).digest('hex'),
      expiresAt,
    },
  });
  return { token, session };
}

interface TweetOverrides {
  content?: string;
  createdAt?: Date;
  likeCount?: number;
  /** Lo crea como respuesta a este post (y suma su `replyCount`). */
  replyTo?: Tweet;
}

/** Crea un tweet del autor y suma su `tweetCount` (y el `replyCount` del padre), como lo haría la API. */
export async function createTweet(
  author: User,
  overrides: TweetOverrides = {},
): Promise<Tweet> {
  sequence += 1;
  const [tweet] = await testPrisma().$transaction([
    testPrisma().tweet.create({
      data: {
        authorId: author.id,
        content: overrides.content ?? `Post ${sequence}`,
        likeCount: overrides.likeCount ?? 0,
        replyToId: overrides.replyTo?.id ?? null,
        ...(overrides.createdAt && { createdAt: overrides.createdAt }),
      },
    }),
    testPrisma().user.update({
      where: { id: author.id },
      data: { tweetCount: { increment: 1 } },
    }),
    testPrisma().tweet.updateMany({
      where: { id: overrides.replyTo?.id ?? { in: [] } },
      data: { replyCount: { increment: 1 } },
    }),
  ]);
  return tweet;
}

/** `follower` sigue a `following`; actualiza ambos contadores. */
export async function createFollow(
  follower: User,
  following: User,
): Promise<Follow> {
  const [follow] = await testPrisma().$transaction([
    testPrisma().follow.create({
      data: { followerId: follower.id, followingId: following.id },
    }),
    testPrisma().user.update({
      where: { id: follower.id },
      data: { followingCount: { increment: 1 } },
    }),
    testPrisma().user.update({
      where: { id: following.id },
      data: { followerCount: { increment: 1 } },
    }),
  ]);
  return follow;
}

/** `user` le da like a `tweet`; suma su `likeCount`. */
export async function createLike(user: User, tweet: Tweet): Promise<Like> {
  const [like] = await testPrisma().$transaction([
    testPrisma().like.create({ data: { userId: user.id, tweetId: tweet.id } }),
    testPrisma().tweet.update({
      where: { id: tweet.id },
      data: { likeCount: { increment: 1 } },
    }),
  ]);
  return like;
}
