'use client';

import { useQuery } from '@tanstack/react-query';
import { searchUsers, type UserSummary } from './search-api';

/** Clave de caché de la búsqueda, derivada del término normalizado. */
export const searchKey = (q: string) => ['search', q] as const;

export interface UseSearchResult {
  users: UserSummary[];
  isPending: boolean;
  isError: boolean;
}

/**
 * Busca usuarios cuyo username o displayName contenga `q`.
 * Si `q` está vacío no emite ninguna request.
 */
export function useSearch(q: string): UseSearchResult {
  const trimmed = q.trim();
  const enabled = trimmed.length > 0;

  const query = useQuery({
    queryKey: searchKey(trimmed),
    queryFn: () => searchUsers(trimmed),
    enabled,
    staleTime: 30_000,
  });

  return {
    users: query.data?.users ?? [],
    isPending: enabled && query.isPending,
    isError: query.isError,
  };
}
