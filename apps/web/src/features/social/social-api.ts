import { api } from '@/lib/api/client';
import type { components } from '@/lib/api/schema';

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
