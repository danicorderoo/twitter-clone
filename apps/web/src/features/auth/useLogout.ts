'use client';

import { useMutation, useQueryClient } from '@tanstack/react-query';
import { useRouter } from 'next/navigation';
import { api } from '@/lib/api/client';
import { LOGIN_PATH } from '@/lib/api/client';

/**
 * Cierra la sesión. Pase lo que pase con la API (incluso 401 si ya había vencido),
 * se descarta la caché del usuario y se vuelve a /login.
 */
export function useLogout() {
  const queryClient = useQueryClient();
  const router = useRouter();
  return useMutation({
    mutationFn: async () => {
      await api.POST('/api/auth/logout');
    },
    onSettled: () => {
      queryClient.clear();
      router.replace(LOGIN_PATH);
      router.refresh();
    },
  });
}
