import { http, HttpResponse } from 'msw';
import type { components } from '@/lib/api/schema';

type Schemas = components['schemas'];

/** Respuestas por defecto de la API. Cada test puede pisarlas con `server.use(...)`. */
export const handlers = [
  http.get('/api/health', () =>
    HttpResponse.json<Schemas['HealthResponse']>({ status: 'ok', db: 'ok' }),
  ),
];
