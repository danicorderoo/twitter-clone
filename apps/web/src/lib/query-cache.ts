import type { QueryClient, QueryKey } from '@tanstack/react-query';

/** Datos previos de las queries que una mutación optimista va a tocar, para el rollback. */
export type CacheSnapshot = Array<{ queryKey: QueryKey; data: unknown }>;

/** Ve un valor desconocido como registro, sin `any`. */
export const asRecord = (value: unknown): Record<string, unknown> | undefined =>
  typeof value === 'object' && value !== null ? (value as Record<string, unknown>) : undefined;

/**
 * Recorre todas las queries en caché y reemplaza los datos que devuelva `update`.
 * Devuelve el estado previo de las queries afectadas: con eso `restoreCaches` revierte
 * una actualización optimista si la API falla.
 */
export function mapQueryData(
  queryClient: QueryClient,
  update: (data: unknown, queryKey: QueryKey) => unknown,
): CacheSnapshot {
  const affected: CacheSnapshot = [];
  for (const query of queryClient.getQueryCache().getAll()) {
    const data = query.state.data;
    if (data === undefined) continue;
    const next = update(data, query.queryKey);
    if (next === undefined) continue;
    affected.push({ queryKey: query.queryKey, data });
    queryClient.setQueryData(query.queryKey, next);
  }
  return affected;
}

/** Restaura las queries afectadas al estado previo a la actualización optimista. */
export function restoreCaches(queryClient: QueryClient, snapshot: CacheSnapshot | undefined): void {
  if (!snapshot) return;
  for (const { queryKey, data } of snapshot) queryClient.setQueryData(queryKey, data);
}
