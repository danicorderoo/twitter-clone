import { base, en, Faker } from '@faker-js/faker';
import { hash } from '@node-rs/argon2';
import { LIMITS } from '@tc/shared';
import type { PrismaClient } from '../generated/prisma/client.js';

/**
 * Seed de desarrollo: una comunidad tech creíble para que Pulse tenga contenido apenas se instala.
 *
 * Es determinístico: faker con semilla fija genera los mismos datos (incluidos los ids) en cada
 * corrida, y las fechas se calculan relativas a `now`. Correrlo de nuevo borra todo y deja la base
 * en el mismo estado. El contenido va en inglés porque Pulse es un producto anglo parlante.
 */

/** Cuentas que el Runbook documenta para probar la app. */
export const DEMO_ACCOUNTS = [
  {
    email: 'demo@pulse.test',
    password: 'Demo12345',
    username: 'demo',
    displayName: 'Demo User',
    bio: 'Kicking the tires on Pulse. Follows the folks who ship.',
  },
  {
    email: 'ana@pulse.test',
    password: 'Ana12345',
    username: 'ana',
    displayName: 'Ana Bello',
    bio: 'Frontend engineer. Accessibility nerd. Coffee first, then CSS.',
  },
] as const;

/** Contraseña común del resto de las cuentas del seed (documentada en el README). */
export const SEED_PASSWORD = 'Password123';

/** No leídas con las que arranca la cuenta demo, para que el contador se vea apenas entra. */
export const DEMO_UNREAD_NOTIFICATIONS = 5;

/** Cantidad de cuentas generadas además de las demo. */
const GENERATED_USERS = 14;
/** Cuántas cuentas activas sigue el usuario demo, para que su timeline tenga contenido. */
const DEMO_FOLLOWS = 6;
const SEED = 42;
/** Semilla propia de las respuestas: agregarlas no cambia los posts, follows ni likes de siempre. */
const REPLY_SEED = 4242;
/** Respuestas del seed; un tercio responde a otra respuesta (conversaciones de hasta 3 niveles). */
const REPLIES = 60;
const MAX_REPLY_DEPTH = 3;
const DAY = 24 * 60 * 60 * 1000;

const ROLES = [
  'Backend engineer',
  'Frontend developer',
  'Platform engineer',
  'SRE',
  'Data engineer',
  'Mobile developer',
  'Security researcher',
  'DevRel',
  'Engineering manager',
  'Full-stack developer',
  'ML engineer',
  'Open source maintainer',
];
const INTERESTS = [
  'Rust',
  'TypeScript',
  'Postgres',
  'Kubernetes',
  'distributed systems',
  'design systems',
  'compilers',
  'observability',
  'web performance',
  'accessibility',
  'Go',
  'edge computing',
];
const REPLY_OPENERS = [
  'Agreed.',
  'Counterpoint:',
  'This.',
  'Same here:',
  'Hmm, not sure.',
  'Great point.',
  'We hit this last week:',
  'Wait, really?',
];
const OPENERS = [
  'Hot take:',
  'TIL',
  'Shipped it:',
  'Reminder:',
  'Debugging log, day 3:',
  'Unpopular opinion:',
  'Small win today:',
  'Reading list:',
];

export interface SeedOptions {
  /** Referencia para las fechas (por defecto, ahora). Fijarla vuelve el resultado idéntico. */
  now?: Date;
}

export interface SeedSummary {
  users: number;
  /** Posts raíz (sin contar las respuestas). */
  tweets: number;
  replies: number;
  follows: number;
  likes: number;
  notifications: number;
}

interface SeedUser {
  id: string;
  email: string;
  username: string;
  displayName: string;
  bio: string;
  password: string;
  createdAt: Date;
}

/** Username válido (`[a-z0-9_]`, 3–15) y único a partir de un nombre. */
export function toUsername(
  first: string,
  last: string,
  taken: Set<string>,
): string {
  const clean = (text: string) =>
    text
      .normalize('NFD')
      .replace(/[̀-ͯ]/g, '')
      .toLowerCase()
      .replace(/[^a-z0-9]/g, '');
  const base = `${clean(first)}_${clean(last)}`.slice(0, LIMITS.usernameMax);
  let candidate = base;
  for (let n = 2; taken.has(candidate); n += 1) {
    const suffix = String(n);
    candidate = `${base.slice(0, LIMITS.usernameMax - suffix.length)}${suffix}`;
  }
  taken.add(candidate);
  return candidate;
}

/** Texto de un post con tono de comunidad tech, siempre dentro del límite. */
function postContent(faker: Faker): string {
  const phrase = faker.hacker.phrase();
  const text = faker.datatype.boolean(0.4)
    ? `${faker.helpers.arrayElement(OPENERS)} ${phrase.charAt(0).toLowerCase()}${phrase.slice(1)}`
    : phrase;
  const tag = faker.datatype.boolean(0.3)
    ? ` #${faker.helpers.arrayElement(INTERESTS).replace(/\s+/g, '')}`
    : '';
  return `${text}${tag}`.slice(0, LIMITS.tweetMaxLength);
}

