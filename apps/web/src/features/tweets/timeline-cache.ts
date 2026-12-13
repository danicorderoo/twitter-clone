import type { InfiniteData } from '@tanstack/react-query';
import type { components } from '@/lib/api/schema';

export type Tweet = components['schemas']['TweetResponse'];
export type TweetPage = components['schemas']['TweetPageResponse'];
/** El timeline en la caché: páginas de `useInfiniteQuery`, con el cursor de cada una. */
export type TimelineData = InfiniteData<TweetPage, string | null>;

export const TIMELINE_KEY = ['timeline'] as const;
/** Feed "For you" (`GET /api/feed/for-you`): mismas páginas que el timeline. */
export const FOR_YOU_KEY = ['feed', 'for-you'] as const;
/** Recuadro "Trending on Pulse": una lista corta (`TrendingTweet[]`), no páginas. */
export const TRENDING_KEY = ['tweets', 'trending'] as const;
/** Páginas de posts (`GET /api/tweets/:id`): `{ tweet, ancestors }`. */
export const THREAD_ROOT_KEY = ['tweet'] as const;
export const threadKey = (id: string) => [...THREAD_ROOT_KEY, id] as const;
/** Respuestas directas de un post (`GET /api/tweets/:id/replies`): páginas como el timeline. */
export const REPLIES_ROOT_KEY = ['replies'] as const;
export const repliesKey = (id: string) => [...REPLIES_ROOT_KEY, id] as const;

/** Agrega el post al final de la última página, solo si ya están todas cargadas (si no, llega al pedir la que falta). */
export function appendTweet(
  data: TimelineData | undefined,
  tweet: Tweet,
): TimelineData | undefined {
  const last = data?.pages.at(-1);
  if (!data || !last || last.nextCursor !== null) return data;
  if (last.items.some((item) => item.id === tweet.id)) return data;
  return {
    ...data,
    pages: [...data.pages.slice(0, -1), { ...last, items: [...last.items, tweet] }],
  };
}
/** Los dos feeds de `/home`: lo que se publica o se borra ahí se refleja en ambos. */
export const HOME_FEED_KEYS = [TIMELINE_KEY, FOR_YOU_KEY] as const;

/** Pone el post al principio de la primera página. */
export function prependTweet(
  data: TimelineData | undefined,
  tweet: Tweet,
): TimelineData | undefined {
  if (!data) return data;
  const [first, ...rest] = data.pages;
  if (!first) return data;
  return { ...data, pages: [{ ...first, items: [tweet, ...first.items] }, ...rest] };
}

/** Reemplaza el post `id` (p. ej. el optimista por el confirmado). */
export function replaceTweet(
  data: TimelineData | undefined,
  id: string,
  tweet: Tweet,
): TimelineData | undefined {
  if (!data) return data;
  return {
    ...data,
    pages: data.pages.map((page) => ({
      ...page,
      items: page.items.map((item) => (item.id === id ? tweet : item)),
    })),
  };
}

/** Quita el post `id` de todas las páginas. */
export function removeTweet(data: TimelineData | undefined, id: string): TimelineData | undefined {
  if (!data) return data;
  return {
    ...data,
    pages: data.pages.map((page) => ({
      ...page,
      items: page.items.filter((item) => item.id !== id),
    })),
  };
}

/** Prefijo de los posts optimistas, que todavía no existen en la API. */
export const PENDING_PREFIX = 'pending-';
export const isPending = (tweet: Tweet) => tweet.id.startsWith(PENDING_PREFIX);
