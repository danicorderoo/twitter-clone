import { http, HttpResponse } from 'msw';
import type { components } from '@/lib/api/schema';

type Schemas = components['schemas'];

/** Respuestas por defecto de la API. Cada test puede pisarlas con `server.use(...)`. */
export const handlers = [
  http.get('/api/health', () =>
    HttpResponse.json<Schemas['HealthResponse']>({ status: 'ok', db: 'ok' }),
  ),
  // Recuadro "Trending on Pulse" (columna derecha y /search vacío): vacío salvo que el test lo pise.
  http.get('/api/tweets/trending', () =>
    HttpResponse.json<Schemas['TrendingResponse']>({ items: [] }),
  ),
  // Contador de notificaciones de la navegación: en 0 salvo que el test lo pise.
  http.get('/api/notifications/unread-count', () =>
    HttpResponse.json<Schemas['UnreadCountResponse']>({ count: 0 }),
  ),
];
