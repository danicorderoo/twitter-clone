import { existsSync, mkdtempSync, readdirSync, rmSync } from 'node:fs';
import { tmpdir } from 'node:os';
import { join } from 'node:path';
import request from 'supertest';
import { MAX_IMAGE_BYTES } from '../src/media/image-type.js';
import {
  LocalDiskStorage,
  StorageService,
} from '../src/media/storage.service.js';
import { createSession, createUser } from './factories.js';
import { createTestApp, type TestApp } from './helpers/app.js';
import { resetDb, testPrisma } from './helpers/db.js';

const cookie = (token: string) => `sid=${encodeURIComponent(token)}`;

/** PNG real de 1×1 px. */
const PNG = Buffer.from(
  'iVBORw0KGgoAAAANSUhEUgAAAAEAAAABCAQAAAC1HAwCAAAAC0lEQVR42mNkYAAAAAYAAjCB0C8AAAAASUVORK5CYII=',
  'base64',
);
const GIF = Buffer.from('GIF89a\x01\x00\x01\x00\x00\x00\x00;', 'latin1');
const WEBP = Buffer.from(
  'RIFF\x1a\x00\x00\x00WEBPVP8L\x0d\x00\x00\x00',
  'latin1',
);
const JPEG = Buffer.from([0xff, 0xd8, 0xff, 0xe0, 0x00, 0x10, 0x4a, 0x46]);

