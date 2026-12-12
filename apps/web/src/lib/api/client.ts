import createClient, { type Middleware } from 'openapi-fetch';
import type { paths } from './schema';

export const LOGIN_PATH = '/login';

/**
 * Un 401 fuera de `/api/auth/*` significa que no hay sesión o venció: se manda a /login.
 * En `/api/auth/*` el 401 es una respuesta esperada (credenciales incorrectas) y lo maneja el formulario.
 */
export function redirectOnUnauthorized(
  redirect: (path: string) => void = (path) => window.location.assign(path),
): Middleware {
  return {
    onResponse({ request, response }) {
      const { pathname } = new URL(request.url);
      if (response.status === 401 && !pathname.startsWith('/api/auth/')) redirect(LOGIN_PATH);
      return response;
    },
  };
}

/** Cliente tipado para Client Components: mismo origen (rewrites) y con cookies. */
export function createApiClient(redirect?: (path: string) => void) {
  const client = createClient<paths>({
    // `fetch` necesita una URL absoluta fuera del navegador (tests); en el navegador es el mismo origen.
    baseUrl: globalThis.location?.origin ?? '',
    credentials: 'include',
    // Se resuelve `fetch` en cada request y no al crear el cliente: así lo intercepta MSW
    // aunque el cliente compartido (`api`) se haya creado antes de `server.listen()`.
    fetch: (request) => globalThis.fetch(request),
  });
  client.use(redirectOnUnauthorized(redirect));
  return client;
}

export const api = createApiClient();