/** Texto de una respuesta: a veces solo la reacción, a veces la reacción y una frase. */
function replyContent(faker: Faker): string {
  const opener = faker.helpers.arrayElement(REPLY_OPENERS);
  if (faker.datatype.boolean(0.25)) return opener;
  const phrase = faker.hacker.phrase();
  return `${opener} ${phrase.charAt(0).toLowerCase()}${phrase.slice(1)}`.slice(
    0,
    LIMITS.tweetMaxLength,
  );
}

/** Fecha al azar entre `after` (excluida) y `reference`, con resolución de segundos. */
function dateBetween(faker: Faker, after: Date, reference: Date): Date {
  const window = Math.floor((reference.getTime() - after.getTime()) / 1000);
  return new Date(
    after.getTime() +
      faker.number.int({ min: 1, max: Math.max(window, 1) }) * 1000,
  );
}

/** Fecha al azar entre `now - maxDaysAgo` y `now`, con resolución de segundos. */
function pastDate(faker: Faker, now: Date, maxDaysAgo: number): Date {
  const offset = faker.number.int({
    min: 0,
    max: Math.floor((maxDaysAgo * DAY) / 1000),
  });
  return new Date(now.getTime() - offset * 1000);
}

/** Borra todo y carga el seed. Devuelve cuántas filas creó de cada tipo. */
export async function seedDatabase(
  prisma: PrismaClient,
  { now = new Date() }: SeedOptions = {},
): Promise<SeedSummary> {
  const faker = new Faker({ locale: [en, base] });
  faker.seed(SEED);
  // Segundos exactos: así las fechas son idénticas entre corridas con el mismo `now`.
  const reference = new Date(Math.floor(now.getTime() / 1000) * 1000);

  // 1. Usuarios: las demo primero, luego las generadas.
  const taken = new Set<string>(
    DEMO_ACCOUNTS.map((account) => account.username),
  );
  const users: SeedUser[] = [
    ...DEMO_ACCOUNTS.map((account) => ({
      ...account,
      id: faker.string.uuid(),
      createdAt: pastDate(faker, reference, 90),
    })),
    ...Array.from({ length: GENERATED_USERS }, () => {
      const first = faker.person.firstName();
      const last = faker.person.lastName();
      const username = toUsername(first, last, taken);
      const role = faker.helpers.arrayElement(ROLES);
      const [a, b] = faker.helpers.arrayElements(INTERESTS, 2);
      return {
        id: faker.string.uuid(),
        email: `${username}@pulse.test`,
        username,
        displayName: `${first} ${last}`.slice(0, LIMITS.displayNameMaxLength),
        bio: `${role}. Into ${a} and ${b}.`.slice(0, LIMITS.bioMaxLength),
        password: SEED_PASSWORD,
        createdAt: pastDate(faker, reference, 90),
      };
    }),
  ];

  // 2. Posts: entre 5 y 25 por cuenta, en los últimos 30 días.
  const tweets = users.flatMap((user) =>
    Array.from({ length: faker.number.int({ min: 5, max: 25 }) }, () => ({
      id: faker.string.uuid(),
      authorId: user.id,
      content: postContent(faker),
      createdAt: pastDate(faker, reference, 30),
    })),
  );

  // 3. Follows: entre 3 y 8 por cuenta, sin seguirse a sí misma. La demo sigue a las más activas.
  const postsBy = new Map<string, number>();
  for (const tweet of tweets)
    postsBy.set(tweet.authorId, (postsBy.get(tweet.authorId) ?? 0) + 1);
  const [demo] = users;
  const mostActive = users
    .filter((user) => user.id !== demo!.id)
    .sort(
      (a, b) =>
        postsBy.get(b.id)! - postsBy.get(a.id)! ||
        a.username.localeCompare(b.username),
    )
    .slice(0, DEMO_FOLLOWS);
  const follows = users.flatMap((user) => {
    const others = users.filter((other) => other.id !== user.id);
    const targets =
      user.id === demo!.id
        ? mostActive
        : faker.helpers.arrayElements(others, { min: 3, max: 8 });
    return targets.map((target) => ({
      followerId: user.id,
      followingId: target.id,
      createdAt: pastDate(faker, reference, 30),
    }));
  });

  // 4. Likes: entre 0 y 10 por post, de cuentas distintas al autor, en algún momento entre la
  // publicación y `now`: así hay likes recientes para "Trending on Pulse" y el feed "For you".
  const likes = tweets.flatMap((tweet) => {
    const fans = users.filter((user) => user.id !== tweet.authorId);
    const window = Math.floor(
      (reference.getTime() - tweet.createdAt.getTime()) / 1000,
    );
    return faker.helpers
      .arrayElements(fans, { min: 0, max: 10 })
      .map((fan) => ({
        userId: fan.id,
        tweetId: tweet.id,
        createdAt: new Date(
          tweet.createdAt.getTime() +
            faker.number.int({ min: 0, max: window }) * 1000,
        ),
      }));
  });

  // 5. Respuestas, con un faker propio: los datos de arriba quedan idénticos a los de antes de
  // que existieran. Dos tercios responden a un post raíz de la última semana; el resto, a otra
  // respuesta (hasta 3 niveles). Siempre de otra cuenta y después del padre.
  const replyFaker = new Faker({ locale: [en, base] });
  replyFaker.seed(REPLY_SEED);
  const week = reference.getTime() - 7 * DAY;
  const recentRoots = tweets.filter(
    (tweet) => tweet.createdAt.getTime() > week,
  );
  const replies: ((typeof tweets)[number] & {
    replyToId: string;
    depth: number;
  })[] = [];
  while (replies.length < REPLIES) {
    const nestable = replies.filter((reply) => reply.depth < MAX_REPLY_DEPTH);
    const parent =
      nestable.length > 0 && replyFaker.datatype.boolean(1 / 3)
        ? replyFaker.helpers.arrayElement(nestable)
        : { ...replyFaker.helpers.arrayElement(recentRoots), depth: 0 };
    // Un padre a menos de 2 s del seed no deja lugar para una respuesta posterior.
    if (reference.getTime() - parent.createdAt.getTime() < 2000) continue;
    const author = replyFaker.helpers.arrayElement(
      users.filter((user) => user.id !== parent.authorId),
    );
    replies.push({
      id: replyFaker.string.uuid(),
      authorId: author.id,
      content: replyContent(replyFaker),
      createdAt: dateBetween(replyFaker, parent.createdAt, reference),
      replyToId: parent.id,
      depth: parent.depth + 1,
    });
  }
  // Algunos likes en las respuestas (0 a 4), también después de publicadas.
  const replyLikes = replies.flatMap((reply) =>
    replyFaker.helpers
      .arrayElements(
        users.filter((user) => user.id !== reply.authorId),
        { min: 0, max: 4 },
      )
      .map((fan) => ({
        userId: fan.id,
        tweetId: reply.id,
        createdAt: dateBetween(replyFaker, reply.createdAt, reference),
      })),
  );

  // Un hash por contraseña distinta (argon2 es caro a propósito).
  const hashes = new Map<string, string>();
  for (const password of new Set(users.map((user) => user.password))) {
    hashes.set(password, await hash(password));
  }

  let notifications = 0;
  await prisma.$transaction(
    async (tx) => {
      await tx.$executeRawUnsafe(
        'TRUNCATE TABLE likes, follows, tweets, sessions, users RESTART IDENTITY CASCADE',
      );
      await tx.user.createMany({
        data: users.map(({ password, ...user }) => ({
          ...user,
          passwordHash: hashes.get(password)!,
        })),
      });
      await tx.tweet.createMany({ data: tweets });
      // En orden de creación: el padre de cada respuesta ya existe cuando se inserta.
      await tx.tweet.createMany({
        data: replies.map(({ depth: _depth, ...reply }) => reply),
      });
      await tx.follow.createMany({ data: follows });
      await tx.like.createMany({ data: [...likes, ...replyLikes] });

      // 5. Contadores recalculados desde las filas: consistentes por construcción.
      await tx.$executeRaw`
        UPDATE users u SET
          tweet_count = (SELECT count(*) FROM tweets t WHERE t.author_id = u.id),
          follower_count = (SELECT count(*) FROM follows f WHERE f.following_id = u.id),
          following_count = (SELECT count(*) FROM follows f WHERE f.follower_id = u.id)`;
      await tx.$executeRaw`
        UPDATE tweets t SET
          like_count = (SELECT count(*) FROM likes l WHERE l.tweet_id = t.id),
          reply_count = (SELECT count(*) FROM tweets r WHERE r.reply_to_id = t.id)`;

      // 6. Notificaciones de los likes, respuestas y follows (las mismas reglas que la migración):
      // todo leído, salvo las más nuevas de la demo.
      notifications = await tx.$executeRaw`
        INSERT INTO notifications (id, type, recipient_id, actor_id, tweet_id, created_at)
        SELECT gen_random_uuid(), 'like'::notification_type, t.author_id, l.user_id, l.tweet_id, l.created_at
        FROM likes l JOIN tweets t ON t.id = l.tweet_id
        WHERE t.author_id <> l.user_id
        UNION ALL
        SELECT gen_random_uuid(), 'reply'::notification_type, p.author_id, r.author_id, r.id, r.created_at
        FROM tweets r JOIN tweets p ON p.id = r.reply_to_id
        WHERE p.author_id <> r.author_id
        UNION ALL
        SELECT gen_random_uuid(), 'follow'::notification_type, f.following_id, f.follower_id, NULL, f.created_at
        FROM follows f`;
      await tx.user.updateMany({ data: { notificationsReadAt: reference } });
      await tx.$executeRaw`
        UPDATE users SET notifications_read_at = (
          SELECT created_at FROM notifications
          WHERE recipient_id = ${demo!.id}::uuid
          ORDER BY created_at DESC, id DESC
          OFFSET ${DEMO_UNREAD_NOTIFICATIONS} LIMIT 1)
        WHERE id = ${demo!.id}::uuid`;
    },
    { timeout: 30_000 },
  );

  return {
    users: users.length,
    tweets: tweets.length,
    replies: replies.length,
    follows: follows.length,
    likes: likes.length + replyLikes.length,
    notifications,
  };
}
