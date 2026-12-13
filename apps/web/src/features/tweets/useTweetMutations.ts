'use client';

import { type QueryClient, useMutation, useQueryClient } from '@tanstack/react-query';
import { useAnnounce } from '@/components/atoms/LiveAnnouncer';
import { CURRENT_USER_KEY } from '@/features/auth/useCurrentUser';
import { api } from '@/lib/api/client';
import type { components } from '@/lib/api/schema';
import {
  appendTweet,
  PENDING_PREFIX,
  prependTweet,
  repliesKey,
  REPLIES_ROOT_KEY,
  THREAD_ROOT_KEY,
  removeTweet,
  replaceTweet,
  HOME_FEED_KEYS,
  TIMELINE_KEY,
  FOR_YOU_KEY,
  TRENDING_KEY,
  type TimelineData,
  type Tweet,
} from './timeline-cache';
import { cancelPatchableQueries, restoreCaches } from '@/lib/query-cache';
import { PROFILE_ROOT_KEY } from '@/features/social/social-cache';
import { bumpReplyCount } from './tweet-cache';

type CurrentUser = components['schemas']['CurrentUserResponse'];
type TrendingTweet = components['schemas']['TrendingTweetResponse'];

/** Estado de los dos feeds de /home, para volver atrás si la API falla. */
function snapshot(queryClient: QueryClient) {
  return HOME_FEED_KEYS.map((key) => [key, queryClient.getQueryData<TimelineData>(key)] as const);
}

function restore(queryClient: QueryClient, previous: ReturnType<typeof snapshot>) {
  for (const [key, data] of previous) queryClient.setQueryData(key, data);
}

function updateHomeFeeds(
  queryClient: QueryClient,
  update: (data: TimelineData | undefined) => TimelineData | undefined,
) {
  for (const key of HOME_FEED_KEYS) queryClient.setQueryData<TimelineData>(key, update);
}

/**
 * Después de publicar o borrar se vuelve a pedir el timeline (cronológico: el post queda donde se lo
 * puso). "For you" solo si su caché no quedó al día (p. ej. se publicó mientras cargaba la primera
 * página): si ya tiene el post confirmado, recargarla lo reordenaría por
 * puntaje y el post recién publicado podría saltar fuera de la vista.
 */
function refetchHomeFeeds(queryClient: QueryClient, upToDate: (data: TimelineData) => boolean) {
  const forYou = queryClient.getQueryData<TimelineData>(FOR_YOU_KEY);
  return Promise.all([
    queryClient.invalidateQueries({ queryKey: TIMELINE_KEY }),
    forYou && upToDate(forYou) ? undefined : refetchForYou(queryClient),
  ]);
}

/**
 * Sin datos todavía, `invalidateQueries` se sumaría a la primera carga en curso (salió antes de
 * publicar y no trae el post): se la cancela y se pide de nuevo.
 */
async function refetchForYou(queryClient: QueryClient) {
  await queryClient.cancelQueries({ queryKey: FOR_YOU_KEY });
  return queryClient.invalidateQueries({ queryKey: FOR_YOU_KEY });
}

const hasTweet = (data: TimelineData, id: string) =>
  data.pages.some((page) => page.items.some((item) => item.id === id));

export interface NewPost {
  content: string;
  image?: File;
  /** URL local de la imagen, para mostrarla en el post optimista. */
  previewUrl?: string;
  /** Post al que responde: la respuesta no entra a los feeds, se suma a su conversación. */
  replyTo?: Pick<Tweet, 'id'>;
}

/** Cachés donde puede estar un post (para sumar o restar sus respuestas). */
const POST_CACHE_ROOTS = [
  ...HOME_FEED_KEYS,
  TRENDING_KEY,
  PROFILE_ROOT_KEY,
  THREAD_ROOT_KEY,
  REPLIES_ROOT_KEY,
] as const;

/**
 * Responder: no hay post optimista (la respuesta va al final de su conversación, que puede no
 * estar a la vista), pero el contador del padre sube al instante en todas las vistas y vuelve si la
 * API falla. Confirmada, la respuesta se agrega a la lista de respuestas del padre si está entera.
 */
