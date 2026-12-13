import { useQuery } from '@tanstack/react-query';
import { screen, waitFor } from '@testing-library/react';
import { delay, http, HttpResponse } from 'msw';
import { describe, expect, it } from 'vitest';
import { CURRENT_USER_KEY, type CurrentUser } from '@/features/auth/useCurrentUser';
import { api } from '@/lib/api/client';
import { TIMELINE_KEY, type TimelineData, type TweetPage } from '@/features/tweets/timeline-cache';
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
  avatarUrl: null,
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

/**
 * Sonda que se suscribe a la query real del timeline (misma clave que `Timeline`): muestra
 * cuántos posts hay en la caché activa, de modo que una invalidación visible la recarga.
 */
function TimelineProbe() {
  const query = useQuery({
    queryKey: TIMELINE_KEY,
    queryFn: async (): Promise<TweetPage> => {
      const { data, error } = await api.GET('/api/timeline', { params: { query: {} } });
      if (error) throw error;
      return data;
    },
  });
  return <div data-testid="timeline-probe">{query.data?.items.length ?? 0}</div>;
}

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
    await waitFor(() =>
      expect(screen.getByTestId('live-announcer')).toHaveTextContent('You followed @beto.'),
    );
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
    expect(screen.getByTestId('live-announcer')).toHaveTextContent('');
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

  it('ignora toques repetidos mientras el follow vuela: una sola request', async () => {
    let puts = 0;
    server.use(
      http.put('/api/users/:username/follow', async () => {
        puts += 1;
        await delay(50);
        return HttpResponse.json({ following: true, followerCount: 6 });
      }),
    );
    const { user } = setup();

    const button = screen.getByTestId('follow-button');
    await user.click(button);
    await user.click(button); // deshabilitado mientras vuela: no debe reenviar.

    await waitFor(() => expect(screen.getByTestId('follow-button')).toBeEnabled());
    expect(puts).toBe(1);
    expect(screen.getByTestId('follow-button')).toHaveTextContent('Following');
  });

  it('invalida el timeline tras follow y unfollow: los posts entran y salen (4.5)', async () => {
    // El handler del timeline responde según la última mutación, como haría la API real.
    let stage: 'before' | 'followed' | 'unfollowed' = 'before';
    server.use(
      http.get('/api/auth/me', () => HttpResponse.json(me)),
      http.put('/api/users/:username/follow', () => {
        stage = 'followed';
        return HttpResponse.json({ following: true, followerCount: 6 });
      }),
      http.delete('/api/users/:username/follow', () => {
        stage = 'unfollowed';
        return HttpResponse.json({ following: false, followerCount: 5 });
      }),
      http.get('/api/timeline', () =>
        HttpResponse.json(
          stage === 'followed'
            ? { items: [{ id: 'post-beto-1' }], nextCursor: null }
            : { items: [], nextCursor: null },
        ),
      ),
    );

    const rendered = renderWithProviders(
      <>
        <TimelineProbe />
        <FollowButton username="beto" following={false} followerCount={5} />
      </>,
    );
    const { user, queryClient } = rendered;
    queryClient.setQueryData(CURRENT_USER_KEY, me);
    queryClient.setQueryData(TIMELINE_KEY, timeline);

    expect(screen.getByTestId('timeline-probe')).toHaveTextContent('0');

    // Follow: la invalidación de la query del timeline recarga y entra el post del seguido.
    await user.click(screen.getByTestId('follow-button'));
    await waitFor(() => expect(screen.getByTestId('timeline-probe')).toHaveTextContent('1'));

    // Unfollow: la misma invalidación hace que el post salga en la próxima carga.
    await waitFor(() => expect(screen.getByTestId('follow-button')).toBeEnabled());
    await user.click(screen.getByTestId('follow-button'));
    await waitFor(() => expect(screen.getByTestId('timeline-probe')).toHaveTextContent('0'));
    await waitFor(() =>
      expect(screen.getByTestId('live-announcer')).toHaveTextContent('You unfollowed @beto.'),
    );
  });

  it('no aparece en el perfil del usuario logueado', async () => {
    const { queryClient } = setup('ana');

    await waitFor(() => expect(queryClient.getQueryData(CURRENT_USER_KEY)).toBeTruthy());
    expect(screen.queryByTestId('follow-button')).not.toBeInTheDocument();
  });
});
