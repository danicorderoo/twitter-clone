'use client';

import { type InfiniteData, useMutation, useQueryClient } from '@tanstack/react-query';
import { api } from '@/lib/api/client';
import type { components } from '@/lib/api/schema';
import { NOTIFICATIONS_KEY, UNREAD_COUNT_KEY, type UnreadCount } from './useUnreadCount';

export type NotificationPage = components['schemas']['NotificationPageResponse'];
export type NotificationListData = InfiniteData<NotificationPage, string | null>;

/** Lista de notificaciones: bajo la misma raíz que el contador, así un evento en vivo recarga las dos. */
export const NOTIFICATION_LIST_KEY = [...NOTIFICATIONS_KEY, 'list'] as const;

/** Una página de `GET /api/notifications`. */
export async function getNotificationsPage(cursor: string | null): Promise<NotificationPage> {
  const { data, error } = await api.GET('/api/notifications', {
    params: { query: cursor ? { cursor } : {} },
  });
  if (error) throw error;
  return data;
}

/** Marca todas como leídas (`POST /api/notifications/read`) y deja el contador en 0. */
export function useMarkNotificationsRead() {
  const queryClient = useQueryClient();
  return useMutation({
    mutationFn: async () => {
      const { error } = await api.POST('/api/notifications/read');
      if (error) throw error;
    },
    onSuccess: () => {
      queryClient.setQueryData<UnreadCount>(UNREAD_COUNT_KEY, { count: 0 });
    },
  });
}
