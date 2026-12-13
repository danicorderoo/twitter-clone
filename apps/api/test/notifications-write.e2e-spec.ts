import request from 'supertest';
import type { User } from '../src/generated/prisma/client.js';
import { EventsService } from '../src/events/events.service.js';
import { createSession, createTweet, createUser } from './factories.js';
import { createTestApp, type TestApp } from './helpers/app.js';
import { resetDb, testPrisma } from './helpers/db.js';

const cookie = (token: string) => `sid=${encodeURIComponent(token)}`;

describe('Notificaciones: se crean y se borran con lo que las origina', () => {
  let app: TestApp;
  const prisma = testPrisma();
  const http = () => request(app.getHttpServer());
  let notify: ReturnType<typeof vi.spyOn>;

  beforeAll(async () => {
    app = await createTestApp();
  });
  beforeEach(async () => {
    await resetDb();
    notify = vi.spyOn(app.get(EventsService), 'notify');
  });
  afterEach(() => notify.mockRestore());
  afterAll(async () => {
    await app.close();
  });

  async function people() {
    const ana = await createUser({ username: 'ana' });
    const beto = await createUser({ username: 'beto' });
    const { token } = await createSession(ana);
    return { ana, beto, sid: cookie(token) };
  }

  const notificationsOf = (user: User) =>
    prisma.notification.findMany({
      where: { recipientId: user.id },
      select: { type: true, actorId: true, tweetId: true },
    });

  describe('likes', () => {
    it('un like a un post de otra cuenta le avisa a la autora (una sola vez aunque se repita)', async () => {
      const { ana, beto, sid } = await people();
      const post = await createTweet(beto);

      await http()
        .put(`/api/tweets/${post.id}/like`)
        .set('Cookie', sid)
        .expect(200);
      await http()
        .put(`/api/tweets/${post.id}/like`)
        .set('Cookie', sid)
        .expect(200);

      expect(await notificationsOf(beto)).toEqual([
        { type: 'like', actorId: ana.id, tweetId: post.id },
      ]);
      expect(notify).toHaveBeenCalledTimes(1);
      expect(notify).toHaveBeenCalledWith(beto.id);
    });

    it('quitar el like borra la notificación, y volver a darlo la crea de nuevo', async () => {
      const { beto, sid } = await people();
      const post = await createTweet(beto);

      await http()
        .put(`/api/tweets/${post.id}/like`)
        .set('Cookie', sid)
        .expect(200);
      await http()
        .delete(`/api/tweets/${post.id}/like`)
        .set('Cookie', sid)
        .expect(200);
      expect(await notificationsOf(beto)).toEqual([]);

      await http()
        .put(`/api/tweets/${post.id}/like`)
        .set('Cookie', sid)
        .expect(200);
      expect(await notificationsOf(beto)).toHaveLength(1);
      expect(notify).toHaveBeenCalledTimes(2);
    });

    it('un like a un post propio no notifica', async () => {
      const { ana, sid } = await people();
      const own = await createTweet(ana);

      await http()
        .put(`/api/tweets/${own.id}/like`)
        .set('Cookie', sid)
        .expect(200);

      expect(await prisma.notification.count()).toBe(0);
      expect(notify).not.toHaveBeenCalled();
    });

    it('borrar el post borra las notificaciones de sus likes', async () => {
      const { beto, sid } = await people();
      const post = await createTweet(beto);
      await http()
        .put(`/api/tweets/${post.id}/like`)
        .set('Cookie', sid)
        .expect(200);
      const { token } = await createSession(beto);

      await http()
        .delete(`/api/tweets/${post.id}`)
        .set('Cookie', cookie(token))
        .expect(204);

      expect(await prisma.notification.count()).toBe(0);
    });
  });

  describe('respuestas', () => {
    it('responder a otra cuenta le avisa con la respuesta como post', async () => {
      const { ana, beto, sid } = await people();
      const post = await createTweet(beto);

      const res = await http()
        .post('/api/tweets')
        .set('Cookie', sid)
        .send({ content: 'Agreed!', replyToId: post.id })
        .expect(201);

      expect(await notificationsOf(beto)).toEqual([
        { type: 'reply', actorId: ana.id, tweetId: res.body.id },
      ]);
      expect(notify).toHaveBeenCalledWith(beto.id);
    });

    it('responder a un post propio no notifica, y un post nuevo (sin padre) tampoco', async () => {
      const { ana, sid } = await people();
      const own = await createTweet(ana);

      await http()
        .post('/api/tweets')
        .set('Cookie', sid)
        .send({ content: 'Adding context', replyToId: own.id })
        .expect(201);
      await http()
        .post('/api/tweets')
        .set('Cookie', sid)
        .send({ content: 'Hello' })
        .expect(201);

      expect(await prisma.notification.count()).toBe(0);
      expect(notify).not.toHaveBeenCalled();
    });

    it('borrar la respuesta borra su notificación; borrar la raíz, las de toda la conversación', async () => {
      const { beto, sid } = await people();
      const cata = await createUser({ username: 'cata' });
      const root = await createTweet(beto);
      const reply = await http()
        .post('/api/tweets')
        .set('Cookie', sid)
        .send({ content: 'First', replyToId: root.id })
        .expect(201);

      await http()
        .delete(`/api/tweets/${reply.body.id}`)
        .set('Cookie', sid)
        .expect(204);
      expect(await notificationsOf(beto)).toEqual([]);

      // Respuesta de ana a beto y de cata a ana: borrar la raíz se lleva las dos notificaciones.
      const again = await http()
        .post('/api/tweets')
        .set('Cookie', sid)
        .send({ content: 'Second', replyToId: root.id })
        .expect(201);
      const { token: cataToken } = await createSession(cata);
      await http()
        .post('/api/tweets')
        .set('Cookie', cookie(cataToken))
        .send({ content: 'Nested', replyToId: again.body.id })
        .expect(201);
      expect(await prisma.notification.count()).toBe(2);
      const { token: betoToken } = await createSession(beto);

      await http()
        .delete(`/api/tweets/${root.id}`)
        .set('Cookie', cookie(betoToken))
        .expect(204);

      expect(await prisma.notification.count()).toBe(0);
    });

    it('si el padre no existe, no queda ninguna notificación', async () => {
      const { sid } = await people();

      await http()
        .post('/api/tweets')
        .set('Cookie', sid)
        .send({
          content: 'Hello?',
          replyToId: '00000000-0000-4000-8000-000000000000',
        })
        .expect(404);

      expect(await prisma.notification.count()).toBe(0);
      expect(notify).not.toHaveBeenCalled();
    });
  });

  describe('follows', () => {
    it('seguir avisa a la cuenta seguida, una sola vez aunque se repita', async () => {
      const { ana, beto, sid } = await people();

      await http().put('/api/users/beto/follow').set('Cookie', sid).expect(200);
      await http().put('/api/users/beto/follow').set('Cookie', sid).expect(200);

      expect(await notificationsOf(beto)).toEqual([
        { type: 'follow', actorId: ana.id, tweetId: null },
      ]);
      expect(notify).toHaveBeenCalledTimes(1);
      expect(notify).toHaveBeenCalledWith(beto.id);
    });

    it('dejar de seguir borra la notificación', async () => {
      const { beto, sid } = await people();

      await http().put('/api/users/beto/follow').set('Cookie', sid).expect(200);
      await http()
        .delete('/api/users/beto/follow')
        .set('Cookie', sid)
        .expect(200);

      expect(await notificationsOf(beto)).toEqual([]);
    });
  });

  it('la base no admite dos notificaciones del mismo follow (NULLS NOT DISTINCT)', async () => {
    const { ana, beto } = await people();
    const data = {
      type: 'follow' as const,
      actorId: ana.id,
      recipientId: beto.id,
    };
    await prisma.notification.create({ data });

    await expect(prisma.notification.create({ data })).rejects.toMatchObject({
      code: 'P2002',
    });
  });
});
