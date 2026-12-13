import { api } from '@/lib/api/client';
import type { components } from '@/lib/api/schema';

export type UserProfile = components['schemas']['UserProfileResponse'];
export type UpdateMeBody = components['schemas']['UpdateMeDto'];

/** Edita el perfil del usuario en sesión (`PATCH /api/users/me`). */
export async function patchMe(body: UpdateMeBody): Promise<UserProfile> {
  const { data, error, response } = await api.PATCH('/api/users/me', { body });
  if (!response.ok) throw error;
  return data!;
}
