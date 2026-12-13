import request from 'supertest';
import { createFollow, createSession, createUser } from './factories.js';
import { createTestApp, type TestApp } from './helpers/app.js';
import { resetDb } from './helpers/db.js';

const cookie = (token: string) => `sid=${encodeURIComponent(token)}`;

interface SearchResultUser {
  id: string;
  username: string;
  displayName: string;
  bio: string;
  followedByMe: boolean;
  isMe: boolean;
}

interface SearchBody {
  users: SearchResultUser[];
  nextCursor?: string;
}

describe('GET /api/users/search', () => {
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
    // Viewer que hace las búsquedas
    const viewer = await createUser({
      username: 'viewer',
      displayName: 'Viewer',
    });
    // Usuarios que aparecerán en resultados
    const ana = await createUser({ username: 'ana', displayName: 'Ana Bello' });
    const anapau = await createUser({
      username: 'anapau',
      displayName: 'Ana Paula',
    });
    const pablo = await createUser({
      username: 'pablo',
      displayName: 'Pablo García',
    });
    const jose = await createUser({
      username: 'jose',
      displayName: 'José Rodríguez',
    });
    // Viewer sigue a ana
    await createFollow(viewer, ana);
    const { token } = await createSession(viewer);
    return { viewer, ana, anapau, pablo, jose, sid: cookie(token) };
  }

  it('encuentra usuarios cuyo username contiene el término (coincidencia parcial)', async () => {
    const { ana, anapau, sid } = await setup();

    const res = await http().get('/api/users/search?q=ana').set('Cookie', sid);

    expect(res.status).toBe(200);
    const body: SearchBody = res.body;
    const usernames = body.users.map((u) => u.username);
    expect(usernames).toContain(ana.username);
    expect(usernames).toContain(anapau.username);
  });

  it('encuentra usuarios cuyo displayName contiene el término', async () => {
    const { pablo, sid } = await setup();

    const res = await http().get('/api/users/search?q=garc').set('Cookie', sid);

    expect(res.status).toBe(200);
    const body: SearchBody = res.body;
    const usernames = body.users.map((u) => u.username);
    expect(usernames).toContain(pablo.username);
  });

  it('es insensible a mayúsculas: "ANA" encuentra a "ana"', async () => {
    const { ana, sid } = await setup();

    const res = await http().get('/api/users/search?q=ANA').set('Cookie', sid);

    expect(res.status).toBe(200);
    const body: SearchBody = res.body;
    expect(body.users.map((u) => u.id)).toContain(ana.id);
  });

  it('es insensible a acentos: "jose" encuentra a un usuario con displayName "José"', async () => {
    const { jose, sid } = await setup();

    const res = await http().get('/api/users/search?q=jose').set('Cookie', sid);

    expect(res.status).toBe(200);
    const body: SearchBody = res.body;
    expect(body.users.map((u) => u.id)).toContain(jose.id);
  });

  it('ordena prefijos de username primero (req 4.2)', async () => {
    const { sid } = await setup();
    // "ana" es prefijo del username "ana" y "anapau";
    // displayName "Ana Bello" / "Ana Paula" también contienen "ana".
    // Los que empiezan por prefijo deben aparecer antes.

    const res = await http().get('/api/users/search?q=ana').set('Cookie', sid);

    expect(res.status).toBe(200);
    const body: SearchBody = res.body;
    const prefixes = body.users.filter((u) => u.username.startsWith('ana'));
    const rest = body.users.filter((u) => !u.username.startsWith('ana'));
    // Si hay no-prefijos, deben aparecer después de los prefijos
    if (rest.length > 0 && prefixes.length > 0) {
      const lastPrefixIdx = Math.max(
        ...prefixes.map((p) => body.users.findIndex((u) => u.id === p.id)),
      );
      const firstRestIdx = Math.min(
        ...rest.map((r) => body.users.findIndex((u) => u.id === r.id)),
      );
      expect(lastPrefixIdx).toBeLessThan(firstRestIdx);
    }
  });

  it('incluye followedByMe = true para usuarios seguidos (req 4.4)', async () => {
    const { ana, sid } = await setup();

    const res = await http().get('/api/users/search?q=ana').set('Cookie', sid);

    expect(res.status).toBe(200);
    const body: SearchBody = res.body;
    const anaResult = body.users.find((u) => u.id === ana.id);
    expect(anaResult).toBeDefined();
    expect(anaResult!.followedByMe).toBe(true);
  });

  it('incluye followedByMe = false para usuarios no seguidos (req 4.4)', async () => {
    const { anapau, sid } = await setup();

    const res = await http()
      .get('/api/users/search?q=anapau')
      .set('Cookie', sid);

    expect(res.status).toBe(200);
    const body: SearchBody = res.body;
    const result = body.users.find((u) => u.id === anapau.id);
    expect(result).toBeDefined();
    expect(result!.followedByMe).toBe(false);
  });

  it('q vacío responde 400 VALIDATION_ERROR (req 4.3)', async () => {
    const { sid } = await setup();

    const res = await http().get('/api/users/search?q=').set('Cookie', sid);

    expect(res.status).toBe(400);
    expect(res.body).toMatchObject({
      statusCode: 400,
      code: 'VALIDATION_ERROR',
    });
  });

  it('q de solo espacios responde 400 VALIDATION_ERROR (req 4.3)', async () => {
    const { sid } = await setup();

    const res = await http().get('/api/users/search?q=   ').set('Cookie', sid);

    expect(res.status).toBe(400);
    expect(res.body).toMatchObject({
      statusCode: 400,
      code: 'VALIDATION_ERROR',
    });
  });

  it('q ausente responde 400 VALIDATION_ERROR', async () => {
    const { sid } = await setup();

    const res = await http().get('/api/users/search').set('Cookie', sid);

    expect(res.status).toBe(400);
    expect(res.body).toMatchObject({
      statusCode: 400,
      code: 'VALIDATION_ERROR',
    });
  });

  it('cursor inválido responde 400 INVALID_CURSOR', async () => {
    const { sid } = await setup();

    const res = await http()
      .get('/api/users/search?q=ana&cursor=!!notvalid!!')
      .set('Cookie', sid);

    expect(res.status).toBe(400);
    expect(res.body).toMatchObject({ statusCode: 400, code: 'INVALID_CURSOR' });
  });

  it('sin sesión responde 401', async () => {
    await createUser({ username: 'ana' });

    const res = await http().get('/api/users/search?q=ana');

    expect(res.status).toBe(401);
  });

  it('no devuelve resultados cuando ningún usuario coincide', async () => {
    const { sid } = await setup();

    const res = await http()
      .get('/api/users/search?q=xyznomatch')
      .set('Cookie', sid);

    expect(res.status).toBe(200);
    expect(res.body).toMatchObject({ users: [] });
  });

  it('la respuesta incluye los campos esperados en cada resultado', async () => {
    const { ana, sid } = await setup();

    const res = await http().get('/api/users/search?q=ana').set('Cookie', sid);

    expect(res.status).toBe(200);
    const body: SearchBody = res.body;
    const anaResult = body.users.find((u) => u.id === ana.id);
    expect(anaResult).toBeDefined();
    expect(Object.keys(anaResult!).sort()).toEqual(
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
  });

  it('paginación: nextCursor presente cuando hay más resultados', async () => {
    // Crear 25 usuarios que coincidan con "user"
    const { token } = await createSession(
      await createUser({ username: 'searcher', displayName: 'Searcher' }),
    );
    const sid = cookie(token);
    for (let i = 0; i < 25; i++) {
      await createUser({
        username: `user${String(i).padStart(3, '0')}`,
        displayName: `User ${i}`,
      });
    }

    const res = await http().get('/api/users/search?q=user').set('Cookie', sid);

    expect(res.status).toBe(200);
    const body: SearchBody = res.body;
    // 20 resultados + nextCursor (hay 26 total incluyendo al searcher)
    expect(body.users.length).toBe(20);
    expect(body.nextCursor).toBeDefined();
  });

  it('paginación: segunda página con cursor trae el resto sin duplicados', async () => {
    const { token } = await createSession(
      await createUser({ username: 'searcher2', displayName: 'Searcher2' }),
    );
    const sid = cookie(token);
    for (let i = 0; i < 25; i++) {
      await createUser({
        username: `page${String(i).padStart(3, '0')}`,
        displayName: `Page ${i}`,
      });
    }

    const page1 = await http()
      .get('/api/users/search?q=page')
      .set('Cookie', sid);
    expect(page1.status).toBe(200);
    const body1: SearchBody = page1.body;
    expect(body1.users.length).toBe(20);
    expect(body1.nextCursor).toBeDefined();

    const page2 = await http()
      .get(`/api/users/search?q=page&cursor=${body1.nextCursor}`)
      .set('Cookie', sid);
    expect(page2.status).toBe(200);
    const body2: SearchBody = page2.body;
    expect(body2.users.length).toBe(5);
    expect(body2.nextCursor).toBeUndefined();

    // Sin duplicados entre las dos páginas
    const ids1 = new Set(body1.users.map((u) => u.id));
    const ids2 = body2.users.map((u) => u.id);
    for (const id of ids2) {
      expect(ids1.has(id)).toBe(false);
    }
  });

  /** Recorre todas las páginas de una búsqueda y devuelve los usernames en orden. */
  async function searchAll(q: string, sid: string): Promise<string[]> {
    const seen: string[] = [];
    let cursor: string | undefined;
    do {
      const res = await http()
        .get('/api/users/search')
        .query({ q, ...(cursor && { cursor }) })
        .set('Cookie', sid);
      expect(res.status).toBe(200);
      const body: SearchBody = res.body;
      seen.push(...body.users.map((u) => u.username));
      cursor = body.nextCursor;
    } while (cursor);
    return seen;
  }

  it('paginación: al pasar de los prefijos al resto no saltea cuentas con username menor', async () => {
    const { token } = await createSession(
      await createUser({ username: 'zz_viewer' }),
    );
    for (let i = 0; i < 21; i++) {
      await createUser({ username: `ana${String(i).padStart(2, '0')}` });
    }
    for (const username of ['aaana', '_ana', 'banana'])
      await createUser({ username });

    const seen = await searchAll('ana', cookie(token));

    expect(seen).toHaveLength(24);
    expect(new Set(seen).size).toBe(24);
    // Los 21 prefijos primero (por username), después el resto (por username).
    expect(seen.slice(0, 21).every((u) => u.startsWith('ana'))).toBe(true);
    expect(seen.slice(21)).toEqual(['_ana', 'aaana', 'banana']);
  });

  it('% y _ se buscan literalmente, no como comodines', async () => {
    const { token } = await createSession(
      await createUser({ username: 'viewer' }),
    );
    await createUser({ username: 'a_b', displayName: 'Con guion' });
    await createUser({ username: 'ab', displayName: '100% dev' });
    await createUser({ username: 'beto', displayName: 'Beto' });

    expect(await searchAll('_', cookie(token))).toEqual(['a_b']);
    expect(await searchAll('%', cookie(token))).toEqual(['ab']);
    expect(await searchAll('a_', cookie(token))).toEqual(['a_b']);
  });

  it('marca isMe en la cuenta propia y trae la bio', async () => {
    const viewer = await createUser({ username: 'ana', bio: 'hola' });
    const { token } = await createSession(viewer);

    const res = await http()
      .get('/api/users/search?q=ana')
      .set('Cookie', cookie(token));

    expect(res.body.users).toEqual([
      expect.objectContaining({
        username: 'ana',
        bio: 'hola',
        isMe: true,
        followedByMe: false,
      }),
    ]);
  });

  it.each([
    ['base64url que no es JSON', Buffer.from('ana').toString('base64url')],
    [
      'par con username inválido',
      Buffer.from(JSON.stringify([true, 'NO VALE'])).toString('base64url'),
    ],
    [
      'par sin booleano',
      Buffer.from(JSON.stringify(['si', 'ana'])).toString('base64url'),
    ],
  ])(
    'cursor bien codificado pero inválido (%s) responde 400 INVALID_CURSOR',
    async (_caso, cursor) => {
      const { sid } = await setup();

      const res = await http()
        .get('/api/users/search')
        .query({ q: 'ana', cursor })
        .set('Cookie', sid);

      expect(res.status).toBe(400);
      expect(res.body.code).toBe('INVALID_CURSOR');
    },
  );

  it('paginación: una página que termina en el grupo sin prefijo sigue dentro de ese grupo', async () => {
    const { token } = await createSession(
      await createUser({ username: 'viewer' }),
    );
    await createUser({ username: 'xy_top' });
    for (let i = 0; i < 25; i++) {
      await createUser({ username: `a${String(i).padStart(2, '0')}_xy` });
    }

    const seen = await searchAll('xy', cookie(token));

    expect(seen).toHaveLength(26);
    expect(seen[0]).toBe('xy_top');
    expect(seen.slice(1)).toEqual(seen.slice(1).sort());
    expect(new Set(seen).size).toBe(26);
  });
});
