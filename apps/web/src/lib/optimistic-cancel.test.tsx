import { useQuery } from '@tanstack/react-query';
import { screen, waitFor } from '@testing-library/react';
import { delay, http, HttpResponse } from 'msw';
import { describe, expect, it } from 'vitest';
import { CURRENT_USER_KEY, type CurrentUser } from '@/features/auth/useCurrentUser';
import { FollowButton } from '@/features/social/FollowButton';
import { TweetItem } from '@/features/tweets/TweetItem';
import type { components } from '@/lib/api/schema';
import { renderWithProviders } from '@/test/render';
import { server } from '@/test/server';

type Tweet = components['schemas']['TweetResponse'];

const post: Tweet = {
  id: 'a1b2c3d4-0000-4000-8000-000000000001',
  content: 'A post',
  createdAt: new Date().toISOString(),
  imageUrl: null,
  author: {
    avatarUrl: null,
    id: 'b0b0b0b0-0000-4000-8000-000000000002',
    username: 'beto',
    displayName: 'Beto',
  },
  likeCount: 2,
  replyCount: 0,
  replyTo: null,
  likedByMe: false,
  isMine: false,
};

const me: CurrentUser = {
  avatarUrl: null,
  id: '6f1c0e4a-1111-4222-8333-944445555666',
  email: 'ana@pulse.test',
  username: 'ana',
  displayName: 'Ana',
  bio: '',
  followerCount: 0,
  followingCount: 0,
  tweetCount: 0,
  createdAt: '2026-12-01T12:00:00.000Z',
};

/** Una pantalla con otra query cargándose por primera vez (p. ej. una lista que todavía no llegó). */
function Unrelated() {
  const query = useQuery({
    queryKey: ['unrelated'],
    queryFn: async () => {
      await delay(120);
      return 'loaded';
    },
  });
  return <p data-testid="unrelated">{query.isPending ? 'loading' : query.data}</p>;
}

describe('las mutaciones optimistas no cancelan queries ajenas', () => {
  it('dar like mientras otra query carga por primera vez no la deja colgada', async () => {
    server.use(
      http.put('/api/tweets/:id/like', () => HttpResponse.json({ liked: true, likeCount: 3 })),
    );
    const { user } = renderWithProviders(
      <>
        <Unrelated />
        <TweetItem tweet={post} />
      </>,
    );
    expect(screen.getByTestId('unrelated')).toHaveTextContent('loading');

    await user.click(screen.getByTestId('like-button'));

    await waitFor(() => expect(screen.getByTestId('unrelated')).toHaveTextContent('loaded'), {
      timeout: 1000,
    });
  });

  it('seguir mientras otra query carga por primera vez no la deja colgada', async () => {
    server.use(
      http.put('/api/users/:username/follow', () =>
        HttpResponse.json({ following: true, followerCount: 1 }),
      ),
    );
    const { user, queryClient } = renderWithProviders(
      <>
        <Unrelated />
        <FollowButton username="beto" following={false} />
      </>,
    );
    queryClient.setQueryData(CURRENT_USER_KEY, me);
    expect(screen.getByTestId('unrelated')).toHaveTextContent('loading');

    await user.click(await screen.findByTestId('follow-button'));

    await waitFor(() => expect(screen.getByTestId('unrelated')).toHaveTextContent('loaded'), {
      timeout: 1000,
    });
  });
});
