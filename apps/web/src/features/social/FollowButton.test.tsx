import { screen, waitFor } from '@testing-library/react';
import { delay, http, HttpResponse } from 'msw';
import { describe, expect, it } from 'vitest';
import { CURRENT_USER_KEY, type CurrentUser } from '@/features/auth/useCurrentUser';
import { TIMELINE_KEY, type TimelineData } from '@/features/tweets/timeline-cache';
import { renderWithProviders } from '@/test/render';
import { server } from '@/test/server';
import { FollowButton, FOLLOW_ERROR } from './FollowButton';
import { followersKey, profileKey } from './social-cache';

type UserSummary = {
  id: string;
  username: string;
  displayName: string;
  bio: string;
  followedByMe: boolean;
  isMe: boolean;
};

const me: CurrentUser = {
  id: '6f1c0e4a-1111-4222-8333-944445555666',
  email: 'ana@pulse.test',
  username: 'ana',
  displayName: 'Ana Bello',
  bio: '',
  followerCount: 3,
  followingCount: 2,
  tweetCount: 1,
  createdAt: '2026-12-01T12:00:00.000Z',
};

interface ProfileData {
  id: string;
  username: string;
  displayName: string;
  bio: string;
  followedByMe: boolean;
  followerCount: number;
}

const profile: ProfileData = {
  id: 'b0b0b0b0-0000-4000-8000-000000000002',
  username: 'beto',
  displayName: 'Beto',
  bio: '',
  followedByMe: false,
  followerCount: 5,
};

type FollowersData = {
  pages: Array<{ items: UserSummary[]; nextCursor: string | null }>;
  pageParams: unknown[];
};

const followers: FollowersData = {
  pages: [
    {
      items: [
        {
          id: 'cccccccc-0000-4000-8000-000000000003',
          username: 'carla',
          displayName: 'Carla',
          bio: '',
          followedByMe: false,
          isMe: false,
        },
        {
          id: 'b0b0b0b0-0000-4000-8000-000000000002',
          username: 'beto',
          displayName: 'Beto',
          bio: '',
          followedByMe: false,
          isMe: false,
        },
      ],
      nextCursor: null,
    },
  ],
  pageParams: [null],
};

const timeline: TimelineData = { pages: [{ items: [], nextCursor: null }], pageParams: [null] };

/** Renderiza el botón con las cachés sembradas (perfil, lista de seguidos y usuario actual). */
function setup(username = 'beto') {
  server.use(
    http.get('/api/auth/me', () => HttpResponse.json(me)),
    http.get('/api/timeline', () => HttpResponse.json({ items: [], nextCursor: null })),
  );
  const rendered = renderWithProviders(
    <FollowButton username={username} following={false} followerCount={5} />,
  );
  const { queryClient } = rendered;
  queryClient.setQueryData(profileKey('beto'), profile);
  queryClient.setQueryData(followersKey('ana'), followers);
  queryClient.setQueryData(CURRENT_USER_KEY, me);
  queryClient.setQueryData(TIMELINE_KEY, timeline);
  return rendered;
}

describe('FollowButton', () => {
  it('sigue de forma optimista: el botón cambia al instante y las cachés se ajustan', async () => {
    let followed: string | undefined;
    server.use(
      http.put('/api/users/:username/follow', async ({ params }) => {
        followed = String(params.username);
        await delay(50);
        return HttpResponse.json({ following: true, followerCount: 7 });
      }),
    );
    const { user, queryClient } = setup();

    await user.click(screen.getByTestId('follow-button'));

    // Optimista: "Following" al instante, deshabilitado mientras vuela la mutación.
    const button = screen.getByTestId('follow-button');
    expect(button).toHaveAttribute('aria-pressed', 'true');
    expect(button).toHaveTextContent('Following');
    expect(button).toBeDisabled();
    expect(queryClient.getQueryData<ProfileData>(profileKey('beto'))).toMatchObject({
      followedByMe: true,
      followerCount: 6, // 5 + 1 optimista
    });
    expect(queryClient.getQueryData<CurrentUser>(CURRENT_USER_KEY)).toMatchObject({
      followingCount: 3,
    });

    // Confirmada: la API manda el estado real y el botón vuelve a habilitarse.
    await waitFor(() => expect(screen.getByTestId('follow-button')).toBeEnabled());
    expect(followed).toBe('beto');
    expect(queryClient.getQueryData<ProfileData>(profileKey('beto'))).toMatchObject({
      followedByMe: true,
      followerCount: 7,
    });
    // La fila del seguido en las listas también refleja la relación.
    const rows = queryClient.getQueryData<FollowersData>(followersKey('ana'));
    expect(rows?.pages[0]?.items.find((row) => row.username === 'beto')).toMatchObject({
      followedByMe: true,
    });
  });

  it('si la API falla, revierte el botón y las cachés y avisa', async () => {
    server.use(
      http.put('/api/users/:username/follow', () =>
        HttpResponse.json(
          { statusCode: 500, code: 'INTERNAL_ERROR', message: 'x' },
          { status: 500 },
        ),
      ),
    );
    const { user, queryClient } = setup();

    await user.click(screen.getByTestId('follow-button'));

    expect(await screen.findByRole('alert')).toHaveTextContent(FOLLOW_ERROR);
    const button = screen.getByTestId('follow-button');
    expect(button).toHaveAttribute('aria-pressed', 'false');
    expect(button).toHaveTextContent('Follow');
    expect(queryClient.getQueryData<ProfileData>(profileKey('beto'))).toMatchObject({
      followedByMe: false,
      followerCount: 5,
    });
    expect(queryClient.getQueryData<CurrentUser>(CURRENT_USER_KEY)).toMatchObject({
      followingCount: 2,
    });
  });

  it('no aparece en el perfil del usuario logueado', async () => {
    const { queryClient } = setup('ana');

    await waitFor(() => expect(queryClient.getQueryData(CURRENT_USER_KEY)).toBeTruthy());
    expect(screen.queryByTestId('follow-button')).not.toBeInTheDocument();
  });
});
