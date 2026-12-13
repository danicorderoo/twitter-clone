import type { QueryClient } from '@tanstack/react-query';
import { asRecord, mapQueryData, type CacheSnapshot } from '@/lib/query-cache';
import type { Tweet } from './timeline-cache';

export type TweetPatch = Partial<Pick<Tweet, 'likeCount' | 'likedByMe' | 'replyCount'>>;
/** Cambio fijo, o calculado desde cada copia del post (p. ej. sumar 1 a lo que tenga cada caché). */
export type TweetUpdate = TweetPatch | ((tweet: Tweet) => TweetPatch);

/** Reconoce un `TweetResponse` del contrato sin fiarse del tipo declarado de la caché. */
function isTweet(value: unknown): value is Tweet {
  const record = asRecord(value);
  return (
    !!record &&
    typeof record.id === 'string' &&
    typeof record.content === 'string' &&
    typeof record.likeCount === 'number' &&
    typeof record.likedByMe === 'boolean'
  );
}

export interface PatchOptions {
  /** Suma a `recentLikes` (posts del recuadro "Trending on Pulse"): +1 al dar like, -1 al quitarlo. */
  recentLikesDelta?: number;
}

function withPatch(
  value: unknown,
  id: string,
  update: TweetUpdate,
  { recentLikesDelta = 0 }: PatchOptions = {},
): Tweet | undefined {
  if (!isTweet(value) || value.id !== id) return undefined;
  const patch = typeof update === 'function' ? update(value) : update;
  const next: Tweet & { recentLikes?: number } = { ...value, ...patch };
  const recentLikes = asRecord(value)?.recentLikes;
  if (typeof recentLikes === 'number') {
    next.recentLikes = Math.max(0, recentLikes + recentLikesDelta);
  }
  return next;
}

/** Lista plana de posts (p. ej. el recuadro de virales) con el post `id` actualizado. */
function patchList(list: unknown[], id: string, patch: TweetUpdate, options: PatchOptions) {
  if (!list.some((item) => isTweet(item) && item.id === id)) return undefined;
  return list.map((item) => withPatch(item, id, patch, options) ?? item);
}

/**
 * Actualiza el post `id` en todas las cachés que lo contengan: un post suelto, listas planas (el
 * recuadro de virales), la página de un post (`{ tweet, ancestors }`) y páginas infinitas de
 * TanStack Query ("Following", "For you", los posts del perfil, las respuestas).
 * Devuelve el estado previo para el rollback.
 */
export function patchTweetInCaches(
  queryClient: QueryClient,
  id: string,
  patch: TweetUpdate,
  options: PatchOptions = {},
): CacheSnapshot {
  return mapQueryData(queryClient, (data) => {
    const single = withPatch(data, id, patch, options);
    if (single) return single;
    if (Array.isArray(data)) return patchList(data, id, patch, options);

    const record = asRecord(data);
    if (record && isTweet(record.tweet) && Array.isArray(record.ancestors)) {
      const tweet = withPatch(record.tweet, id, patch, options);
      const ancestors = patchList(record.ancestors, id, patch, options);
      if (!tweet && !ancestors) return undefined;
      return { ...record, tweet: tweet ?? record.tweet, ancestors: ancestors ?? record.ancestors };
    }
    const pages = record?.pages;
    if (!Array.isArray(pages)) return undefined;
    let changed = false;
    const nextPages = pages.map((page) => {
      const items = asRecord(page)?.items;
      if (!Array.isArray(items) || !items.some((item) => isTweet(item) && item.id === id)) {
        return page;
      }
      changed = true;
      return {
        ...asRecord(page),
        items: items.map((item) => withPatch(item, id, patch, options) ?? item),
      };
    });
    return changed ? { ...record, pages: nextPages } : undefined;
  });
}

/** Suma `delta` a las respuestas del post `id` en todas las cachés. Devuelve el estado previo. */
export function bumpReplyCount(queryClient: QueryClient, id: string, delta: number): CacheSnapshot {
  return patchTweetInCaches(queryClient, id, (tweet) => ({
    replyCount: Math.max(0, tweet.replyCount + delta),
  }));
}
