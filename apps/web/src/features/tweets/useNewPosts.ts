'use client';

import { useQueryClient } from '@tanstack/react-query';
import { useCallback, useSyncExternalStore } from 'react';
import { useLiveEvents } from '../live/LiveEventsProvider';
import { TIMELINE_KEY, type TimelineData } from './timeline-cache';

/** Cuántos de `ids` no están todavía en el timeline cacheado. */
function countMissing(data: TimelineData | undefined, ids: readonly string[]): number {
  if (ids.length === 0) return 0;
  const loaded = new Set(data?.pages.flatMap((page) => page.items.map((item) => item.id)));
  return ids.filter((id) => !loaded.has(id)).length;
}

/**
 * Posts nuevos de cuentas seguidas que llegaron en vivo y todavía no están en "Following". No hace
 * falta reiniciar nada: cuando el timeline se recarga (con el botón, al volver a la pestaña o al
 * publicar), los posts entran a la caché y el número baja solo.
 */
export function useNewPosts() {
  const { newPostIds, clearNewPosts } = useLiveEvents();
  const queryClient = useQueryClient();

  const count = useSyncExternalStore(
    (onChange) => queryClient.getQueryCache().subscribe(onChange),
    () => countMissing(queryClient.getQueryData<TimelineData>(TIMELINE_KEY), newPostIds),
    () => 0,
  );

  /** Carga el timeline desde el principio (con los posts nuevos) y vuelve arriba. */
  const showNewPosts = useCallback(async () => {
    clearNewPosts();
    window.scrollTo({ top: 0 });
    // Igual que "For you": si había un pedido en curso, invalidar solo se sumaría a ese pedido viejo.
    await queryClient.cancelQueries({ queryKey: TIMELINE_KEY });
    await queryClient.invalidateQueries({ queryKey: TIMELINE_KEY });
  }, [clearNewPosts, queryClient]);

  return { count, showNewPosts };
}
