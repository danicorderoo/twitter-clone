import type { InfiniteData, QueryClient } from '@tanstack/react-query';
import { asRecord, mapQueryData, type CacheSnapshot } from '@/lib/query-cache';
import type { components } from '@/lib/api/schema';

/**
 * Prefijo compartido por las queries del perfil y sus sub-recursos (posts, listas de
 * seguidores/seguidos). La spec 04/05 monta esas queries con estas claves, de modo que las
 * mutaciones optimistas de follow las encuentran y las invaliden por prefijo.
 */
export const PROFILE_ROOT_KEY = ['profile'] as const;
export const profileKey = (username: string) => ['profile', username] as const;
export const profileTweetsKey = (username: string) => ['profile', username, 'tweets'] as const;
export const followersKey = (username: string) => ['profile', username, 'followers'] as const;
export const followingKey = (username: string) => ['profile', username, 'following'] as const;

export type UserSummary = components['schemas']['UserSummaryResponse'];
export type UserPage = components['schemas']['UserPageResponse'];
/** Las listas de seguidores/seguidos en la caché: páginas de `useInfiniteQuery`. */
export type FollowListData = InfiniteData<UserPage, string | null>;

/** Clave de la lista que corresponde a cada pantalla (`followers` o `following`). */
export function followListKey(kind: 'followers' | 'following', username: string) {
  return kind === 'followers' ? followersKey(username) : followingKey(username);
}

export interface FollowPatch {
  username: string;
  /** Nuevo estado de la relación según quien pide. */
  following: boolean;
  /** `followerCount` de la cuenta objetivo; si no se conoce, no se toca. */
  followerCount?: number;
  /** Delta optimista para el `followingCount` de quien pide. */
  meFollowingDelta?: number;
  /** Username de quien pide, para ajustar su propia caché sin confundirla con el perfil. */
  meUsername?: string;
}

/**
 * Aplica un estado de follow a todas las cachés relacionadas: el perfil objetivo
 * (`followedByMe` y `followerCount`), las filas de las listas de seguidores/seguidos y el
 * `followingCount` del usuario actual. Devuelve el estado previo para el rollback.
 */
export function applyFollowState(queryClient: QueryClient, patch: FollowPatch): CacheSnapshot {
  const { username, following } = patch;
  return mapQueryData(queryClient, (data) => {
    const record = asRecord(data);
    if (!record) return undefined;

    if (typeof record.username === 'string') {
      // Perfil objetivo: objeto con `followedByMe` (y opcionalmente `followerCount`).
      if (record.username === username && 'followedByMe' in record) {
        const next: Record<string, unknown> = { ...record, followedByMe: following };
        if (patch.followerCount !== undefined && typeof record.followerCount === 'number') {
          next.followerCount = patch.followerCount;
        }
        return next;
      }
      // Usuario actual: su `followingCount` cambia al seguir o dejar de seguir.
      if (
        patch.meFollowingDelta &&
        patch.meUsername &&
        record.username === patch.meUsername &&
        record.username !== username &&
        typeof record.followingCount === 'number'
      ) {
        return { ...record, followingCount: record.followingCount + patch.meFollowingDelta };
      }
    }

    // Listas de seguidores/seguidos: páginas infinitas cuyas filas traen `followedByMe`.
    const pages = record.pages;
    if (!Array.isArray(pages)) return undefined;
    let changed = false;
    const nextPages = pages.map((page) => {
      const pageRecord = asRecord(page);
      const items = pageRecord?.items;
      if (!Array.isArray(items)) return page;
      let rowChanged = false;
      const nextItems = items.map((item) => {
        const row = asRecord(item);
        if (row && row.username === username && 'followedByMe' in row) {
          rowChanged = true;
          return { ...row, followedByMe: following };
        }
        return item;
      });
      if (!rowChanged) return page;
      changed = true;
      return { ...pageRecord, items: nextItems };
    });
    return changed ? { ...record, pages: nextPages } : undefined;
  });
}
