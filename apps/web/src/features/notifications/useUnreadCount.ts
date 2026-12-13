'use client';

import { useQuery } from '@tanstack/react-query';
import { api } from '@/lib/api/client';

/** Todo lo de notificaciones (contador y lista): un evento en vivo lo invalida junto. */
export const NOTIFICATIONS_KEY = ['notifications'] as const;
export const UNREAD_COUNT_KEY = [...NOTIFICATIONS_KEY, 'unread'] as const;

export interface UnreadCount {
  count: number;
}

/**
 * No leídas de la cuenta (`GET /api/notifications/unread-count`). Se actualiza con el evento en
 * vivo `notification` (lo invalida `LiveEventsProvider`) y al volver a la pestaña.
 */
export function useUnreadCount() {
  return useQuery({
    queryKey: UNREAD_COUNT_KEY,
    queryFn: async (): Promise<UnreadCount> => {
      const { data, error } = await api.GET('/api/notifications/unread-count');
      if (error) throw error;
      return data;
    },
  });
}
