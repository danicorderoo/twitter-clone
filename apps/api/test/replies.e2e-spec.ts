import { mkdtempSync, readdirSync, rmSync } from 'node:fs';
import { tmpdir } from 'node:os';
import { join } from 'node:path';
import request from 'supertest';
import {
  LocalDiskStorage,
  StorageService,
} from '../src/media/storage.service.js';
import {
  createFollow,
  createSession,
  createTweet,
  createUser,
} from './factories.js';
import { createTestApp, type TestApp } from './helpers/app.js';
import { resetDb, testPrisma } from './helpers/db.js';

const cookie = (token: string) => `sid=${encodeURIComponent(token)}`;
const MISSING = '00000000-0000-4000-8000-000000000000';
/** PNG real de 1×1 px. */
const PNG = Buffer.from(
  'iVBORw0KGgoAAAANSUhEUgAAAAEAAAABCAQAAAC1HAwCAAAAC0lEQVR42mNkYAAAAAYAAjCB0C8AAAAASUVORK5CYII=',
  'base64',
);

describe('Respuestas: crear y borrar', () => {
  let app: TestApp;
  let uploads: string;
  const prisma = testPrisma();
  const http = () => request(app.getHttpServer());
  const files = () => readdirSync(uploads);

  beforeAll(async () => {
    uploads = mkdtempSync(join(tmpdir(), 'pulse-replies-'));
    app = await createTestApp((builder) =>
      builder
        .overrideProvider(StorageService)
        .useValue(new LocalDiskStorage(uploads)),
    );
  });
  beforeEach(async () => {
    await resetDb();
    for (const file of files()) rmSync(join(uploads, file));
  });
  afterAll(async () => {
    await app.close();
    rmSync(uploads, { recursive: true, force: true });
  });

  async function loggedIn(username: string) {
    const user = await createUser({ username });
    const { token } = await createSession(user);
    return { user, sid: cookie(token) };
  }

  const reply = (sid: string, replyToId: string, content = 'Agreed.') =>
    http().post('/api/tweets').set('Cookie', sid).send({ content, replyToId });
  const replyCount = async (id: string) =>
    (await prisma.tweet.findUniqueOrThrow({ where: { id } })).replyCount;
  const tweetCount = async (id: string) =>
    (await prisma.user.findUniqueOrThrow({ where: { id } })).tweetCount;

  describe('POST /api/tweets con replyToId', () => {
    it('crea la respuesta, suma replyCount al padre y la devuelve con replyTo', async () => {
      const ana = await loggedIn('ana');
      const beto = await loggedIn('beto');
      const post = await createTweet(ana.user);

      const res = await reply(beto.sid, post.id);

      expect(res.status).toBe(201);
      expect(res.body).toMatchObject({
        content: 'Agreed.',
        replyCount: 0,
        replyTo: { id: post.id, username: 'ana' },
        isMine: true,
      });
      expect(await replyCount(post.id)).toBe(1);
      expect(await tweetCount(beto.user.id)).toBe(1);
      const saved = await prisma.tweet.findUniqueOrThrow({
        where: { id: res.body.id },
      });
      expect(saved.replyToId).toBe(post.id);
    });

    it('se puede responder a una respuesta, con imagen y por multipart', async () => {
      const ana = await loggedIn('ana');
      const post = await createTweet(ana.user);
      const first = await createTweet(ana.user, { replyTo: post });

      const res = await http()
        .post('/api/tweets')
        .set('Cookie', ana.sid)
        .field('replyToId', first.id)
        .attach('image', PNG, 'pixel.png');

      expect(res.status).toBe(201);
      expect(res.body.replyTo).toEqual({ id: first.id, username: 'ana' });
      expect(res.body.imageUrl).toMatch(/^\/api\/media\//);
      expect(await replyCount(first.id)).toBe(1);
      expect(await replyCount(post.id)).toBe(1);
    });

    it('si el padre no existe responde 404 TWEET_NOT_FOUND y no crea nada (ni deja la imagen)', async () => {
      const ana = await loggedIn('ana');

      const res = await http()
        .post('/api/tweets')
        .set('Cookie', ana.sid)
        .field('replyToId', MISSING)
        .field('content', 'Into the void')
        .attach('image', PNG, 'pixel.png');

      expect(res.status).toBe(404);
      expect(res.body).toMatchObject({
        statusCode: 404,
        code: 'TWEET_NOT_FOUND',
      });
      expect(await prisma.tweet.count()).toBe(0);
      expect(await tweetCount(ana.user.id)).toBe(0);
      expect(files()).toEqual([]);
    });

    it('si replyToId no es un uuid responde 400 VALIDATION_ERROR', async () => {
      const ana = await loggedIn('ana');

      const res = await reply(ana.sid, 'not-a-uuid');

      expect(res.status).toBe(400);
      expect(res.body).toMatchObject({ code: 'VALIDATION_ERROR' });
      expect(res.body.fields).toHaveProperty('replyToId');
    });

    it('un post raíz se devuelve con replyTo null y replyCount', async () => {
      const ana = await loggedIn('ana');

      const res = await http()
        .post('/api/tweets')
        .set('Cookie', ana.sid)
        .send({ content: 'Root' });

      expect(res.body).toMatchObject({ replyTo: null, replyCount: 0 });
    });
  });

  describe('DELETE /api/tweets/:id en una conversación', () => {
    it('borrar una respuesta resta replyCount al padre y tweetCount a su autora', async () => {
      const ana = await loggedIn('ana');
      const beto = await loggedIn('beto');
      const post = await createTweet(ana.user);
      const answer = await createTweet(beto.user, { replyTo: post });

      const res = await http()
        .delete(`/api/tweets/${answer.id}`)
        .set('Cookie', beto.sid);

      expect(res.status).toBe(204);
      expect(await replyCount(post.id)).toBe(0);
      expect(await tweetCount(beto.user.id)).toBe(0);
      expect(await tweetCount(ana.user.id)).toBe(1);
    });

    it('borrar un post borra su conversación entera, con las imágenes y los tweetCount de cada autora', async () => {
      const ana = await loggedIn('ana');
      const beto = await loggedIn('beto');
      const cata = await createUser({ username: 'cata' });
      const root = await http()
        .post('/api/tweets')
        .set('Cookie', ana.sid)
        .field('content', 'Root')
        .attach('image', PNG, 'pixel.png');
      const level1 = await http()
        .post('/api/tweets')
        .set('Cookie', beto.sid)
        .field('replyToId', root.body.id)
        .attach('image', PNG, 'pixel.png');
      const level2 = await createTweet(cata, {
        replyTo: await prisma.tweet.findUniqueOrThrow({
          where: { id: level1.body.id },
        }),
      });
      await createTweet(beto.user, { replyTo: level2 });
      const other = await createTweet(beto.user);
      expect(files()).toHaveLength(2);

      const res = await http()
        .delete(`/api/tweets/${root.body.id}`)
        .set('Cookie', ana.sid);

      expect(res.status).toBe(204);
      expect(await prisma.tweet.findMany({ select: { id: true } })).toEqual([
        { id: other.id },
      ]);
      expect(files()).toEqual([]);
      expect(await tweetCount(ana.user.id)).toBe(0);
      expect(await tweetCount(beto.user.id)).toBe(1);
      expect(await tweetCount(cata.id)).toBe(0);
    });

    it('la autora de una respuesta no puede borrar el post al que respondió', async () => {
      const ana = await loggedIn('ana');
      const beto = await loggedIn('beto');
      const post = await createTweet(ana.user);
      await createTweet(beto.user, { replyTo: post });

      const res = await http()
        .delete(`/api/tweets/${post.id}`)
        .set('Cookie', beto.sid);

      expect(res.status).toBe(403);
      expect(await prisma.tweet.count()).toBe(2);
    });
  });

  describe('Feeds sin respuestas', () => {
    it('"Following", "For you", el perfil y los virales muestran solo posts raíz', async () => {
      const ana = await loggedIn('ana');
      const beto = await createUser({ username: 'beto' });
      await createFollow(ana.user, beto);
      const root = await createTweet(beto);
      const answer = await createTweet(beto, { replyTo: root });
      await prisma.like.createMany({
        data: [
          { userId: ana.user.id, tweetId: answer.id },
          { userId: beto.id, tweetId: answer.id },
        ],
      });
      await prisma.tweet.update({
        where: { id: answer.id },
        data: { likeCount: 2 },
      });

      const ids = async (path: string) =>
        (await http().get(path).set('Cookie', ana.sid)).body.items.map(
          (item: { id: string }) => item.id,
        );

      expect(await ids('/api/timeline')).toEqual([root.id]);
      expect(await ids('/api/feed/for-you')).toEqual([root.id]);
      expect(await ids('/api/users/beto/tweets')).toEqual([root.id]);
      expect(await ids('/api/tweets/trending')).toEqual([]);
      // El perfil sigue contando las respuestas: son posts de la cuenta.
      const profile = await http()
        .get('/api/users/beto')
        .set('Cookie', ana.sid);
      expect(profile.body.tweetCount).toBe(2);
    });

    it('cada post de los feeds trae su replyCount', async () => {
      const ana = await loggedIn('ana');
      const root = await createTweet(ana.user);
      await createTweet(ana.user, { replyTo: root });
      await createTweet(ana.user, { replyTo: root });

      const res = await http().get('/api/timeline').set('Cookie', ana.sid);

      expect(res.body.items).toEqual([
        expect.objectContaining({ id: root.id, replyCount: 2, replyTo: null }),
      ]);
    });
  });
});
