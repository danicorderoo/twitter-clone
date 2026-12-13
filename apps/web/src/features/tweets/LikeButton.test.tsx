import { screen, waitFor } from '@testing-library/react';
import { delay, http, HttpResponse } from 'msw';
import { describe, expect, it } from 'vitest';
import type { components } from '@/lib/api/schema';
import { renderWithProviders } from '@/test/render';
import { server } from '@/test/server';
import { LIKE_ERROR } from './LikeButton';
import { TIMELINE_KEY, type TimelineData } from './timeline-cache';
import { TweetItem } from './TweetItem';

type Tweet = components['schemas']['TweetResponse'];

function tweet(overrides: Partial<Tweet> = {}): Tweet {
  return {
    id: 'a1b2c3d4-0000-4000-8000-000000000001',
    content: 'A post worth liking',
    createdAt: new Date(Date.now() - 3 * 60_000).toISOString(),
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
    ...overrides,
  };
}

const other = tweet({ id: '00000000-0000-4000-8000-000000000009', content: 'Another post' });

function items(queryData: TimelineData | undefined) {
  return queryData?.pages[0]?.items ?? [];
}

describe('LikeButton en TweetItem', () => {
  it('el nombre accesible dice la acción y el contador, y sigue al like optimista y al confirmado', async () => {
    server.use(
      http.put('/api/tweets/:id/like', async () => {
        await delay(50);
        return HttpResponse.json({ liked: true, likeCount: 9 });
      }),
    );
    const { user } = renderWithProviders(<TweetItem tweet={tweet()} />);

    const button = screen.getByRole('button', { name: 'Like post, 2 likes' });
    // El contador visible no se lee aparte: ya está en el nombre.
    expect(screen.getByTestId('like-count')).toHaveAttribute('aria-hidden', 'true');

    await user.click(button);
    expect(button).toHaveAccessibleName('Unlike post, 3 likes');

    await waitFor(() => expect(button).toHaveAccessibleName('Unlike post, 9 likes'));
  });

  it('da like de forma optimista: estado y contador cambian al instante y la API confirma', async () => {
    let likedId: string | undefined;
    server.use(
      http.put('/api/tweets/:id/like', async ({ params }) => {
        likedId = String(params.id);
        await delay(50);
        return HttpResponse.json({ liked: true, likeCount: 9 });
      }),
    );
    const target = tweet();
    const { user, queryClient } = renderWithProviders(<TweetItem tweet={target} />);
    queryClient.setQueryData(TIMELINE_KEY, {
      pages: [{ items: [target, other], nextCursor: null }],
      pageParams: [null],
    } satisfies TimelineData);

    const button = screen.getByTestId('like-button');
    expect(button).toHaveAttribute('aria-pressed', 'false');
    expect(screen.getByTestId('like-count')).toHaveTextContent('2');

    await user.click(button);

    // Optimista: corazón activo, contador en 3 y caché del timeline actualizada.
    expect(button).toHaveAttribute('aria-pressed', 'true');
    expect(screen.getByTestId('like-count')).toHaveTextContent('3');
    expect(button).toBeDisabled();
    expect(items(queryClient.getQueryData<TimelineData>(TIMELINE_KEY))[0]).toMatchObject({
      id: target.id,
      likedByMe: true,
      likeCount: 3,
    });

    // Confirmada: el contador pasa al que devolvió la API.
    await waitFor(() => expect(screen.getByTestId('like-button')).toBeEnabled());
    expect(likedId).toBe(target.id);
    expect(screen.getByTestId('like-count')).toHaveTextContent('9');
    expect(items(queryClient.getQueryData<TimelineData>(TIMELINE_KEY))[0]).toMatchObject({
      likedByMe: true,
      likeCount: 9,
    });
  });

  it('ignora toques repetidos mientras el like vuela: una sola request', async () => {
    let puts = 0;
    server.use(
      http.put('/api/tweets/:id/like', async () => {
        puts += 1;
        await delay(50);
        return HttpResponse.json({ liked: true, likeCount: 3 });
      }),
    );
    const target = tweet();
    const { user } = renderWithProviders(<TweetItem tweet={target} />);

    const button = screen.getByTestId('like-button');
    await user.click(button);
    await user.click(button); // deshabilitado mientras vuela: no debe reenviar.

    await waitFor(() => expect(screen.getByTestId('like-button')).toBeEnabled());
    expect(puts).toBe(1);
    expect(screen.getByTestId('like-count')).toHaveTextContent('3');
  });

  it('si la API falla, revierte corazón y contador y avisa', async () => {
    server.use(
      http.put('/api/tweets/:id/like', () =>
        HttpResponse.json(
          { statusCode: 500, code: 'INTERNAL_ERROR', message: 'x' },
          { status: 500 },
        ),
      ),
    );
    const target = tweet();
    const { user, queryClient } = renderWithProviders(<TweetItem tweet={target} />);
    queryClient.setQueryData(TIMELINE_KEY, {
      pages: [{ items: [target, other], nextCursor: null }],
      pageParams: [null],
    } satisfies TimelineData);

    await user.click(screen.getByTestId('like-button'));

    expect(await screen.findByRole('alert')).toHaveTextContent(LIKE_ERROR);
    expect(screen.getByTestId('like-button')).toHaveAttribute('aria-pressed', 'false');
    expect(screen.getByTestId('like-count')).toHaveTextContent('2');
    expect(items(queryClient.getQueryData<TimelineData>(TIMELINE_KEY))[0]).toMatchObject({
      likedByMe: false,
      likeCount: 2,
    });
  });
});