async function startReply(queryClient: QueryClient, parentId: string) {
  await cancelPatchableQueries(queryClient, [...POST_CACHE_ROOTS]);
  return { replyCounts: bumpReplyCount(queryClient, parentId, 1) };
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
    mutationFn: async ({ content, image, replyTo }: NewPost) => {
      const { data, error } = await api.POST('/api/tweets', {
        body: { content, ...(replyTo && { replyToId: replyTo.id }) },
        ...(image && {
          // openapi-fetch quita el Content-Type con FormData: el navegador pone el boundary.
          bodySerializer: () => {
            const form = new FormData();
            form.append('content', content);
            if (replyTo) form.append('replyToId', replyTo.id);
            form.append('image', image);
            return form;
          },
        }),
      });
      if (error) throw error;
      return data;
    },
    onMutate: async ({ content, previewUrl, replyTo }) => {
      if (replyTo) return { reply: await startReply(queryClient, replyTo.id) };
      await cancelPatchableQueries(queryClient, [...HOME_FEED_KEYS]);
      const previous = snapshot(queryClient);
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
          replyCount: 0,
          replyTo: null,
          likedByMe: false,
          isMine: true,
        };
        // Arriba de los dos feeds de /home: aparece en la pestaña que esté abierta.
        updateHomeFeeds(queryClient, (data) => prependTweet(data, optimistic));
      }
      return { home: { previous, pendingId, inserted: Boolean(me) } };
    },
    onSuccess: (tweet, { replyTo }, { home }) => {
      if (replyTo || !home) {
        announce('Your reply was sent.');
        if (replyTo) {
          queryClient.setQueryData<TimelineData>(repliesKey(replyTo.id), (data) =>
            appendTweet(data, tweet),
          );
        }
        return;
      }
      announce('Your post was sent.');
      const context = home;
      updateHomeFeeds(queryClient, (data) =>
        context.inserted ? replaceTweet(data, context.pendingId, tweet) : prependTweet(data, tweet),
      );
    },
    onError: (_error, _post, context) => {
      if (context?.home) restore(queryClient, context.home.previous);
      if (context?.reply) restoreCaches(queryClient, context.reply.replyCounts);
    },
    onSettled: (tweet, _error, { replyTo }) =>
      replyTo
        ? undefined
        : refetchHomeFeeds(queryClient, (data) => Boolean(tweet && hasTweet(data, tweet.id))),
  });
}

/**
 * Borra un post propio: se quita de la lista al instante y vuelve si la API falla. Si es una
 * respuesta (`parentId`), también sale de las respuestas del padre y su contador baja 1.
 */
export function useDeleteTweet(id: string, parentId?: string) {
  const queryClient = useQueryClient();
  const announce = useAnnounce();
  return useMutation({
    mutationFn: async () => {
      const { error } = await api.DELETE('/api/tweets/{id}', { params: { path: { id } } });
      if (error) throw error;
    },
    onMutate: async () => {
      await cancelPatchableQueries(queryClient, [...HOME_FEED_KEYS, TRENDING_KEY]);
      const previous = snapshot(queryClient);
      const trending = queryClient.getQueryData<TrendingTweet[]>(TRENDING_KEY);
      updateHomeFeeds(queryClient, (data) => removeTweet(data, id));
      queryClient.setQueryData<TrendingTweet[]>(TRENDING_KEY, (list) =>
        list?.filter((item) => item.id !== id),
      );
      if (!parentId) return { previous, trending };
      await cancelPatchableQueries(queryClient, [...POST_CACHE_ROOTS]);
      const replies = queryClient.getQueryData<TimelineData>(repliesKey(parentId));
      queryClient.setQueryData<TimelineData>(repliesKey(parentId), (data) => removeTweet(data, id));
      const replyCounts = bumpReplyCount(queryClient, parentId, -1);
      return { previous, trending, parent: { replies, replyCounts } };
    },
    // En las opciones de la mutación (no en `mutate`): corre aunque la tarjeta ya se haya
    // desmontado por el borrado optimista.
    onSuccess: () => announce('Post deleted.'),
    onError: (_error, _vars, context) => {
      if (!context) return;
      restore(queryClient, context.previous);
      queryClient.setQueryData(TRENDING_KEY, context.trending);
      if (context.parent && parentId) {
        queryClient.setQueryData(repliesKey(parentId), context.parent.replies);
        restoreCaches(queryClient, context.parent.replyCounts);
      }
    },
    onSettled: () =>
      Promise.all([
        refetchHomeFeeds(queryClient, (data) => !hasTweet(data, id)),
        // El recuadro se completa con el siguiente post viral.
        queryClient.invalidateQueries({ queryKey: TRENDING_KEY }),
      ]),
  });
}
