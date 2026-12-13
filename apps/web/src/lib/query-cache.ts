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

/**
 * Antes de una actualización optimista, cancela los fetch en curso que podrían pisarla: solo
 * los de las queries bajo `roots` que ya tienen datos (las únicas que `mapQueryData` toca).
 * Cancelar una query que carga por primera vez la deja "pendiente" sin fetch, colgada hasta que
 * algo la vuelva a pedir; por eso nunca se cancela todo el cliente. Las mutaciones invalidan
 * esas mismas `roots` al terminar, así lo cancelado se vuelve a pedir.
 */
export function cancelPatchableQueries(
  queryClient: QueryClient,
  roots: readonly QueryKey[],
): Promise<void> {
  return queryClient.cancelQueries({
    predicate: (query) =>
      query.state.data !== undefined &&
      roots.some((root) => root.every((part, index) => query.queryKey[index] === part)),
  });
}
