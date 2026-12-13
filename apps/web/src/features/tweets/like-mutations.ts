'use client';

import { useMutation, useQueryClient } from '@tanstack/react-query';
import { PROFILE_ROOT_KEY } from '@/features/social/social-cache';
import { api } from '@/lib/api/client';
import type { components } from '@/lib/api/schema';
import { cancelPatchableQueries, restoreCaches } from '@/lib/query-cache';
import {
  FOR_YOU_KEY,
  REPLIES_ROOT_KEY,
  THREAD_ROOT_KEY,
  TIMELINE_KEY,
  TRENDING_KEY,
  type Tweet,
} from './timeline-cache';
import { patchTweetInCaches } from './tweet-cache';

export type LikeState = components['schemas']['LikeStateResponse'];

/** Da like a un post (`PUT /api/tweets/:id/like`, idempotente). */
export async function putLike(id: string): Promise<LikeState> {
  const { data, error } = await api.PUT('/api/tweets/{id}/like', { params: { path: { id } } });
  if (error) throw error;
  return data;
}

/** Quita el like de un post (`DELETE /api/tweets/:id/like`, idempotente). */
export async function deleteLike(id: string): Promise<LikeState> {
  const { data, error } = await api.DELETE('/api/tweets/{id}/like', { params: { path: { id } } });
  if (error) throw error;
  return data;
}

/**
 * Like/unlike optimista sobre un post: actualiza su entrada en todas las cachés que lo contienen
 * ("Following", "For you", el recuadro de virales y los posts del perfil), confirma con el estado
 * que devuelve la API y revierte si falla. En el recuadro también mueve los likes de hoy.
 *
 * Al terminar se recargan el timeline, el perfil y el recuadro (que corrige `recentLikes` si el like
 * quitado era de hace más de 24 horas). "For you" no: recargarla reordenaría la lista por puntaje
 * bajo el cursor, y el post ya tiene el estado que confirmó la API.
 */
export function useLikeTweet(tweet: Pick<Tweet, 'id' | 'likedByMe' | 'likeCount'>) {
  const queryClient = useQueryClient();
  return useMutation({
    mutationFn: async (next: boolean) => (next ? putLike(tweet.id) : deleteLike(tweet.id)),
    onMutate: async (next) => {
      await cancelPatchableQueries(queryClient, [
        TIMELINE_KEY,
        FOR_YOU_KEY,
        TRENDING_KEY,
        PROFILE_ROOT_KEY,
        THREAD_ROOT_KEY,
        REPLIES_ROOT_KEY,
      ]);
      const delta = next === tweet.likedByMe ? 0 : next ? 1 : -1;
      const previous = patchTweetInCaches(
        queryClient,
        tweet.id,
        { likedByMe: next, likeCount: Math.max(0, tweet.likeCount + delta) },
        { recentLikesDelta: delta },
      );
      return { previous };
    },
    onSuccess: (state) => {
      patchTweetInCaches(queryClient, tweet.id, {
        likedByMe: state.liked,
        likeCount: state.likeCount,
      });
    },
    onError: (_error, _next, context) => {
      restoreCaches(queryClient, context?.previous);
    },
    onSettled: () => {
      void queryClient.invalidateQueries({ queryKey: TIMELINE_KEY });
      void queryClient.invalidateQueries({ queryKey: PROFILE_ROOT_KEY });
      void queryClient.invalidateQueries({ queryKey: TRENDING_KEY });
    },
  });
}
