'use client';

import { useQuery } from '@tanstack/react-query';
import { api } from '@/lib/api/client';
import type { components } from '@/lib/api/schema';

export const CURRENT_USER_KEY = ['me'] as const;
export type CurrentUser = components['schemas']['CurrentUserResponse'];

/** La cuenta con sesión (GET /api/auth/me). */
export function useCurrentUser() {
  return useQuery({
    queryKey: CURRENT_USER_KEY,
    queryFn: async () => {
      const { data, error } = await api.GET('/api/auth/me');
      if (error) throw error;
      return data;
    },
    staleTime: 5 * 60_000,
  });
}
