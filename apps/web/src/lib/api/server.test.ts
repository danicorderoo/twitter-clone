import { http, HttpResponse } from 'msw';
import { beforeEach, describe, expect, it, vi } from 'vitest';
import { server } from '@/test/server';
import { API_URL } from './config';

const cookieStore = { toString: vi.fn(() => '') };
vi.mock('next/headers', () => ({ cookies: () => Promise.resolve(cookieStore) }));
const connection = vi.fn(() => Promise.resolve());
vi.mock('next/server', () => ({ connection }));

const { createServerApi } = await import('./server');

describe('cliente de la API (Server Components)', () => {
  let cookieHeader: string | null;

  beforeEach(() => {
    cookieHeader = null;
    server.use(
      // Misma URL que usa el cliente (API_URL del entorno): el test no depende del puerto por defecto.
      http.get(`${API_URL}/api/health`, ({ request }) => {
        cookieHeader = request.headers.get('cookie');
        return HttpResponse.json({ status: 'ok', db: 'ok' });
      }),
    );
  });

  it('llama directo a la API reenviando la cookie de sesión del usuario', async () => {
    cookieStore.toString.mockReturnValue('sid=abc123; theme=dark');

    const api = await createServerApi();
    const { data } = await api.GET('/api/health');

    expect(data).toEqual({ status: 'ok', db: 'ok' });
    expect(cookieHeader).toBe('sid=abc123; theme=dark');
    // Dato de cada request: Next no lo prerenderiza.
    expect(connection).toHaveBeenCalled();
  });

  it('no manda header cookie si el usuario no tiene cookies', async () => {
    cookieStore.toString.mockReturnValue('');

    const api = await createServerApi();
    await api.GET('/api/health');

    expect(cookieHeader).toBeNull();
  });
});
