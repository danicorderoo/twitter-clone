import { cookies } from 'next/headers';
import createClient from 'openapi-fetch';
import { API_URL } from './config';
import type { paths } from './schema';

/**
 * Cliente tipado para Server Components: llama directo a la API reenviando
 * las cookies de la request del usuario (la sesión `sid`).
 */
export async function createServerApi() {
  const cookieHeader = (await cookies()).toString();
  return createClient<paths>({
    baseUrl: API_URL,
    headers: cookieHeader ? { cookie: cookieHeader } : {},
    cache: 'no-store',
  });
}
