import type { Server } from 'node:http';
import type { AddressInfo } from 'node:net';
import { EventsService } from '../src/events/events.service.js';
import {
  createFollow,
  createSession,
  createTweet,
  createUser,
} from './factories.js';
import { createTestApp, type TestApp } from './helpers/app.js';
import { resetDb } from './helpers/db.js';

const cookie = (token: string) => `sid=${encodeURIComponent(token)}`;

/** Un evento SSE ya parseado (`event:` + `data:` JSON). */
interface SseEvent {
  type: string;
  data: unknown;
}

/**
 * Cliente SSE mínimo sobre `fetch`: abre `GET /api/events` y entrega los eventos a medida que
 * llegan. Por HTTP real (no supertest): el stream no termina nunca.
 */
async function openStream(base: string, sid?: string) {
  const controller = new AbortController();
  const res = await fetch(`${base}/api/events`, {
    headers: sid ? { Cookie: sid } : {},
    signal: controller.signal,
  });
  const queue: SseEvent[] = [];
  let wake: (() => void) | undefined;
  if (res.ok && res.body) {
    const reader = res.body.pipeThrough(new TextDecoderStream()).getReader();
    void (async () => {
      let buffer = '';
      try {
        for (;;) {
          const { value, done } = await reader.read();
          if (done) return;
          buffer += value;
          let end: number;
          while ((end = buffer.indexOf('\n\n')) >= 0) {
            const block = buffer.slice(0, end);
            buffer = buffer.slice(end + 2);
            const type = /^event: (.*)$/m.exec(block)?.[1] ?? 'message';
            const data = /^data: (.*)$/m.exec(block)?.[1];
            queue.push({ type, data: data ? JSON.parse(data) : undefined });
            wake?.();
          }
        }
      } catch {
        // cerrado con close()
      }
    })();
  }
  return {
    res,
    /** Próximo evento (o falla a los `ms`). */
    async next(ms = 3000): Promise<SseEvent> {
      const deadline = Date.now() + ms;
      while (queue.length === 0) {
        if (Date.now() > deadline) throw new Error('no llegó ningún evento');
        await new Promise<void>((resolve) => {
          wake = resolve;
          setTimeout(resolve, 50);
        });
      }
      return queue.shift()!;
    },
    close: () => controller.abort(),
  };
}

describe('GET /api/events (SSE)', () => {
  let app: TestApp;
  let base: string;
  const streams: { close: () => void }[] = [];

  beforeAll(async () => {
    app = await createTestApp();
    await app.listen(0, '127.0.0.1');
    const { port } = (
      app.getHttpServer() as unknown as Server
    ).address() as AddressInfo;
    base = `http://127.0.0.1:${port}`;
  });
  beforeEach(resetDb);
  afterEach(() => {
    for (const stream of streams.splice(0)) stream.close();
  });
  afterAll(() => app.close());

  async function loggedIn(username: string) {
    const user = await createUser({ username });
    const { token } = await createSession(user);
    return { user, sid: cookie(token) };
  }

  async function connect(sid?: string) {
    const stream = await openStream(base, sid);
    streams.push(stream);
    return stream;
  }

  /** Espera a que el servidor registre las conexiones (el handshake HTTP llega antes). */
  async function waitConnected(count: number) {
    const events = app.get(EventsService);
    for (let i = 0; i < 200 && events.connectedCount() !== count; i++) {
      await new Promise((resolve) => setTimeout(resolve, 25));
    }
    expect(events.connectedCount()).toBe(count);
  }

  function publish(sid: string, content: string) {
    return fetch(`${base}/api/tweets`, {
      method: 'POST',
      headers: { Cookie: sid, 'Content-Type': 'application/json' },
      body: JSON.stringify({ content }),
    });
  }

  it('sin sesión responde 401 con el formato de error', async () => {
    const stream = await connect();

    expect(stream.res.status).toBe(401);
    expect(await stream.res.json()).toMatchObject({
      statusCode: 401,
      code: 'UNAUTHORIZED',
    });
  });

  it('abre un stream text/event-stream sin caché', async () => {
    const { sid } = await loggedIn('beto');

    const stream = await connect(sid);

    expect(stream.res.status).toBe(200);
    expect(stream.res.headers.get('content-type')).toMatch(
      /^text\/event-stream/,
    );
    expect(stream.res.headers.get('cache-control')).toMatch(/no-cache/);
    expect(stream.res.headers.get('x-accel-buffering')).toBe('no');
  });

  it('un seguidor recibe el post nuevo; quien no sigue al autor, no', async () => {
    const ana = await loggedIn('ana');
    const beto = await loggedIn('beto');
    const caro = await loggedIn('caro');
    const dani = await loggedIn('dani');
    await createFollow(beto.user, ana.user);
    await createFollow(caro.user, dani.user);
    const betoStream = await connect(beto.sid);
    const caroStream = await connect(caro.sid);
    await waitConnected(2);

    const created = await publish(ana.sid, 'Live from Ana');
    const post = (await created.json()) as { id: string };

    expect(await betoStream.next()).toEqual({
      type: 'post',
      data: { id: post.id, authorId: ana.user.id },
    });
    // Caro no sigue a Ana: lo primero que le llega es el post de Dani, a quien sí sigue.
    const fromDani = (await (await publish(dani.sid, 'Dani here')).json()) as {
      id: string;
    };
    expect(await caroStream.next()).toEqual({
      type: 'post',
      data: { id: fromDani.id, authorId: dani.user.id },
    });
  });

  it('el autor no recibe su propio post', async () => {
    const ana = await loggedIn('ana');
    const beto = await loggedIn('beto');
    await createFollow(ana.user, beto.user);
    const anaStream = await connect(ana.sid);
    await waitConnected(1);

    await publish(ana.sid, 'My own post');
    const fromBeto = (await (await publish(beto.sid, 'Beto here')).json()) as {
      id: string;
    };

    expect(await anaStream.next()).toMatchObject({
      data: { id: fromBeto.id },
    });
  });

  it('al cerrar la conexión el servidor la olvida', async () => {
    const { sid } = await loggedIn('beto');
    const stream = await connect(sid);
    await waitConnected(1);

    stream.close();

    await waitConnected(0);
  });

  it('un like a un post propio llega como notificación a todas mis pestañas', async () => {
    const beto = await loggedIn('beto');
    const ana = await loggedIn('ana');
    const post = await createTweet(beto.user);
    const tab1 = await connect(beto.sid);
    const tab2 = await connect(beto.sid);
    await waitConnected(2);

    const like = await fetch(`${base}/api/tweets/${post.id}/like`, {
      method: 'PUT',
      headers: { Cookie: ana.sid },
    });

    expect(like.status).toBe(200);
    expect(await tab1.next()).toEqual({ type: 'notification', data: {} });
    expect(await tab2.next()).toEqual({ type: 'notification', data: {} });
  });
});
