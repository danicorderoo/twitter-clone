import request from 'supertest';
import { createFollow, createSession, createUser } from './factories.js';
import { createTestApp, type TestApp } from './helpers/app.js';
import { resetDb } from './helpers/db.js';

const cookie = (token: string) => `sid=${encodeURIComponent(token)}`;

interface Suggestion {
  id: string;
  username: string;
  followedByMe: boolean;
  isMe: boolean;
}

describe('GET /api/users/suggestions', () => {
  let app: TestApp;
  const http = () => request(app.getHttpServer());

  beforeAll(async () => {
    app = await createTestApp();
  });
  beforeEach(resetDb);
  afterAll(async () => {
    await app.close();
  });

  const suggestions = (sid: string, query = '') =>
    http().get(`/api/users/suggestions${query}`).set('Cookie', sid);
  const usernames = (body: { users: Suggestion[] }) =>
    body.users.map((u) => u.username);

  /**
   * me sigue a `seguida` (la más popular: queda afuera). Seguidores de las demás:
   * `popular` 2, `media` 1, `zeta` y `alfa` 0 (empatan: va primero `alfa`).
   * `fan1` y `fan2` son las cuentas que dan esos follows (0 seguidores).
   */
  async function setup() {
    const me = await createUser({ username: 'me_user' });
    const [seguida, popular, media, , , fan1, fan2] = await Promise.all(
      ['seguida', 'popular', 'media', 'zeta', 'alfa', 'fan1', 'fan2'].map(
        (username) => createUser({ username }),
      ),
    );
    await createFollow(me, seguida!);
    await createFollow(fan1!, seguida!);
    await createFollow(fan2!, seguida!);
    await createFollow(fan1!, popular!);
    await createFollow(fan2!, popular!);
    await createFollow(fan1!, media!);
    const { token } = await createSession(me);
    return { me, sid: cookie(token) };
  }

  it('por defecto 3: ni la propia ni las seguidas, por seguidores y luego username', async () => {
    const { sid } = await setup();

    const res = await suggestions(sid);

    expect(res.status).toBe(200);
    expect(usernames(res.body)).toEqual(['popular', 'media', 'alfa']);
    for (const user of res.body.users) {
      expect(user).toMatchObject({ followedByMe: false, isMe: false });
      // Mismo formato que la búsqueda y las listas; nada de email ni hash.
      expect(Object.keys(user).sort()).toEqual(
        [
          'avatarUrl',
          'bio',
          'displayName',
          'followedByMe',
          'id',
          'isMe',
          'username',
        ].sort(),
      );
    }
  });

  it('limit devuelve más candidatas, en el mismo orden', async () => {
    const { sid } = await setup();

    const res = await suggestions(sid, '?limit=10');

    expect(res.status).toBe(200);
    expect(usernames(res.body)).toEqual([
      'popular',
      'media',
      'alfa',
      'fan1',
      'fan2',
      'zeta',
    ]);
    expect(usernames(res.body)).not.toContain('seguida');
    expect(usernames(res.body)).not.toContain('me_user');
  });

  it('nunca devuelve más de 10', async () => {
    const me = await createUser({ username: 'me_user' });
    for (let n = 0; n < 12; n += 1) await createUser({ username: `user${n}` });
    const { token } = await createSession(me);

    const res = await suggestions(cookie(token), '?limit=10');

    expect(res.body.users).toHaveLength(10);
  });

  it('si ya sigue a todas, responde una lista vacía', async () => {
    const me = await createUser({ username: 'me_user' });
    await createFollow(me, await createUser({ username: 'unica' }));
    const { token } = await createSession(me);

    const res = await suggestions(cookie(token));

    expect(res.status).toBe(200);
    expect(res.body).toEqual({ users: [] });
  });

  it.each(['0', '11', 'abc', '2.5', ''])(
    'limit=%j responde 400 VALIDATION_ERROR',
    async (limit) => {
      const { sid } = await setup();

      const res = await suggestions(sid, `?limit=${limit}`);

      expect(res.status).toBe(400);
      expect(res.body).toMatchObject({ code: 'VALIDATION_ERROR' });
    },
  );

  it('sin sesión responde 401', async () => {
    const res = await http().get('/api/users/suggestions');

    expect(res.status).toBe(401);
  });
});
