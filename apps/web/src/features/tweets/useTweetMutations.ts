'use client';

import { useMutation, useQueryClient } from '@tanstack/react-query';
import { useAnnounce } from '@/components/atoms/LiveAnnouncer';
import { CURRENT_USER_KEY } from '@/features/auth/useCurrentUser';
import { api } from '@/lib/api/client';
import type { components } from '@/lib/api/schema';
import {
  PENDING_PREFIX,
  prependTweet,
  removeTweet,
  replaceTweet,
  TIMELINE_KEY,
  type TimelineData,
  type Tweet,
} from './timeline-cache';
import { cancelPatchableQueries } from '@/lib/query-cache';

type CurrentUser = components['schemas']['CurrentUserResponse'];

export interface NewPost {
  content: string;
  image?: File;
  /** URL local de la imagen, para mostrarla en el post optimista. */
  previewUrl?: string;
}

/**
 * Publica un post de forma optimista: aparece primero en el timeline al instante y se reemplaza
 * por el real cuando la API confirma; si falla, se quita (rollback). Con imagen va como
 * `multipart/form-data`; sin ella, como JSON.
 */
export function useCreateTweet() {
  const queryClient = useQueryClient();
  const announce = useAnnounce();
  return useMutation({
    mutationFn: async ({ content, image }: NewPost) => {
      const { data, error } = await api.POST('/api/tweets', {
        body: { content },
        ...(image && {
          // openapi-fetch quita el Content-Type con FormData: el navegador pone el boundary.
          bodySerializer: () => {
            const form = new FormData();
            form.append('content', content);
            form.append('image', image);
            return form;
          },
        }),
      });
      if (error) throw error;
      return data;
    },
    onMutate: async ({ content, previewUrl }) => {
      await cancelPatchableQueries(queryClient, [TIMELINE_KEY]);
      const previous = queryClient.getQueryData<TimelineData>(TIMELINE_KEY);
      const me = queryClient.getQueryData<CurrentUser>(CURRENT_USER_KEY);
      const pendingId = `${PENDING_PREFIX}${crypto.randomUUID()}`;
      if (me) {
        const optimistic: Tweet = {
          id: pendingId,
          content,
          createdAt: new Date().toISOString(),
          imageUrl: previewUrl ?? null,
          author: {
            id: me.id,
            username: me.username,
            displayName: me.displayName,
            avatarUrl: me.avatarUrl,
          },
          likeCount: 0,
          likedByMe: false,
          isMine: true,
        };
        queryClient.setQueryData<TimelineData>(TIMELINE_KEY, (data) =>
          prependTweet(data, optimistic),
        );
      }
      return { previous, pendingId, inserted: Boolean(me) };
    },
    onSuccess: (tweet, _post, context) => {
      announce('Your post was sent.');
      queryClient.setQueryData<TimelineData>(TIMELINE_KEY, (data) =>
        context.inserted ? replaceTweet(data, context.pendingId, tweet) : prependTweet(data, tweet),
      );
    },
    onError: (_error, _post, context) => {
      if (context) queryClient.setQueryData(TIMELINE_KEY, context.previous);
    },
    onSettled: () => queryClient.invalidateQueries({ queryKey: TIMELINE_KEY }),
  });
}

/** Borra un post propio: se quita de la lista al instante y vuelve si la API falla. */
export function useDeleteTweet(id: string) {
  const queryClient = useQueryClient();
  const announce = useAnnounce();
  return useMutation({
    mutationFn: async () => {
      const { error } = await api.DELETE('/api/tweets/{id}', { params: { path: { id } } });
      if (error) throw error;
    },
    onMutate: async () => {
      await cancelPatchableQueries(queryClient, [TIMELINE_KEY]);
      const previous = queryClient.getQueryData<TimelineData>(TIMELINE_KEY);
      queryClient.setQueryData<TimelineData>(TIMELINE_KEY, (data) => removeTweet(data, id));
      return { previous };
    },
    // En las opciones de la mutación (no en `mutate`): corre aunque la tarjeta ya se haya
    // desmontado por el borrado optimista.
    onSuccess: () => announce('Post deleted.'),
    onError: (_error, _vars, context) => {
      if (context) queryClient.setQueryData(TIMELINE_KEY, context.previous);
    },
    onSettled: () => queryClient.invalidateQueries({ queryKey: TIMELINE_KEY }),
  });
}
