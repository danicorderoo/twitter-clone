/**
 * Configuración compartida por las pantallas de seguidores y seguidos: qué lista es,
 * qué copy muestra la UI y con qué clave se cachea.
 */
export type FollowListKind = 'followers' | 'following';

export interface FollowListCopy {
  /** Título de la página y del encabezado. */
  title: string;
  emptyTitle: string;
  emptyBody: string;
  error: string;
  end: string;
}

export const FOLLOW_LIST_COPY: Record<FollowListKind, FollowListCopy> = {
  followers: {
    title: 'Followers',
    emptyTitle: 'No followers yet',
    emptyBody: 'When someone follows this account, they will show up here.',
    error: "Couldn't load this list.",
    end: "That's everyone.",
  },
  following: {
    title: 'Following',
    emptyTitle: 'Not following anyone yet',
    emptyBody: 'When this account follows someone, they will show up here.',
    error: "Couldn't load this list.",
    end: "That's everyone.",
  },
};
