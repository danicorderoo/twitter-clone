import { LIMITS } from '@tc/shared';
import request from 'supertest';
import type { User } from '../src/generated/prisma/client.js';
import { createSession, createTweet, createUser } from './factories.js';
import { createTestApp, type TestApp } from './helpers/app.js';
import { resetDb, testPrisma } from './helpers/db.js';

const cookie = (token: string) => `sid=${encodeURIComponent(token)}`;
const MINUTE = 60_000;

describe('Leer notificaciones', () => {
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

  /** Beto, con la sesión abierta y todo leído hasta hace una hora. */
  async function recipient() {
    const beto = await createUser({ username: 'beto' });
    await prisma.user.update({
      where: { id: beto.id },
      data: { notificationsReadAt: new Date(Date.now() - 60 * MINUTE) },
    });
    const { token } = await createSession(beto);
    return { beto, sid: cookie(token) };
  }

  /** Notificación directa en la base, con la fecha que se le pida (minutos atrás). */
  function notification(
    type: 'like' | 'reply' | 'follow',
    to: User,
    from: User,
    minutesAgo: number,
    tweetId: string | null = null,
  ) {
    return prisma.notification.create({
      data: {
        type,
        recipientId: to.id,
        actorId: from.id,
        tweetId,
        createdAt: new Date(Date.now() - minutesAgo * MINUTE),
      },
    });
  }

  describe('GET /api/notifications', () => {
    it('sin sesión responde 401', async () => {
      await http().get('/api/notifications').expect(401);
    });

    it('devuelve las mías, de la más nueva a la más vieja, con actora, post y si está leída', async () => {
      const { beto, sid } = await recipient();
      const ana = await createUser({
        username: 'ana',
        displayName: 'Ana Bello',
      });
      const post = await createTweet(beto, { content: 'My post' });
      const reply = await createTweet(ana, {
        content: 'Agreed!',
        replyTo: post,
      });
      await notification('like', beto, ana, 90, post.id);
      await notification('reply', beto, ana, 30, reply.id);
      await notification('follow', beto, ana, 10);
      // De otra cuenta: no aparece.
      await notification('follow', ana, beto, 5);

      const res = await http()
        .get('/api/notifications')
        .set('Cookie', sid)
        .expect(200);

      expect(res.body.nextCursor).toBeNull();
      expect(res.body.items).toMatchObject([
        { type: 'follow', tweet: null, read: false },
        {
          type: 'reply',
          tweet: { id: reply.id, content: 'Agreed!' },
          read: false,
        },
        {
          type: 'like',
          tweet: { id: post.id, content: 'My post' },
          read: true,
        },
      ]);
      expect(res.body.items[0]).toEqual({
        id: expect.any(String),
        type: 'follow',
        actor: {
          id: ana.id,
          username: 'ana',
          displayName: 'Ana Bello',
          avatarUrl: null,
        },
        tweet: null,
        createdAt: expect.any(String),
        read: false,
      });
    });

    it('pagina por cursor sin repetir ni saltear, también con fechas iguales', async () => {
      const { beto, sid } = await recipient();
      const actors = await Promise.all(
        Array.from({ length: LIMITS.pageSize + 5 }, (_, i) =>
          createUser({ username: `fan${i}` }),
        ),
      );
      // Todas en el mismo instante: el desempate es por id.
      for (const actor of actors) await notification('follow', beto, actor, 1);

      const first = await http()
        .get('/api/notifications')
        .set('Cookie', sid)
        .expect(200);
      const second = await http()
        .get('/api/notifications')
        .query({ cursor: first.body.nextCursor })
        .set('Cookie', sid)
        .expect(200);

      expect(first.body.items).toHaveLength(LIMITS.pageSize);
      expect(second.body.items).toHaveLength(5);
      expect(second.body.nextCursor).toBeNull();
      const ids = [...first.body.items, ...second.body.items].map(
        (n: { id: string }) => n.id,
      );
      expect(new Set(ids).size).toBe(LIMITS.pageSize + 5);
    });

    it('un cursor inválido responde 400 INVALID_CURSOR', async () => {
      const { sid } = await recipient();

      const res = await http()
        .get('/api/notifications')
        .query({ cursor: 'nope' })
        .set('Cookie', sid)
        .expect(400);

      expect(res.body).toMatchObject({
        statusCode: 400,
        code: 'INVALID_CURSOR',
      });
    });
  });

  describe('no leídas', () => {
    it('unread-count cuenta las posteriores a la última lectura, y read las marca todas', async () => {
      const { beto, sid } = await recipient();
      const ana = await createUser({ username: 'ana' });
      await notification('follow', beto, ana, 90);
      const post = await createTweet(beto);
      await notification('like', beto, ana, 20, post.id);
      await notification(
        'reply',
        beto,
        ana,
        2,
        (await createTweet(ana, { replyTo: post })).id,
      );

      const before = await http()
        .get('/api/notifications/unread-count')
        .set('Cookie', sid)
        .expect(200);
      await http()
        .post('/api/notifications/read')
        .set('Cookie', sid)
        .expect(204);
      const after = await http()
        .get('/api/notifications/unread-count')
        .set('Cookie', sid)
        .expect(200);
      const list = await http()
        .get('/api/notifications')
        .set('Cookie', sid)
        .expect(200);

      expect(before.body).toEqual({ count: 2 });
      expect(after.body).toEqual({ count: 0 });
      expect(list.body.items.every((n: { read: boolean }) => n.read)).toBe(
        true,
      );
    });

    it('lo que llega después de leer vuelve a contar', async () => {
      const { sid } = await recipient();
      const { token } = await createSession(
        await createUser({ username: 'ana' }),
      );
      await http()
        .post('/api/notifications/read')
        .set('Cookie', sid)
        .expect(204);

      await http()
        .put('/api/users/beto/follow')
        .set('Cookie', cookie(token))
        .expect(200);

      const count = await http()
        .get('/api/notifications/unread-count')
        .set('Cookie', sid)
        .expect(200);
      expect(count.body).toEqual({ count: 1 });
    });

    it('sin sesión, 401', async () => {
      await http().get('/api/notifications/unread-count').expect(401);
      await http().post('/api/notifications/read').expect(401);
    });
  });
});
