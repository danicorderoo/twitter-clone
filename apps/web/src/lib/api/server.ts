import { cookies } from 'next/headers';
import { connection } from 'next/server';
import createClient from 'openapi-fetch';
import { API_URL } from './config';
import type { paths } from './schema';

/**
 * Cliente tipado para Server Components: llama directo a la API reenviando
 * las cookies de la request del usuario (la sesión `sid`).
 *
 * `connection()` marca lo que sigue como dato de cada request: son datos del usuario y sin caché
 * (`no-store`), así que Next no intenta prerenderizarlos (con `partialPrefetching` lo hacía con
 * las cookies conocidas y fallaba al leer la hora dentro del fetch).
 */
export async function createServerApi() {
  await connection();
  const cookieHeader = (await cookies()).toString();
  return createClient<paths>({
    baseUrl: API_URL,
    headers: cookieHeader ? { cookie: cookieHeader } : {},
    cache: 'no-store',
  });
}
