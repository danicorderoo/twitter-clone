import { QueryClientProvider } from '@tanstack/react-query';
import { act, screen, waitFor } from '@testing-library/react';
import { delay, http, HttpResponse } from 'msw';
import { describe, expect, it } from 'vitest';
import { CURRENT_USER_KEY, type CurrentUser } from '@/features/auth/useCurrentUser';
import { TweetItem } from '@/features/tweets/TweetItem';
import type { components } from '@/lib/api/schema';
import { renderWithProviders } from '@/test/render';
import { server } from '@/test/server';
import { FollowButton } from './FollowButton';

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

describe('LikeButton', () => {
  it('sin caché que lo actualice, muestra el estado que confirmó la API', async () => {
    server.use(
      http.put('/api/tweets/:id/like', () => HttpResponse.json({ liked: true, likeCount: 9 })),
    );
    const { user } = renderWithProviders(<TweetItem tweet={post} />);

    await user.click(screen.getByTestId('like-button'));

    await waitFor(() => expect(screen.getByTestId('like-count')).toHaveTextContent('9'));
    expect(screen.getByTestId('like-button')).toHaveAttribute('aria-pressed', 'true');
  });

  it('después del like sigue a los datos nuevos que lleguen (p. ej. likes de otros)', async () => {
    server.use(
      http.put('/api/tweets/:id/like', () => HttpResponse.json({ liked: true, likeCount: 3 })),
    );
    const { user, queryClient, rerender } = renderWithProviders(<TweetItem tweet={post} />);
    await user.click(screen.getByTestId('like-button'));
    await waitFor(() => expect(screen.getByTestId('like-count')).toHaveTextContent('3'));

    rerender(
      <QueryClientProvider client={queryClient}>
        <TweetItem tweet={{ ...post, likedByMe: true, likeCount: 7 }} />
      </QueryClientProvider>,
    );

    expect(screen.getByTestId('like-count')).toHaveTextContent('7');
  });

  it('dos clics antes de que React vuelva a pintar mandan un solo pedido', async () => {
    let calls = 0;
    server.use(
      http.put('/api/tweets/:id/like', async () => {
        calls += 1;
        await delay(30);
        return HttpResponse.json({ liked: true, likeCount: 3 });
      }),
    );
    renderWithProviders(<TweetItem tweet={post} />);
    const button = screen.getByTestId('like-button');

    act(() => {
      button.click();
      button.click();
    });

    await waitFor(() => expect(button).not.toBeDisabled());
    expect(calls).toBe(1);
    expect(screen.getByTestId('like-count')).toHaveTextContent('3');
  });
});

describe('FollowButton', () => {
  function renderFollow(following: boolean) {
    const result = renderWithProviders(<FollowButton username="beto" following={following} />);
    result.queryClient.setQueryData(CURRENT_USER_KEY, me);
    return result;
  }

  it('sin caché que lo actualice (cabecera del perfil), muestra lo que confirmó la API', async () => {
    server.use(
      http.put('/api/users/:username/follow', () =>
        HttpResponse.json({ following: true, followerCount: 1 }),
      ),
    );
    const { user } = renderFollow(false);

    await user.click(await screen.findByTestId('follow-button'));

    await waitFor(() => expect(screen.getByTestId('follow-button')).not.toBeDisabled());
    expect(screen.getByTestId('follow-button')).toHaveTextContent('Following');
  });

  it('después de seguir, si llega un estado más nuevo, manda el estado nuevo', async () => {
    server.use(
      http.put('/api/users/:username/follow', () =>
        HttpResponse.json({ following: true, followerCount: 1 }),
      ),
    );
    const { user, queryClient, rerender } = renderFollow(false);
    await user.click(await screen.findByTestId('follow-button'));
    await waitFor(() => expect(screen.getByTestId('follow-button')).toHaveTextContent('Following'));

    // Otra pantalla dejó de seguir y la caché ya dice que no la sigo.
    rerender(
      <QueryClientProvider client={queryClient}>
        <FollowButton username="beto" following={false} />
      </QueryClientProvider>,
    );
    // Mismo valor que antes del clic: los props no cambiaron, sigue valiendo lo confirmado.
    expect(screen.getByTestId('follow-button')).toHaveTextContent('Following');

    rerender(
      <QueryClientProvider client={queryClient}>
        <FollowButton username="beto" following />
      </QueryClientProvider>,
    );
    rerender(
      <QueryClientProvider client={queryClient}>
        <FollowButton username="beto" following={false} />
      </QueryClientProvider>,
    );
    expect(screen.getByTestId('follow-button')).toHaveTextContent('Follow');
    expect(screen.getByTestId('follow-button')).not.toHaveTextContent('Following');
  });

  it('dos clics antes de que React vuelva a pintar mandan un solo pedido', async () => {
    let calls = 0;
    server.use(
      http.put('/api/users/:username/follow', async () => {
        calls += 1;
        await delay(30);
        return HttpResponse.json({ following: true, followerCount: 1 });
      }),
    );
    renderFollow(false);
    const button = await screen.findByTestId('follow-button');

    act(() => {
      button.click();
      button.click();
    });

    await waitFor(() => expect(button).not.toBeDisabled());
    expect(calls).toBe(1);
  });
});