describe('Imágenes en posts', () => {
  let app: TestApp;
  let uploads: string;
  const prisma = testPrisma();
  const http = () => request(app.getHttpServer());
  const files = () => readdirSync(uploads);

  beforeAll(async () => {
    uploads = mkdtempSync(join(tmpdir(), 'pulse-uploads-'));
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

  function postImage(
    sid: string,
    image: Buffer,
    filename: string,
    content?: string,
  ) {
    const req = http()
      .post('/api/tweets')
      .set('Cookie', sid)
      .attach('image', image, filename);
    return content === undefined ? req : req.field('content', content);
  }

  describe('POST /api/tweets con imagen', () => {
    it('guarda la imagen, responde imageUrl y la sirve con caché larga', async () => {
      const { user, sid } = await loggedIn();

      const res = await postImage(sid, PNG, 'pixel.png', '  Look at this  ');

      expect(res.status).toBe(201);
      expect(res.body).toMatchObject({ content: 'Look at this', isMine: true });
      expect(res.body.imageUrl).toMatch(/^\/api\/media\/[0-9a-f-]{36}\.png$/);
      const stored = await prisma.tweet.findUniqueOrThrow({
        where: { id: res.body.id },
      });
      expect(`/api/media/${stored.imagePath}`).toBe(res.body.imageUrl);
      expect(files()).toEqual([stored.imagePath]);
      expect(
        (await prisma.user.findUniqueOrThrow({ where: { id: user.id } }))
          .tweetCount,
      ).toBe(1);

      const media = await http().get(res.body.imageUrl).buffer(true);
      expect(media.status).toBe(200);
      expect(media.headers['content-type']).toBe('image/png');
      expect(media.headers['cache-control']).toBe(
        'public, max-age=31536000, immutable',
      );
      expect(Buffer.compare(media.body as Buffer, PNG)).toBe(0);
    });

    it.each([
      ['JPEG', JPEG, 'photo.jpeg', 'jpg'],
      ['GIF', GIF, 'anim.gif', 'gif'],
      ['WebP', WEBP, 'pic.webp', 'webp'],
    ])(
      'acepta %s y nombra el archivo por su tipo real',
      async (_, data, name, ext) => {
        const { sid } = await loggedIn();

        const res = await postImage(sid, data, name, 'x');

        expect(res.status).toBe(201);
        expect(res.body.imageUrl).toMatch(new RegExp(`\\.${ext}$`));
      },
    );

    it('el tipo se decide por los bytes, no por el nombre del archivo', async () => {
      const { sid } = await loggedIn();

      const res = await postImage(sid, PNG, 'disguised.gif');

      expect(res.status).toBe(201);
      expect(res.body.imageUrl).toMatch(/\.png$/);
    });

    it('con imagen, el texto puede faltar o venir vacío', async () => {
      const { sid } = await loggedIn();

      const noText = await postImage(sid, PNG, 'a.png');
      const blank = await postImage(sid, PNG, 'b.png', '   ');

      expect(noText.status).toBe(201);
      expect(noText.body.content).toBe('');
      expect(blank.status).toBe(201);
      expect(blank.body.content).toBe('');
    });

    it('sin imagen ni texto responde 400 VALIDATION_ERROR (también en multipart)', async () => {
      const { sid } = await loggedIn();

      const json = await http()
        .post('/api/tweets')
        .set('Cookie', sid)
        .send({ content: '  ' });
      const form = await http()
        .post('/api/tweets')
        .set('Cookie', sid)
        .field('content', '');

      for (const res of [json, form]) {
        expect(res.status).toBe(400);
        expect(res.body).toMatchObject({
          code: 'VALIDATION_ERROR',
          fields: { content: ['content should not be empty'] },
        });
      }
      expect(await prisma.tweet.count()).toBe(0);
    });

    it('un archivo que no es imagen (aunque diga .png) responde 400 INVALID_IMAGE sin crear nada', async () => {
      const { user, sid } = await loggedIn();

      const res = await postImage(
        sid,
        Buffer.from('<svg onload="alert(1)"></svg>'),
        'evil.png',
        'hi',
      );

      expect(res.status).toBe(400);
      expect(res.body).toEqual({
        statusCode: 400,
        code: 'INVALID_IMAGE',
        message: 'La imagen tiene que ser JPEG, PNG, GIF o WebP',
      });
      expect(await prisma.tweet.count()).toBe(0);
      expect(files()).toEqual([]);
      expect(
        (await prisma.user.findUniqueOrThrow({ where: { id: user.id } }))
          .tweetCount,
      ).toBe(0);
    });

    it('una imagen de más de 5 MB responde 400 IMAGE_TOO_LARGE sin crear nada', async () => {
      const { sid } = await loggedIn();
      const big = Buffer.concat([PNG, Buffer.alloc(MAX_IMAGE_BYTES)]);

      const res = await postImage(sid, big, 'big.png', 'hi');

      expect(res.status).toBe(400);
      expect(res.body.code).toBe('IMAGE_TOO_LARGE');
      expect(await prisma.tweet.count()).toBe(0);
      expect(files()).toEqual([]);
    });

    it('una imagen de exactamente 5 MB se acepta', async () => {
      const { sid } = await loggedIn();
      const limit = Buffer.concat([
        PNG,
        Buffer.alloc(MAX_IMAGE_BYTES - PNG.length),
      ]);

      const res = await postImage(sid, limit, 'limit.png');

      expect(res.status).toBe(201);
    });

    it('un texto de más de 280 caracteres con imagen responde 400 y no deja el archivo', async () => {
      const { sid } = await loggedIn();

      const res = await postImage(sid, PNG, 'a.png', 'x'.repeat(281));

      expect(res.status).toBe(400);
      expect(res.body.code).toBe('VALIDATION_ERROR');
      expect(files()).toEqual([]);
    });

    it('sin sesión responde 401 y no guarda el archivo', async () => {
      const res = await http()
        .post('/api/tweets')
        .attach('image', PNG, 'a.png');

      expect(res.status).toBe(401);
      expect(files()).toEqual([]);
    });
  });

  describe('DELETE /api/tweets/:id', () => {
    it('borra también el archivo de la imagen', async () => {
      const { sid } = await loggedIn();
      const created = await postImage(sid, PNG, 'a.png', 'bye');
      const [file] = files();

      const res = await http()
        .delete(`/api/tweets/${created.body.id}`)
        .set('Cookie', sid);

      expect(res.status).toBe(204);
      expect(existsSync(join(uploads, file!))).toBe(false);
      expect((await http().get(created.body.imageUrl)).status).toBe(404);
    });

    it('si el borrado no es del autor, el archivo queda', async () => {
      const { sid } = await loggedIn('ana');
      const other = await loggedIn('beto');
      const created = await postImage(sid, PNG, 'a.png');

      const res = await http()
        .delete(`/api/tweets/${created.body.id}`)
        .set('Cookie', other.sid);

      expect(res.status).toBe(403);
      expect(files()).toHaveLength(1);
    });
  });

  describe('GET /api/media/:file', () => {
    it('es pública: se ve sin sesión', async () => {
      const { sid } = await loggedIn();
      const created = await postImage(sid, PNG, 'a.png');

      const res = await http().get(created.body.imageUrl);

      expect(res.status).toBe(200);
    });

    it.each([
      [
        'un nombre válido que no existe',
        '/api/media/0b8f2a52-6f1e-4c3a-9b1d-2f6e8a1c4d5e.png',
      ],
      ['path traversal codificado', '/api/media/..%2F..%2Fpackage.json'],
      [
        'path traversal con barra invertida',
        '/api/media/..%5C..%5Cpackage.json',
      ],
      [
        'una extensión no permitida',
        '/api/media/0b8f2a52-6f1e-4c3a-9b1d-2f6e8a1c4d5e.svg',
      ],
    ])('responde 404 MEDIA_NOT_FOUND con %s', async (_, url) => {
      const res = await http().get(url);

      expect(res.status).toBe(404);
      expect(res.body.code).toBe('MEDIA_NOT_FOUND');
    });

    it('el timeline incluye imageUrl (null si el post no tiene imagen)', async () => {
      const { sid } = await loggedIn();
      await http()
        .post('/api/tweets')
        .set('Cookie', sid)
        .send({ content: 'text only' });
      await postImage(sid, PNG, 'a.png', 'with image');

      const res = await http().get('/api/timeline').set('Cookie', sid);

      expect(
        res.body.items.map(
          (t: { content: string; imageUrl: string | null }) => [
            t.content,
            t.imageUrl === null ? null : 'url',
          ],
        ),
      ).toEqual([
        ['with image', 'url'],
        ['text only', null],
      ]);
    });
  });
});
