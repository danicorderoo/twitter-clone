import { screen, waitFor } from '@testing-library/react';
import { http, HttpResponse } from 'msw';
import { describe, expect, it } from 'vitest';
import type { CurrentUser } from '@/features/auth/useCurrentUser';
import { renderWithProviders } from '@/test/render';
import { server } from '@/test/server';
import { FollowList } from './FollowList';
import type { UserSummary } from './social-cache';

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

const makeUser = (n: number, username = `user${n}`): UserSummary => ({
  avatarUrl: null,
  id: `00000000-0000-4000-8000-${String(n).padStart(12, '0')}`,
  username,
  displayName: `User ${n}`,
  bio: '',
  followedByMe: false,
  isMe: username === me.username,
});

/** Handlers comunes: la sesión actual (la usa el botón de follow de cada fila). */
function setupSession() {
  server.use(http.get('/api/auth/me', () => HttpResponse.json(me)));
}

describe('FollowList', () => {
  it('muestra las filas de la primera página con su botón de follow', async () => {
    setupSession();
    server.use(
      http.get('/api/users/beto/followers', () =>
        HttpResponse.json({
          items: [makeUser(1, 'carla'), makeUser(2, me.username)],
          nextCursor: null,
        }),
      ),
    );

    renderWithProviders(<FollowList username="beto" kind="followers" />);

    expect(await screen.findByText('User 1')).toBeInTheDocument();
    expect(screen.getAllByTestId('user-row')).toHaveLength(2);
    // Una fila es de la cuenta con sesión: no lleva botón de follow.
    expect(screen.getAllByTestId('follow-button')).toHaveLength(1);
    expect(screen.getByTestId('follow-list-end')).toBeInTheDocument();
  });

  it('muestra el estado vacío en inglés para seguidores y seguidos', async () => {
    setupSession();
    server.use(
      http.get('/api/users/:username/followers', () =>
        HttpResponse.json({ items: [], nextCursor: null }),
      ),
      http.get('/api/users/:username/following', () =>
        HttpResponse.json({ items: [], nextCursor: null }),
      ),
    );

    const followers = renderWithProviders(<FollowList username="beto" kind="followers" />);
    expect(await screen.findByTestId('follow-list-empty')).toHaveTextContent('No followers yet');
    followers.unmount();

    renderWithProviders(<FollowList username="beto" kind="following" />);
    expect(await screen.findByTestId('follow-list-empty')).toHaveTextContent(
      'Not following anyone yet',
    );
  });

  it('si falla muestra el error y "Try again" vuelve a pedir', async () => {
    setupSession();
    let calls = 0;
    server.use(
      http.get('/api/users/beto/followers', () => {
        calls += 1;
        return calls === 1
          ? HttpResponse.json(
              { statusCode: 500, code: 'INTERNAL_ERROR', message: 'x' },
              { status: 500 },
            )
          : HttpResponse.json({ items: [makeUser(1)], nextCursor: null });
      }),
    );

    const { user } = renderWithProviders(<FollowList username="beto" kind="followers" />);

    expect(await screen.findByRole('alert')).toHaveTextContent("Couldn't load this list.");
    await user.click(screen.getByTestId('follow-list-retry'));

    expect(await screen.findByText('User 1')).toBeInTheDocument();
  });

  it('al acercarse al final pide la página siguiente con el cursor', async () => {
    setupSession();
    const cursors: (string | null)[] = [];
    server.use(
      http.get('/api/users/beto/following', ({ request }) => {
        const cursor = new URL(request.url).searchParams.get('cursor');
        cursors.push(cursor);
        return cursor
          ? HttpResponse.json({ items: [makeUser(3)], nextCursor: null })
          : HttpResponse.json({ items: [makeUser(1), makeUser(2)], nextCursor: 'next-page' });
      }),
    );

    renderWithProviders(<FollowList username="beto" kind="following" />);

    // Con dos filas todo el final de la lista ya es visible: carga la siguiente sola.
    expect(await screen.findByText('User 3')).toBeInTheDocument();
    await waitFor(() => expect(cursors).toEqual([null, 'next-page']));
  });
});
