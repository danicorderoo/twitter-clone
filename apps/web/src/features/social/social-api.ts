import { api } from '@/lib/api/client';
import type { components } from '@/lib/api/schema';
import type { UserPage } from './social-cache';

export type FollowState = components['schemas']['FollowStateResponse'];

/** Sigue a una cuenta (`PUT /api/users/:username/follow`, idempotente). */
export async function putFollow(username: string): Promise<FollowState> {
  const { data, error } = await api.PUT('/api/users/{username}/follow', {
    params: { path: { username } },
  });
  if (error) throw error;
  return data;
}

/** Deja de seguir a una cuenta (`DELETE /api/users/:username/follow`, idempotente). */
export async function deleteFollow(username: string): Promise<FollowState> {
  const { data, error } = await api.DELETE('/api/users/{username}/follow', {
    params: { path: { username } },
  });
  if (error) throw error;
  return data;
}

/** Seguidores de una cuenta (`GET /api/users/:username/followers`), paginados por cursor. */
export async function getFollowersPage(
  username: string,
  cursor?: string | null,
): Promise<UserPage> {
  const { data, error } = await api.GET('/api/users/{username}/followers', {
    params: { path: { username }, query: cursor ? { cursor } : {} },
  });
  if (error) throw error;
  return data;
}

/** Cuentas que sigue una cuenta (`GET /api/users/:username/following`), paginadas por cursor. */
export async function getFollowingPage(
  username: string,
  cursor?: string | null,
): Promise<UserPage> {
  const { data, error } = await api.GET('/api/users/{username}/following', {
    params: { path: { username }, query: cursor ? { cursor } : {} },
  });
  if (error) throw error;
  return data;
}

export type UserSummary = components['schemas']['UserSummaryResponse'];

/** Cuentas sugeridas para seguir (`GET /api/users/suggestions`): un top N corto, sin cursor. */
export async function getSuggestions(limit: number): Promise<UserSummary[]> {
  const { data, error } = await api.GET('/api/users/suggestions', {
    params: { query: { limit } },
  });
  if (error) throw error;
  return data.users;
}
