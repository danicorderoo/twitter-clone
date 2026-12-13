import request from 'supertest';
import {
  createFollow,
  createSession,
  createTweet,
  createUser,
} from './factories.js';
import { createTestApp, type TestApp } from './helpers/app.js';
import { resetDb } from './helpers/db.js';

const cookie = (token: string) => `sid=${encodeURIComponent(token)}`;

interface ProfileJson {
  id: string;
  username: string;
  displayName: string;
  bio: string;
  createdAt: string;
  followerCount: number;
  followingCount: number;
  tweetCount: number;
  isMe: boolean;
  followedByMe: boolean;
  avatarUrl: string | null;
}

describe('Perfil público', () => {
  let app: TestApp;
  const http = () => request(app.getHttpServer());

  beforeAll(async () => {
    app = await createTestApp();
  });
  beforeEach(resetDb);
  afterAll(async () => {
    await app.close();
  });

  async function setup() {
    const ana = await createUser({
      username: 'ana',
      displayName: 'Ana Bello',
      bio: 'Construyendo Pulse.',
    });
    const beto = await createUser({ username: 'beto' });
    const carla = await createUser({ username: 'carla' });
    await createTweet(beto);
    await createTweet(beto);
    await createTweet(ana);
    await createFollow(beto, ana);
    await createFollow(carla, ana);
    const { token } = await createSession(ana);
    return { ana, beto, sid: cookie(token) };
  }

  it('responde el perfil con contadores, isMe y followedByMe', async () => {
    const { beto, sid } = await setup();

    const res = await http().get('/api/users/beto').set('Cookie', sid);

    expect(res.status).toBe(200);
    expect(res.body).toEqual({
      id: beto.id,
      username: 'beto',
      displayName: beto.displayName,
      bio: '',
      createdAt: beto.createdAt.toISOString(),
      followerCount: 0,
      followingCount: 1,
      tweetCount: 2,
      isMe: false,
      followedByMe: false,
      avatarUrl: null,
    } satisfies ProfileJson);
    // Nada de email ni hash de contraseña en la respuesta.
    expect(Object.keys(res.body).sort()).toEqual(
      [
        'avatarUrl',
        'bio',
        'createdAt',
        'displayName',
        'followedByMe',
        'followerCount',
        'followingCount',
        'id',
        'isMe',
        'tweetCount',
        'username',
      ].sort(),
    );
  });

  it('el propio perfil tiene isMe true y followedByMe false', async () => {
    const { ana, sid } = await setup();

    const res = await http().get('/api/users/ana').set('Cookie', sid);

    expect(res.status).toBe(200);
    expect(res.body).toMatchObject({
      id: ana.id,
      followerCount: 2,
      followingCount: 0,
      tweetCount: 1,
      isMe: true,
      followedByMe: false,
    });
  });

  it('refleja followedByMe cuando sigo a la cuenta consultada', async () => {
    const { ana, beto, sid } = await setup();
    await createFollow(ana, beto);

    const res = await http().get('/api/users/beto').set('Cookie', sid);

    expect(res.status).toBe(200);
    expect(res.body).toMatchObject({ followedByMe: true, followerCount: 1 });
  });

  it('resuelve el username sin distinguir mayúsculas', async () => {
    const { beto, sid } = await setup();

    const res = await http().get('/api/users/BETO').set('Cookie', sid);

    expect(res.status).toBe(200);
    expect(res.body.id).toBe(beto.id);
    expect(res.body.username).toBe('beto');
  });

  it('con un usuario inexistente responde 404 USER_NOT_FOUND', async () => {
    const { sid } = await setup();

    const res = await http().get('/api/users/nadie').set('Cookie', sid);

    expect(res.status).toBe(404);
    expect(res.body).toMatchObject({
      statusCode: 404,
      code: 'USER_NOT_FOUND',
    });
  });

  it('sin sesión responde 401', async () => {
    await createUser({ username: 'beto' });

    const res = await http().get('/api/users/beto');

    expect(res.status).toBe(401);
  });
});
