import { existsSync, mkdtempSync, readdirSync, rmSync } from 'node:fs';
import { tmpdir } from 'node:os';
import { join } from 'node:path';
import request from 'supertest';
import { MAX_IMAGE_BYTES } from '../src/media/image-type.js';
import {
  LocalDiskStorage,
  StorageService,
} from '../src/media/storage.service.js';
import { createSession, createTweet, createUser } from './factories.js';
import { createTestApp, type TestApp } from './helpers/app.js';
import { resetDb, testPrisma } from './helpers/db.js';

const cookie = (token: string) => `sid=${encodeURIComponent(token)}`;

/** PNG real de 1×1 px. */
const PNG = Buffer.from(
  'iVBORw0KGgoAAAANSUhEUgAAAAEAAAABCAQAAAC1HAwCAAAAC0lEQVR42mNkYAAAAAYAAjCB0C8AAAAASUVORK5CYII=',
  'base64',
);
const JPEG = Buffer.from([0xff, 0xd8, 0xff, 0xe0, 0x00, 0x10, 0x4a, 0x46]);
const AVATAR_URL = /^\/api\/media\/([0-9a-f-]{36}\.(png|jpg))$/;

describe('Avatar del perfil', () => {
  let app: TestApp;
  let uploads: string;
  const prisma = testPrisma();
  const http = () => request(app.getHttpServer());
  const files = () => readdirSync(uploads);

  beforeAll(async () => {
    uploads = mkdtempSync(join(tmpdir(), 'pulse-avatars-'));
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

  async function loggedIn(username = 'ana') {
    const user = await createUser({ username });
    const { token } = await createSession(user);
    return { user, sid: cookie(token) };
  }

  const upload = (sid: string, image: Buffer, filename = 'me.png') =>
    http()
      .patch('/api/users/me/avatar')
      .set('Cookie', sid)
      .attach('avatar', image, filename);

  describe('PATCH /api/users/me/avatar', () => {
    it('guarda la imagen y responde el perfil propio con avatarUrl, que se sirve', async () => {
      const { user, sid } = await loggedIn();

      const res = await upload(sid, PNG);

      expect(res.status).toBe(200);
      expect(res.body).toMatchObject({ id: user.id, isMe: true });
      const [, name] = AVATAR_URL.exec(res.body.avatarUrl) ?? [];
      expect(name).toBeDefined();
      expect(files()).toEqual([name]);
      const stored = await prisma.user.findUniqueOrThrow({
        where: { id: user.id },
      });
      expect(stored.avatarPath).toBe(name);

      const media = await http().get(res.body.avatarUrl);
      expect(media.status).toBe(200);
      expect(media.headers['content-type']).toBe('image/png');
    });

    it('reemplazar el avatar borra el archivo anterior', async () => {
      const { sid } = await loggedIn();
      const first = await upload(sid, PNG).expect(200);
      const [, firstName] = AVATAR_URL.exec(first.body.avatarUrl) ?? [];

      const second = await upload(sid, JPEG, 'me.jpg').expect(200);
      const [, secondName] = AVATAR_URL.exec(second.body.avatarUrl) ?? [];

      expect(secondName).toMatch(/\.jpg$/);
      expect(files()).toEqual([secondName]);
      expect(existsSync(join(uploads, firstName!))).toBe(false);
    });

    it('sin archivo responde 400 INVALID_IMAGE', async () => {
      const { sid } = await loggedIn();

      const res = await http()
        .patch('/api/users/me/avatar')
        .set('Cookie', sid)
        .field('other', 'x');

      expect(res.status).toBe(400);
      expect(res.body).toMatchObject({ code: 'INVALID_IMAGE' });
    });

    it('un archivo que no es imagen (aunque diga .png) responde 400 INVALID_IMAGE y no guarda nada', async () => {
      const { user, sid } = await loggedIn();

      const res = await upload(sid, Buffer.from('<svg></svg>'), 'fake.png');

      expect(res.status).toBe(400);
      expect(res.body).toMatchObject({
        statusCode: 400,
        code: 'INVALID_IMAGE',
      });
      expect(files()).toEqual([]);
      const stored = await prisma.user.findUniqueOrThrow({
        where: { id: user.id },
      });
      expect(stored.avatarPath).toBeNull();
    });

    it('una imagen de más de 5 MB responde 400 IMAGE_TOO_LARGE y no guarda nada', async () => {
      const { sid } = await loggedIn();
      const big = Buffer.concat([PNG, Buffer.alloc(MAX_IMAGE_BYTES)]);

      const res = await upload(sid, big);

      expect(res.status).toBe(400);
      expect(res.body).toMatchObject({ code: 'IMAGE_TOO_LARGE' });
      expect(files()).toEqual([]);
    });

    it('un archivo en otro campo que `avatar` responde 400 y no guarda nada', async () => {
      const { sid } = await loggedIn();

      const res = await http()
        .patch('/api/users/me/avatar')
        .set('Cookie', sid)
        .attach('image', PNG, 'me.png');

      expect(res.status).toBe(400);
      expect(files()).toEqual([]);
    });

    it('sin sesión responde 401 y no guarda el archivo', async () => {
      const res = await http()
        .patch('/api/users/me/avatar')
        .attach('avatar', PNG, 'me.png');

      expect(res.status).toBe(401);
      expect(files()).toEqual([]);
    });
  });

  describe('el avatar aparece en todas las respuestas con la cuenta', () => {
    it('perfil, sesión, posts, timeline, búsqueda y listas de seguidores', async () => {
      const { user: ana, sid: anaSid } = await loggedIn('ana');
      const { user: beto, sid: betoSid } = await loggedIn('beto');
      const { body } = await upload(anaSid, PNG).expect(200);
      const avatarUrl: string = body.avatarUrl;
      await createTweet(ana, { content: 'hola' });
      await prisma.follow.create({
        data: { followerId: beto.id, followingId: ana.id },
      });

      const profile = await http().get('/api/users/ana').set('Cookie', betoSid);
      expect(profile.body.avatarUrl).toBe(avatarUrl);

      const me = await http().get('/api/auth/me').set('Cookie', anaSid);
      expect(me.body.avatarUrl).toBe(avatarUrl);

      const timeline = await http().get('/api/timeline').set('Cookie', betoSid);
      expect(timeline.body.items[0].author.avatarUrl).toBe(avatarUrl);

      const posts = await http()
        .get('/api/users/ana/tweets')
        .set('Cookie', betoSid);
      expect(posts.body.items[0].author.avatarUrl).toBe(avatarUrl);

      const search = await http()
        .get('/api/users/search?q=ana')
        .set('Cookie', betoSid);
      expect(search.body.users[0].avatarUrl).toBe(avatarUrl);

      const following = await http()
        .get('/api/users/beto/following')
        .set('Cookie', betoSid);
      expect(following.body.items[0].avatarUrl).toBe(avatarUrl);

      // Quien no subió foto sigue con null (la web muestra las iniciales).
      const followers = await http()
        .get('/api/users/ana/followers')
        .set('Cookie', anaSid);
      expect(followers.body.items[0]).toMatchObject({
        id: beto.id,
        avatarUrl: null,
      });
    });
  });
});
