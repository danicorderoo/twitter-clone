import { api } from '@/lib/api/client';
import type { components } from '@/lib/api/schema';

export type UserSearchResponse = components['schemas']['UserSearchResponse'];
export type UserSummary = components['schemas']['UserSummaryResponse'];

/** Busca usuarios por username o displayName (`GET /api/users/search`). */
export async function searchUsers(q: string, cursor?: string): Promise<UserSearchResponse> {
  const { data, error } = await api.GET('/api/users/search', {
    params: { query: cursor ? { q, cursor } : { q } },
  });
  if (error) throw error;
  return data;
}
