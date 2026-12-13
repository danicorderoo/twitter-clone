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

/**
 * Sube o reemplaza el avatar propio (`PATCH /api/users/me/avatar`, multipart). Devuelve el perfil
 * actualizado; si falla, lanza el cuerpo de error de la API (`{ statusCode, code, message }`).
 */
export async function uploadAvatar(file: File): Promise<UserProfile> {
  const { data, error, response } = await api.PATCH('/api/users/me/avatar', {
    // El contrato declara el binario como `string`: el valor real viaja en el FormData.
    body: { avatar: file.name },
    // openapi-fetch quita el Content-Type con FormData: el navegador pone el boundary.
    bodySerializer: () => {
      const form = new FormData();
      form.append('avatar', file);
      return form;
    },
  });
  if (!response.ok) throw error;
  return data!;
}
