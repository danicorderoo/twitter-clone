import request from 'supertest';
import {
  PrismaDbStorage,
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
const JPEG = Buffer.from([0xff, 0xd8, 0xff, 0xe0, 0x00, 0x10, 0x4a, 0x46]);

/**
 * Imágenes con `STORAGE_DRIVER=db` (Render, sin disco persistente): el mismo recorrido por HTTP que
 * con disco, verificando que los bytes viven en `stored_files`.
 */
describe('Imágenes guardadas en la base', () => {
  let app: TestApp;
  const prisma = testPrisma();
  const http = () => request(app.getHttpServer());
  const storedNames = async () =>
    (await prisma.storedFile.findMany({ select: { name: true } })).map(
      (file) => file.name,
    );
  const fileName = (url: string) => url.split('/').at(-1) ?? '';

  beforeAll(async () => {
    app = await createTestApp((builder) =>
      builder.overrideProvider(StorageService).useClass(PrismaDbStorage),
    );
  });
  beforeEach(resetDb);
  afterAll(() => app.close());

  async function loggedIn(username = 'ana') {
    const user = await createUser({ username });
    const { token } = await createSession(user);
    return cookie(token);
  }

  it('post con imagen: se guarda en la base, se sirve y se borra con el post', async () => {
    const sid = await loggedIn();

    const created = await http()
      .post('/api/tweets')
      .set('Cookie', sid)
      .attach('image', PNG, 'pixel.png');
    expect(created.status).toBe(201);
    const name = fileName(created.body.imageUrl);
    expect(await storedNames()).toEqual([name]);

    const served = await http().get(created.body.imageUrl).buffer(true);
    expect(served.status).toBe(200);
    expect(served.headers['content-type']).toBe('image/png');
    expect(Buffer.from(served.body)).toEqual(PNG);

    const removed = await http()
      .delete(`/api/tweets/${created.body.id}`)
      .set('Cookie', sid);
    expect(removed.status).toBe(204);
    expect(await storedNames()).toEqual([]);
    expect((await http().get(created.body.imageUrl)).status).toBe(404);
  });

  it('foto de perfil: reemplazarla borra la anterior de la base', async () => {
    const sid = await loggedIn();
    const upload = (image: Buffer, filename: string) =>
      http()
        .patch('/api/users/me/avatar')
        .set('Cookie', sid)
        .attach('avatar', image, filename);

    const first = await upload(PNG, 'me.png');
    expect(first.status).toBe(200);
    const second = await upload(JPEG, 'me.jpg');
    expect(second.status).toBe(200);

    expect(await storedNames()).toEqual([fileName(second.body.avatarUrl)]);
    const served = await http().get(second.body.avatarUrl).buffer(true);
    expect(served.headers['content-type']).toBe('image/jpeg');
    expect(Buffer.from(served.body)).toEqual(JPEG);
  });

  it('una imagen inválida no deja nada en la base', async () => {
    const sid = await loggedIn();

    const res = await http()
      .post('/api/tweets')
      .set('Cookie', sid)
      .attach('image', Buffer.from('not an image'), 'fake.png');

    expect(res.status).toBe(400);
    expect(await storedNames()).toEqual([]);
  });
});
