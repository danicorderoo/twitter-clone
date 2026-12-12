import { http, HttpResponse } from 'msw';
import { describe, expect, it, vi } from 'vitest';
import { server } from '@/test/server';
import { createApiClient, LOGIN_PATH, redirectOnUnauthorized } from './client';

describe('cliente de la API (Client Components)', () => {
  it('llama a /api del mismo origen enviando las cookies y devuelve datos tipados', async () => {
    // MSW reconstruye la request y pierde `credentials`: se mira la que arma el cliente.
    let sent: Request | undefined;
    const client = createApiClient();
    client.use({
      onRequest({ request }) {
        sent = request;
      },
    });

    const { data, error } = await client.GET('/api/health');

    expect(error).toBeUndefined();
    expect(data).toEqual({ status: 'ok', db: 'ok' });
    expect(sent?.url).toBe(`${window.location.origin}/api/health`);
    expect(sent?.credentials).toBe('include');
  });

  it('manda a /login cuando la API responde 401', async () => {
    server.use(
      http.get('/api/health', () =>
        HttpResponse.json(
          { statusCode: 401, code: 'UNAUTHORIZED', message: 'Sin sesión' },
          { status: 401 },
        ),
      ),
    );
    const redirect = vi.fn();

    const { response } = await createApiClient(redirect).GET('/api/health');

    expect(response.status).toBe(401);
    expect(redirect).toHaveBeenCalledWith(LOGIN_PATH);
  });

  it('no redirige con otros errores', async () => {
    server.use(
      http.get('/api/health', () =>
        HttpResponse.json({ status: 'error', db: 'down' }, { status: 503 }),
      ),
    );
    const redirect = vi.fn();

    await createApiClient(redirect).GET('/api/health');

    expect(redirect).not.toHaveBeenCalled();
  });

  it('deja que los 401 de /api/auth/* los maneje el formulario', async () => {
    const redirect = vi.fn();
    const middleware = redirectOnUnauthorized(redirect);
    const response = new Response(null, { status: 401 });

    const result = await middleware.onResponse?.({
      request: new Request('http://localhost/api/auth/login', { method: 'POST' }),
      response,
      options: {} as never,
      schemaPath: '/api/auth/login',
      params: {},
      id: '1',
    });

    expect(result).toBe(response);
    expect(redirect).not.toHaveBeenCalled();
  });
});

describe('cliente compartido', () => {
  it('usa el fetch vigente en cada request (creado antes de que MSW lo intercepte)', async () => {
    const { api } = await import('./client');
    server.use(http.get('/api/health', () => HttpResponse.json({ status: 'ok', db: 'down' })));

    const { data } = await api.GET('/api/health');

    expect(data).toEqual({ status: 'ok', db: 'down' });
  });
});
