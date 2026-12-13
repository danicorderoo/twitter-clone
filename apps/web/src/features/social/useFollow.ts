'use client';

import { useMutation, useQueryClient } from '@tanstack/react-query';
import { useAnnounce } from '@/components/atoms/LiveAnnouncer';
import { CURRENT_USER_KEY, type CurrentUser } from '@/features/auth/useCurrentUser';
import { TIMELINE_KEY } from '@/features/tweets/timeline-cache';
import { cancelPatchableQueries, restoreCaches } from '@/lib/query-cache';
import { deleteFollow, putFollow } from './social-api';
import { applyFollowState, PROFILE_ROOT_KEY } from './social-cache';

export interface UseFollowOptions {
  username: string;
  /** Estado actual de la relación, según los datos que ya tiene la pantalla. */
  following: boolean;
  /** `followerCount` actual de la cuenta, si la pantalla lo conoce. */
  followerCount?: number;
}

/** Sigue o deja de seguir a una cuenta de forma optimista, con rollback ante error. */
export function useFollow({ username, following, followerCount }: UseFollowOptions) {
  const queryClient = useQueryClient();
  const announce = useAnnounce();
  return useMutation({
    mutationFn: async (next: boolean) => (next ? putFollow(username) : deleteFollow(username)),
    onMutate: async (next) => {
      await cancelPatchableQueries(queryClient, [PROFILE_ROOT_KEY, CURRENT_USER_KEY, TIMELINE_KEY]);
      const me = queryClient.getQueryData<CurrentUser>(CURRENT_USER_KEY);
      const changed = next !== following;
      const previous = applyFollowState(queryClient, {
        username,
        following: next,
        followerCount:
          followerCount === undefined
            ? undefined
            : Math.max(0, followerCount + (changed ? (next ? 1 : -1) : 0)),
        meFollowingDelta: changed ? (next ? 1 : -1) : 0,
        meUsername: me?.username,
      });
      return { previous };
    },
    onSuccess: (state) => {
      applyFollowState(queryClient, {
        username,
        following: state.following,
        followerCount: state.followerCount,
      });
      announce(state.following ? `You followed @${username}.` : `You unfollowed @${username}.`);
    },
    onError: (_error, _next, context) => {
      restoreCaches(queryClient, context?.previous);
    },
    onSettled: () => {
      // Requisito 4.5: el timeline se vuelve a pedir tras follow y unfollow, así la próxima
      // carga incluye (o deja de incluir) los posts de la cuenta implicada.
      void queryClient.invalidateQueries({ queryKey: TIMELINE_KEY });
      void queryClient.invalidateQueries({ queryKey: PROFILE_ROOT_KEY });
      void queryClient.invalidateQueries({ queryKey: CURRENT_USER_KEY });
    },
  });
}
