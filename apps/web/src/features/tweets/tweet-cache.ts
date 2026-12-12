import type { QueryClient } from '@tanstack/react-query';
import { asRecord, mapQueryData, type CacheSnapshot } from '@/lib/query-cache';
import type { Tweet } from './timeline-cache';

export type TweetPatch = Partial<Pick<Tweet, 'likeCount' | 'likedByMe'>>;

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

function withPatch(value: unknown, id: string, patch: TweetPatch): Tweet | undefined {
  return isTweet(value) && value.id === id ? { ...value, ...patch } : undefined;
}

/**
 * Actualiza el post `id` en todas las cachés que lo contengan: el timeline y cualquier otra
 * lista de posts (p. ej. los tweets del perfil) guardada como páginas infinitas de TanStack Query.
 * Devuelve el estado previo para el rollback.
 */
export function patchTweetInCaches(
  queryClient: QueryClient,
  id: string,
  patch: TweetPatch,
): CacheSnapshot {
  return mapQueryData(queryClient, (data) => {
    const single = withPatch(data, id, patch);
    if (single) return single;

    const record = asRecord(data);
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
        items: items.map((item) => withPatch(item, id, patch) ?? item),
      };
    });
    return changed ? { ...record, pages: nextPages } : undefined;
  });
}
