'use client';

import { useQueryClient } from '@tanstack/react-query';
import { createContext, type ReactNode, useCallback, useContext, useEffect, useState } from 'react';
import { NOTIFICATIONS_KEY } from '@/features/notifications/useUnreadCount';

/** Tope de ids recordados: alcanza para el botón y no crece sin límite en una pestaña abierta días. */
const MAX_IDS = 200;

interface LiveEvents {
  /** Ids de posts nuevos de cuentas seguidas que llegaron en vivo, sin repetidos, en orden. */
  newPostIds: readonly string[];
  /** Olvida los avisos recibidos (p. ej. al cargarlos con "Show N posts"). */
  clearNewPosts: () => void;
}

const LiveEventsContext = createContext<LiveEvents>({ newPostIds: [], clearNewPosts: () => {} });

/** `id` de un evento `post` (`{ id, authorId }`), o `null` si no tiene la forma esperada. */
function postId(raw: unknown): string | null {
  if (typeof raw !== 'string') return null;
  try {
    const data: unknown = JSON.parse(raw);
    if (typeof data === 'object' && data !== null && 'id' in data && typeof data.id === 'string') {
      return data.id;
    }
  } catch {
    // Un evento mal formado se ignora: el timeline se pone al día igual al recargar.
  }
  return null;
}

/**
 * Una conexión SSE por pestaña con `GET /api/events` (pantallas con sesión): avisos de posts
 * nuevos (para "Show N posts") y de notificaciones (recarga el contador y la lista). El navegador la
 * reconecta solo si se corta; lo que pasó mientras estaba cortada no se recupera (el timeline se
 * pone al día al recargar o al volver a la pestaña).
 */
export function LiveEventsProvider({ children }: { children: ReactNode }) {
  const [newPostIds, setNewPostIds] = useState<readonly string[]>([]);
  const queryClient = useQueryClient();

  useEffect(() => {
    if (typeof EventSource === 'undefined') return;
    const source = new EventSource('/api/events');
    const onPost = (event: MessageEvent) => {
      const id = postId(event.data);
      if (!id) return;
      setNewPostIds((ids) => (ids.includes(id) ? ids : [...ids, id].slice(-MAX_IDS)));
    };
    // El evento no trae la notificación: se vuelve a pedir lo que esté a la vista.
    const onNotification = () => {
      void queryClient.invalidateQueries({ queryKey: NOTIFICATIONS_KEY });
    };
    source.addEventListener('post', onPost);
    source.addEventListener('notification', onNotification);
    return () => {
      source.removeEventListener('post', onPost);
      source.removeEventListener('notification', onNotification);
      source.close();
    };
  }, [queryClient]);

  const clearNewPosts = useCallback(() => setNewPostIds([]), []);

  return (
    <LiveEventsContext.Provider value={{ newPostIds, clearNewPosts }}>
      {children}
    </LiveEventsContext.Provider>
  );
}

export const useLiveEvents = () => useContext(LiveEventsContext);
