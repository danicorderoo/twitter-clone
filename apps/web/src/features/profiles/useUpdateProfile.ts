'use client';

import { useMutation, useQueryClient } from '@tanstack/react-query';
import { CURRENT_USER_KEY } from '@/features/auth/useCurrentUser';
import { asRecord, mapQueryData, restoreCaches } from '@/lib/query-cache';
import { profileKey, PROFILE_ROOT_KEY } from '@/features/social/social-cache';
import { patchMe, type UpdateMeBody, type UserProfile } from './profiles-api';

/**
 * Aplica los cambios de perfil (`displayName` y `bio`) a todas las cachés que
 * exhiben esos campos: el perfil propio por username y el usuario actual (`/api/auth/me`).
 * Devuelve el estado previo para el rollback.
 */
function applyProfilePatch(
  queryClient: ReturnType<typeof useQueryClient>,
  patch: Pick<UserProfile, 'displayName' | 'bio'>,
) {
  return mapQueryData(queryClient, (data) => {
    const record = asRecord(data);
    if (!record) return undefined;

    // Perfil por username (UserProfileResponse) y /api/auth/me (CurrentUserResponse):
    // ambos tienen displayName y bio al mismo nivel.
    if (typeof record.username === 'string' && 'displayName' in record) {
      return { ...record, displayName: patch.displayName, bio: patch.bio };
    }
    return undefined;
  });
}

/**
 * Mutación `PATCH /api/users/me` con actualización optimista de caché y rollback.
 * Invalida el perfil raíz (`['profile']`) y el usuario actual tras confirmar el servidor.
 */
export function useUpdateProfile(username: string) {
  const queryClient = useQueryClient();
  return useMutation({
    mutationFn: patchMe,
    onMutate: async (body: UpdateMeBody) => {
      // Cancelar queries en vuelo para no pisar el optimista.
      await queryClient.cancelQueries({ queryKey: profileKey(username) });
      await queryClient.cancelQueries({ queryKey: CURRENT_USER_KEY });

      // Obtener displayName actual para el optimista (bio puede llegar como undefined).
      const current = queryClient.getQueryData<UserProfile>(profileKey(username));
      const displayName = body.displayName ?? current?.displayName ?? '';
      const bio = body.bio ?? current?.bio ?? '';

      const previous = applyProfilePatch(queryClient, { displayName, bio });
      return { previous };
    },
    onSuccess: (updated) => {
      // Escribir la respuesta confirmada del servidor.
      applyProfilePatch(queryClient, { displayName: updated.displayName, bio: updated.bio });
    },
    onError: (_error, _body, context) => {
      restoreCaches(queryClient, context?.previous);
    },
    onSettled: () => {
      void queryClient.invalidateQueries({ queryKey: PROFILE_ROOT_KEY });
      void queryClient.invalidateQueries({ queryKey: CURRENT_USER_KEY });
    },
  });
}
